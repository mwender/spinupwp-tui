import { createHash } from "node:crypto"
import type { SpinupWPClientLike } from "../api/client.ts"
import type { Site } from "../api/types.ts"
import type { AppConfig } from "../config.ts"
import { resolveSiteByDomain } from "./cliSsh.ts"
import { resolveSiteSshTarget } from "./probe.ts"
import { detectWpDirScript, webrootFor } from "./serverClone.ts"
import { execResolvedSshCommand } from "./sshExec.ts"
import { classifyStack } from "./stack.ts"
import { extractJsonArray, wpCliResolveScript } from "./wpCli.ts"
import { splitInventorySections } from "./wpInventory.ts"

type PluginStatus = "active" | "inactive" | "must-use" | "drop-in"
type UpdateState = "available" | "none" | "unknown"
type Plugin = {
  slug: string; status: PluginStatus; version: string | null
  updateState: UpdateState; updateVersion: string | null
}
type UnknownReason = "invalid_site_layout" | "wordpress_location_unknown" | "site_files_unreadable" | "wordpress_read_failed"

const VERSION = /^[0-9][a-z0-9.+_-]*$/i
const STATUSES = new Map<string, PluginStatus>([
  ["active", "active"], ["active-network", "active"], ["inactive", "inactive"],
  ["must-use", "must-use"], ["dropin", "drop-in"],
])

export function stackReadScript(site: Site): string | null {
  const folder = site.public_folder || "/"
  if (!/^[a-z0-9.-]+$/i.test(site.domain) ||
      !/^[a-z0-9/_.-]+$/i.test(folder) || folder.split("/").includes("..") ||
      (site.php_version && !/^\d+(?:\.\d+)*$/.test(site.php_version))) return null
  const root = "/sites/" + site.domain + "/files"
  const webroot = webrootFor(root, folder)
  const wpExpected = classifyStack(site) !== "Non-WP"
  return [
    detectWpDirScript(root, folder),
    'if [ -z "$W" ]; then',
    '  if [ ! -d "$D" ] || [ ! -r "$D" ] || [ ! -x "$D" ]; then echo ===UNREADABLE; exit 0; fi',
    '  if [ -f "$D/../wp-config.php" ] || grep -qsE "wp-(blog-header|load)\\.php" "' + webroot + '/index.php" "$D/index.php"; then echo ===LOCATION; exit 0; fi',
    // A bounded fallback can flag deeper or unbuilt Composer layouts without
    // asserting that a missing core means a non-WordPress site.
    '  hints=$(find -L "$D" -maxdepth 5 \\( -name .git -o -name wp-content -o -name node_modules \\) -prune -o \\( -name wp-settings.php -o -name wp-config.php -o -name composer.json \\) -print) || { echo ===UNREADABLE; exit 0; }',
    '  if printf "%s\\n" "$hints" | grep -qE "/wp-(settings|config)\\.php$"; then echo ===LOCATION; exit 0; fi',
    '  if printf "%s\\n" "$hints" | (while IFS= read -r file; do',
    '    [ -n "$file" ] || continue',
    '    [ -r "$file" ] || exit 2',
    '    if grep -qiE "roots/(wordpress|bedrock|acorn)|johnpbloch/wordpress|wordpress/core" "$file"; then exit 0; fi',
    '  done; exit 1); then echo ===LOCATION; exit 0',
    '  elif [ "$?" -eq 2 ]; then echo ===UNREADABLE; exit 0; fi',
    wpExpected ? '  echo ===LOCATION; exit 0' : '  echo ===NOTWP; exit 0',
    'fi',
    wpCliResolveScript(site.php_version),
    'cd / || exit 1',
    'export WP_CLI_CONFIG_PATH=/dev/null WP_CLI_DISABLE_AUTO_CHECK_UPDATE=1',
    'SKIP=',
    'wp() { "$PHP" "$WP" --path="$W" --skip-themes --skip-packages --context=cli $SKIP "$@"; }',
    'plugins() { wp plugin list --fields=name,status,version,file,update,update_version --format=json "$@"; }',
    'if value=$(wp core version); then printf "\\n===CORE\\n%s\\n" "$value"; fi',
    'printf "\\n===PLUGINSTART\\n%s\\n" "$(date +%s)"',
    'if ! list=$(plugins) || ! printf "%s\\n" "$list" | grep -qE "\\[[[:space:]]*(\\{|\\])"; then',
    '  SKIP=--skip-plugins; echo ===PLUGINSSKIPPED',
    '  list=$(plugins --skip-update-check) || list=',
    'fi',
    'printf "\\n===PLUGINS\\n%s\\n" "$list"',
    'if [ -z "$SKIP" ] && value=$(wp transient get update_plugins --network --format=json); then printf "\\n===PLUGINOFFERS\\n%s\\n" "$value"; fi',
    // The table format can report upstream errors that JSON renders as [].
    'if value=$(wp core check-update --force-check --fields=version --no-color 2>&1); then',
    '  printf "\\n===CORECHECK\\n%s\\n" "$value"',
    'fi',
    'if value=$(wp transient get update_core --network --format=json); then printf "\\n===COREOFFERS\\n%s\\n" "$value"; fi',
    'echo ===END',
  ].join("\n")
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null
}

function jsonRecord(lines: string[] | undefined) {
  for (const line of lines ?? []) {
    if (!line.trim().startsWith("{")) continue
    try {
      const parsed = record(JSON.parse(line))
      if (parsed) return parsed
    } catch {
      // WP-CLI may print bootstrap diagnostics alongside its JSON.
    }
  }
  return null
}

// An undefined result represents missing or inconsistent update metadata.
function coreOffer(version: string, cache: ReturnType<typeof jsonRecord>, check: string): string | null | undefined {
  if (cache?.version_checked !== version || !Array.isArray(cache.updates)) return undefined
  let current = false
  for (const raw of cache.updates) {
    const offer = record(raw)
    if (offer?.response === "upgrade") {
      return typeof offer.current === "string" && VERSION.test(offer.current) ? offer.current : undefined
    }
    // WordPress omits automatic-only offers from the manual update list.
    if (offer?.response === "latest" || offer?.response === "development") current = true
  }
  // Older WP-CLI can report "latest" on a failed request too. An empty
  // transient is not enough to establish that there is no update.
  return current && /^Success: WordPress is at the latest version\.$/m.test(check) &&
    !/failed to check for updates/i.test(check) ? null : undefined
}

function updateState(version: string | null | undefined): UpdateState {
  return version === undefined ? "unknown" : version === null ? "none" : "available"
}

function cachedPluginOffer(
  row: Record<string, unknown> & { file: string; version: string },
  cache: ReturnType<typeof jsonRecord>,
): string | null | undefined {
  if (!cache) return undefined
  const checked = record(cache.checked)
  const checkedVersion = checked && Object.hasOwn(checked, row.file) ? checked[row.file] : undefined
  if (checkedVersion !== undefined && checkedVersion !== row.version) return undefined
  const checkedInstall = checkedVersion === row.version
  const response = record(cache.response)
  if (response && Object.hasOwn(response, row.file)) {
    const offer = record(response[row.file])
    if (!offer || !checkedInstall) return undefined
    if (row.update === "unavailable") return null
    if (row.update === "available" && typeof row.update_version === "string" && row.update_version.trim() &&
        offer.new_version === row.update_version) return row.update_version.trim()
    return undefined
  }
  const noUpdate = record(cache.no_update)
  // Being in the checked list alone does not mean an updater recognized the plugin.
  const noOffer = noUpdate && Object.hasOwn(noUpdate, row.file) ? record(noUpdate[row.file]) : null
  if ((row.update === "none" || row.update === "unavailable") && noOffer &&
      (checkedInstall || noOffer.new_version === row.version)) return null
  return undefined
}

function parsePlugins(raw: unknown[], cache: ReturnType<typeof jsonRecord>) {
  const plugins: Plugin[] = []
  for (const item of raw) {
    const row = record(item)
    if (typeof row?.name !== "string" || !row.name.trim() || typeof row.file !== "string" ||
        typeof row.status !== "string" || typeof row.version !== "string") return null
    const status = STATUSES.get(row.status)
    if (!status) return null
    const version = row.version.trim() || null
    const update = status === "active" || status === "inactive"
      ? cachedPluginOffer({ ...row, file: row.file, version: row.version }, cache)
      : null
    plugins.push({ slug: row.name.trim().toLowerCase(), status, version, updateState: updateState(update), updateVersion: update ?? null })
  }
  plugins.sort((a, b) => a.slug.localeCompare(b.slug, "en") || a.status.localeCompare(b.status, "en") ||
    (a.version ?? "").localeCompare(b.version ?? "", "en") || a.updateState.localeCompare(b.updateState, "en") ||
    (a.updateVersion ?? "").localeCompare(b.updateVersion ?? "", "en"))
  return plugins
}

export function parseStackRead(stdout: string) {
  const sections = splitInventorySections(stdout)
  const unknown = (reason: UnknownReason) => ({ kind: "unknown" as const, reason })
  if (sections.UNREADABLE) return unknown("site_files_unreadable")
  if (sections.LOCATION) return unknown("wordpress_location_unknown")
  if (sections.NOTWP) return { kind: "not_wordpress" as const }
  const version = sections.CORE?.map((line) => line.trim()).find((line) => VERSION.test(line))
  const raw = extractJsonArray(sections.PLUGINS)
  const pluginsSkipped = Boolean(sections.PLUGINSSKIPPED)
  const pluginOffers = jsonRecord(sections.PLUGINOFFERS)
  const pluginStart = Number(sections.PLUGINSTART?.[0])
  const plugins = raw && parsePlugins(raw, !pluginsSkipped && pluginStart > 0 &&
    typeof pluginOffers?.last_checked === "number" && pluginOffers.last_checked >= pluginStart
    ? pluginOffers : null)
  if (!sections.END || !version || !plugins) return unknown("wordpress_read_failed")

  const update = coreOffer(version, jsonRecord(sections.COREOFFERS), sections.CORECHECK?.join("\n") ?? "")
  const coreUpdateState = updateState(update)
  const manifest = {
    schemaVersion: 1,
    wordpressVersion: version,
    coreUpdateState,
    coreUpdateVersion: update ?? null,
    plugins,
  }
  // Must-use plugins and drop-ins fall outside the regular plugin update list.
  const states = [coreUpdateState, ...plugins.filter((plugin) => plugin.status === "active" || plugin.status === "inactive")
    .map((plugin) => plugin.updateState)]
  const unknownCount = states.filter((state) => state === "unknown").length
  return {
    kind: "wordpress" as const,
    pluginsSkipped,
    offersState: unknownCount === 0 ? "known" as const : unknownCount === states.length ? "unknown" as const : "partial" as const,
    manifest,
    manifestHash: createHash("sha256").update(JSON.stringify(manifest)).digest("hex"),
  }
}

export async function resolveStack(
  domain: string,
  client: Pick<SpinupWPClientLike, "listSites" | "getServer">,
  cfg: AppConfig,
  opts: { server?: string },
  execute = execResolvedSshCommand,
) {
  const resolved = await resolveSiteByDomain(domain, client, cfg, opts)
  if (!resolved.ok) {
    if (resolved.result.reason === "api_error") {
      return { ok: false as const, domain, reason: "api_error", message: "Could not look up the site in the SpinupWP API." }
    }
    return resolved.result
  }
  const { site, server } = resolved
  const observation = (read: ReturnType<typeof parseStackRead>) => ({
    ok: true as const, schemaVersion: 1, domain: site.domain, siteId: site.id,
    observedAt: new Date().toISOString(), ...read,
  })
  const command = stackReadScript(site)
  if (!command) return observation({ kind: "unknown", reason: "invalid_site_layout" })

  const result = await execute({
    domain, primaryDomain: site.domain, sshTarget: resolveSiteSshTarget(site, server, cfg.sshUser),
    port: server.ssh_port && server.ssh_port !== 22 ? server.ssh_port : null,
  }, command, { logOutput: false })
  if (!result.ok) {
    const { reason, message, remedy } = result
    return { ok: false as const, domain, reason, message, ...(remedy ? { remedy } : {}) }
  }
  if (result.exitCode === 255) {
    const denied = /permission denied|authentication failed|too many authentication failures/i.test(result.stderr)
    return {
      ok: false as const, domain,
      reason: denied ? "permission_denied" : "connection_failed",
      message: denied ? "SSH authentication was refused." : "Could not connect to the site over SSH.",
    }
  }
  return observation(result.exitCode === 0 ? parseStackRead(result.stdout) : { kind: "unknown", reason: "wordpress_read_failed" })
}
