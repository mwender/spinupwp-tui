import { describe, expect, test } from "bun:test"
import type { Server, Site } from "../api/types.ts"
import type { AppConfig } from "../config.ts"
import { parseStackRead, resolveStack, stackReadScript } from "./inspectStack.ts"
import { classifySshCommand } from "./sshExecPolicy.ts"

const site = {
  id: 42, server_id: 2, domain: "example.com", public_folder: "/web/", php_version: "8.3",
  is_wordpress: false, site_user: "example", additional_domains: [{ domain: "alias.example.com" }],
} as Site
const cfg = { token: "test-token" } as AppConfig
const client = {
  listSites: async () => [site],
  getServer: async () => ({ name: "web.example.com", ip_address: "192.0.2.1", ssh_port: 2222 }) as Server,
}
const regular = [
  { name: "sample", file: "sample/sample.php", status: "active-network", version: "1.0", update: "available", update_version: "1.1" },
  { name: "other", file: "other.php", status: "inactive", version: "2.0", update: "none", update_version: "" },
]
const special = [
  { name: "loader", file: "loader.php", status: "must-use", version: "" },
  { name: "object-cache.php", file: "object-cache.php", status: "dropin", version: "" },
]
const core = {
  last_checked: 1, version_checked: "6.9",
  updates: [{ response: "autoupdate", current: "6.9.2" }, { response: "upgrade", current: "6.9.1" }],
}
const plugins = {
  last_checked: 1,
  checked: { "sample/sample.php": "1.0", "other.php": "2.0" },
  response: { "sample/sample.php": { new_version: "1.1", package: "https://example.com/?token=private" } },
  no_update: { "other.php": { new_version: "2.0" } },
}

function observed(rows: unknown[], coreCache: unknown = core, pluginCache: unknown = plugins, extra: string[] = []) {
  return parseStackRead([
    "===CORE", "6.9", "===PLUGINSTART", "1", "===PLUGINS", JSON.stringify(rows),
    "===PLUGINOFFERS", JSON.stringify(pluginCache), "===CORECHECK", "version\n6.9.1",
    "===COREOFFERS", JSON.stringify(coreCache), ...extra, "===END",
  ].join("\n"))
}

describe("inspect stack", () => {
  test("normalizes the manifest and hashes it independent of plugin order", () => {
    const rows = [...regular, ...special]
    const result = observed(rows)
    expect(result).toEqual({
      kind: "wordpress", offersState: "known", pluginsSkipped: false,
      manifest: {
        schemaVersion: 1, wordpressVersion: "6.9", coreUpdateState: "available", coreUpdateVersion: "6.9.1",
        plugins: [
          { slug: "loader", status: "must-use", version: null, updateState: "none", updateVersion: null },
          { slug: "object-cache.php", status: "drop-in", version: null, updateState: "none", updateVersion: null },
          { slug: "other", status: "inactive", version: "2.0", updateState: "none", updateVersion: null },
          { slug: "sample", status: "active", version: "1.0", updateState: "available", updateVersion: "1.1" },
        ],
      },
      manifestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
    expect(observed(rows.reverse())).toEqual(result)
    expect(observed(rows, { ...core, updates: [] })).not.toMatchObject({
      manifestHash: "manifestHash" in result ? result.manifestHash : "",
    })
  })

  test("distinguishes a checked empty offer from missing or stale evidence", () => {
    const currentCore = { ...core, updates: [{ response: "latest", current: "6.9" }] }
    expect(observed([regular[1]], currentCore, { ...plugins, response: [] }, [
      "===CORECHECK", "Success: WordPress is at the latest version.",
    ])).toMatchObject({
      kind: "wordpress", offersState: "known", manifest: {
        coreUpdateState: "none", coreUpdateVersion: null,
        plugins: [{ slug: "other", updateState: "none", updateVersion: null }],
      },
    })
    expect(observed(regular, { ...core, version_checked: "6.8" }, null)).toMatchObject({
      kind: "wordpress", offersState: "unknown", manifest: {
        coreUpdateState: "unknown", coreUpdateVersion: null,
        plugins: [
          { slug: "other", updateState: "unknown", updateVersion: null },
          { slug: "sample", updateState: "unknown", updateVersion: null },
        ],
      },
    })
    expect(observed(regular, null)).toMatchObject({
      kind: "wordpress", offersState: "partial", manifest: { coreUpdateState: "unknown", plugins: [
        { slug: "other", updateState: "none", updateVersion: null },
        { slug: "sample", updateState: "available", updateVersion: "1.1" },
      ] },
    })
  })

  test("keeps an unrecognized plugin unknown without hiding other cached results", () => {
    const result = observed(regular, core, { ...plugins, no_update: [] })
    expect(result).toMatchObject({
      kind: "wordpress", offersState: "partial", manifest: {
        coreUpdateState: "available",
        plugins: [
          { slug: "other", updateState: "unknown", updateVersion: null },
          { slug: "sample", updateState: "available", updateVersion: "1.1" },
        ],
      },
    })
    expect(observed(regular)).not.toMatchObject({ manifestHash: "manifestHash" in result ? result.manifestHash : "" })
  })

  test("reports an incompatible offer recorded as no update as none", () => {
    const incompatible = { ...regular[1], update: "unavailable", update_version: "3.0" }
    expect(observed([incompatible])).toMatchObject({
      kind: "wordpress", offersState: "known", manifest: {
        plugins: [{ slug: "other", updateState: "none", updateVersion: null }],
      },
    })
  })

  test("accepts an explicit no-update entry for the installed version without a checked list", () => {
    const { checked, ...withoutChecked } = plugins
    expect(observed(regular, core, withoutChecked)).toMatchObject({
      kind: "wordpress", offersState: "partial", manifest: {
        plugins: [
          { slug: "other", updateState: "none", updateVersion: null },
          { slug: "sample", updateState: "unknown", updateVersion: null },
        ],
      },
    })
  })

  test("retains installed versions when plugins have to be skipped", () => {
    expect(observed(regular, core, plugins, ["===PLUGINSSKIPPED"])).toMatchObject({
      kind: "wordpress", pluginsSkipped: true, offersState: "partial", manifest: {
        coreUpdateState: "available", plugins: [
          { slug: "other", version: "2.0", updateState: "unknown", updateVersion: null },
          { slug: "sample", version: "1.0", updateState: "unknown", updateVersion: null },
        ],
      },
    })
  })

  test("preserves states and the hash when a fresh check returns the same lists", () => {
    const first = observed(regular)
    const next = observed(regular, { ...core, last_checked: 2 }, { ...plugins, last_checked: 2 }, ["===PLUGINSTART", "2"])
    expect(first).toMatchObject({ kind: "wordpress", offersState: "known", manifest: { coreUpdateState: "available" } })
    expect(next).toEqual(first)
  })

  test("retains a recorded core offer when a refresh fails but does not conclude none", () => {
    const current = { ...core, updates: [{ response: "latest", current: "6.9" }] }
    const failedCheck = ["===CORECHECK", "Warning: Failed to check for updates: connection timed out"]
    expect(observed(regular, core, plugins, failedCheck)).toMatchObject({
      kind: "wordpress", manifest: { coreUpdateState: "available", coreUpdateVersion: "6.9.1" },
    })
    for (const [snapshot, check] of [
      [current, failedCheck],
      [current, [...failedCheck, "Success: WordPress is at the latest version."]],
      [{ ...core, updates: [] }, ["===CORECHECK", "Success: WordPress is at the latest version."]],
    ] as const) {
      expect(observed(regular, snapshot, { last_checked: 1 }, [...check])).toMatchObject({
        kind: "wordpress", offersState: "unknown", manifest: {
          coreUpdateState: "unknown", coreUpdateVersion: null, plugins: [
            { slug: "other", updateState: "unknown" }, { slug: "sample", updateState: "unknown" },
          ],
        },
      })
    }
  })

  test("does not treat an older plugin cache as the result of the current check", () => {
    expect(observed(regular, core, plugins, ["===PLUGINSTART", "2"])).toMatchObject({
      kind: "wordpress", offersState: "partial", manifest: { plugins: [
        { slug: "other", updateState: "unknown" }, { slug: "sample", updateState: "unknown" },
      ] },
    })
  })

  test("distinguishes missing core, unreadable layouts, and failed observations", () => {
    expect(parseStackRead("===NOTWP\n")).toEqual({ kind: "not_wordpress" })
    expect(parseStackRead("===LOCATION\n")).toEqual({ kind: "unknown", reason: "wordpress_location_unknown" })
    expect(parseStackRead("===UNREADABLE\n")).toEqual({ kind: "unknown", reason: "site_files_unreadable" })
    expect(parseStackRead("===CORE\n6.9\n===PLUGINS\n[]\n")).toEqual({
      kind: "unknown", reason: "wordpress_read_failed",
    })
    expect(observed([{ name: "sample", version: "1.0" }])).toEqual({
      kind: "unknown", reason: "wordpress_read_failed",
    })
  })

  test("uses one policy-checked SSH command and skips regular plugins on retry", async () => {
    let calls = 0
    const result = await resolveStack("alias.example.com", client, cfg, {}, async (info, command, options) => {
      calls++
      expect(info).toEqual({
        domain: "alias.example.com", primaryDomain: "example.com", sshTarget: "example@192.0.2.1", port: 2222,
      })
      expect(options).toEqual({ logOutput: false })
      expect(classifySshCommand(command).decision).toBe("allow")
      expect(command).toContain("/sites/example.com/files/web")
      expect(command).toContain('--skip-themes --skip-packages --context=cli $SKIP "$@"')
      expect(command).toContain("SKIP=--skip-plugins; echo ===PLUGINSSKIPPED")
      expect(command).toContain("wp plugin list")
      expect(command).toContain("list=$(plugins --skip-update-check)")
      expect(command).toContain("wp core check-update --force-check")
      expect(command).not.toMatch(/cache flush|auto_prepend_file|allow_url_include|COREBEFORE/)
      return { ok: true, ...info, command, exitCode: 0, stdout: "===NOTWP\n", stderr: "", durationMs: 1 }
    })
    expect(calls).toBe(1)
    expect(result).toEqual({
      ok: true, schemaVersion: 1, domain: "example.com", siteId: 42, observedAt: expect.any(String), kind: "not_wordpress",
    })
    expect(stackReadScript({ ...site, php_version: "8.1; false" })).toBeNull()
  })

  test("reports SSH refusals without returning remote diagnostics", async () => {
    const result = await resolveStack(site.domain, client, cfg, {}, async (info, command) => ({
      ok: true, ...info, command, exitCode: 255, stdout: "", stderr: "Permission denied (publickey)", durationMs: 1,
    }))
    expect(result).toEqual({
      ok: false, domain: site.domain, reason: "permission_denied", message: "SSH authentication was refused.",
    })
  })
})
