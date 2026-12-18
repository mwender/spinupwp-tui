import { isIP } from "node:net"
import { ApiError, SpinupWPClient } from "../api/client.ts"
import type { Site } from "../api/types.ts"
import { loadConfig, type AppConfig } from "../config.ts"
import { withKuma, type KumaBeat, type KumaMonitor } from "./uptimeKuma.ts"

const USAGE = "Usage: spinuptui inspect site <domain> | spinuptui inspect site --all"
const KUMA_SNAPSHOT_TIMEOUT_MS = 5_000
const DEFAULT_HEARTBEAT_AGE_MS = 5 * 60_000
const WEB_MONITORS = new Set(["http", "keyword", "json-query", "real-browser"])

type KumaSource = "complete" | "partial" | "unavailable" | "unconfigured"
type Monitoring = {
  coverage: "covered" | "missing" | "unknown"
  health: "healthy" | "down" | "unknown"
  checkedAt: string | null
}
const UNKNOWN_MONITORING: Monitoring = { coverage: "unknown", health: "unknown", checkedAt: null }

function normalizeDomain(domain: string): string {
  return domain.toLowerCase().replace(/\.$/, "")
}

function siteDomains(site: Site): string[] {
  return [site.domain, ...(site.additional_domains ?? []).map((alias) => alias.domain)]
}

function parseTime(value: string | null | undefined): number {
  // Kuma uses UTC SQL timestamps, including on hosts with a local time zone.
  const time = value?.replace(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d(?:\.\d+)?)$/, "$1T$2Z")
  return time ? Date.parse(time) : NaN
}

function isoTime(value: string | null | undefined): string | null {
  const ms = parseTime(value)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

function publicRepo(repo: string | null | undefined): string | null {
  const value = repo?.trim()
  if (!value || /[\s\\]/.test(value)) return null
  const scp = /^(?:[^@/:?#]+@)?([\w.-]+):\/?([^@\s:?#]+)(?:[?#].*)?$/.exec(value)
  const url = URL.parse(value.includes("://") || !scp ? value : `ssh://${scp[1]}/${scp[2]}`)
  if (!url || !["http:", "https:", "ssh:", "git:"].includes(url.protocol) || !url.hostname ||
      isIP(url.hostname.replace(/^\[|\]$/g, "")) || url.pathname.length < 2) return null
  return `${url.protocol}//${url.host}${url.pathname}`
}

function monitorHost(monitor: KumaMonitor): string | null {
  if ((monitor.active !== true && monitor.active !== 1) || !WEB_MONITORS.has(monitor.type) || !monitor.url) return null
  const url = URL.parse(monitor.url)
  return url && (url.protocol === "http:" || url.protocol === "https:") ? normalizeDomain(url.hostname) : null
}

function latestHeartbeat(beats: KumaBeat[], now: number): { status: number; time: number } | null {
  let latest: { status: number; time: number } | null = null
  for (const beat of beats) {
    const time = parseTime(beat.time)
    if (time <= now && (!latest || time >= latest.time)) latest = { status: beat.status, time }
  }
  return latest
}

function summarizeMonitoring(monitors: KumaMonitor[], ambiguous: boolean, readBeats: (id: number) => KumaBeat[], now: number): Monitoring {
  if (!monitors.length) return ambiguous ? UNKNOWN_MONITORING : { ...UNKNOWN_MONITORING, coverage: "missing" }
  const checks = monitors.map((monitor) => {
    const beat = latestHeartbeat(readBeats(monitor.id), now)
    const maxAge = Math.max(DEFAULT_HEARTBEAT_AGE_MS, 2000 * (Number(monitor.interval) || 0), 2000 * (Number(monitor.retryInterval) || 0))
    return beat && now - beat.time <= maxAge ? beat : null
  })
  const down = checks.filter((b) => b?.status === 0)
  const healthy = !ambiguous && checks.every((b) => b?.status === 1)
  const times = (down.length ? down : checks).flatMap((b) => b ? [b.time] : [])
  const checkedAt = times.length ? new Date(healthy ? Math.min(...times) : Math.max(...times)).toISOString() : null
  return { coverage: "covered", health: down.length ? "down" : healthy ? "healthy" : "unknown", checkedAt }
}

async function readMonitoring(
  connection: AppConfig["uptimeKuma"],
  siteIds: Set<number>,
  domainOwners: Map<string, Set<number>>,
): Promise<{ source: KumaSource; bySite: Map<number, Monitoring> }> {
  if (!connection) return { source: "unconfigured", bySite: new Map() }
  try {
    const { result } = await withKuma(connection, async (kuma) => {
      const monitors = new Map<number, KumaMonitor[]>()
      const ambiguous = new Set<number>()
      for (const monitor of await kuma.getMonitors()) {
        const host = monitorHost(monitor)
        const owners = host ? domainOwners.get(host) : undefined
        if (!owners) continue
        for (const id of owners) {
          if (!siteIds.has(id)) continue
          if (owners.size > 1) {
            ambiguous.add(id)
          } else {
            const checks = monitors.get(id) ?? []
            checks.push(monitor)
            monitors.set(id, checks)
          }
        }
      }
      const monitorIds = [...monitors.values()].flatMap((checks) => checks.map((monitor) => monitor.id))
      const complete = await kuma.waitForSnapshot(monitorIds, KUMA_SNAPSHOT_TIMEOUT_MS)
      const now = Date.now()
      const bySite = new Map([...siteIds].map((id) => [
        id, summarizeMonitoring(monitors.get(id) ?? [], ambiguous.has(id), (monitorId) => kuma.beatsFor(monitorId), now),
      ]))
      return { source: complete ? "complete" as const : "partial" as const, bySite }
    })
    return result
  } catch {
    return { source: "unavailable", bySite: new Map() }
  }
}

function failure(reason: string, message: string) {
  return { ok: false as const, schemaVersion: 1, reason, message }
}

export async function inspectSites(cfg: Pick<AppConfig, "token" | "baseUrl" | "uptimeKuma">, domain: string | null) {
  if (!cfg.token) return failure("no_token", "No SpinupWP API token configured. Run spinuptui login.")
  const client = new SpinupWPClient(cfg)
  const requireComplete = { requireComplete: true }
  const [siteRead, serverRead] = await Promise.allSettled([client.listSites(undefined, requireComplete), client.listServers(requireComplete)])
  if (siteRead.status === "rejected") {
    if (siteRead.reason instanceof ApiError && siteRead.reason.status === 401) {
      return failure("token_rejected", "SpinupWP rejected the configured API token.")
    }
    return failure("api_error", "Could not read the complete SpinupWP site list.")
  }
  const allSites = siteRead.value
  const domainOwners = new Map<string, Set<number>>()
  for (const site of allSites) {
    for (const name of siteDomains(site)) {
      const host = normalizeDomain(name)
      const owners = domainOwners.get(host) ?? new Set<number>()
      owners.add(site.id)
      domainOwners.set(host, owners)
    }
  }
  const matching = domain ? domainOwners.get(normalizeDomain(domain)) : undefined
  if (domain && !matching) return failure("site_not_found", "No site matches that domain in this SpinupWP account.")
  if (matching && matching.size > 1) return failure("multiple_matches", "Multiple sites match that domain. Use --all to see each site ID.")

  const sites = matching ? allSites.filter((site) => matching.has(site.id)) : allSites
  const servers = new Map(serverRead.status === "fulfilled" ? serverRead.value.map((server) => [server.id, server.name]) : [])
  const { source, bySite } = await readMonitoring(cfg.uptimeKuma, new Set(sites.map((site) => site.id)), domainOwners)
  return {
    ok: true as const,
    schemaVersion: 1,
    observedAt: new Date().toISOString(),
    sources: {
      sites: "complete",
      servers: serverRead.status === "rejected" ? "unavailable"
        : sites.some((site) => !servers.has(site.server_id)) ? "partial" : "complete",
      kuma: source,
    },
    sites: sites.sort((a, b) => a.domain.localeCompare(b.domain) || a.id - b.id).map((site) => ({
      domain: site.domain,
      alternateDomains: siteDomains(site).slice(1).sort(),
      siteId: site.id,
      serverId: site.server_id,
      serverName: servers.get(site.server_id) ?? null,
      isWordPress: site.is_wordpress,
      git: {
        repo: site.git?.enabled === false ? null : publicRepo(site.git?.repo),
        branch: site.git?.enabled === false ? null : site.git?.branch ?? null,
        pushEnabled: site.git?.enabled !== false && site.git?.push_enabled === true,
      },
      backups: {
        database: site.backups?.database === true,
        files: site.backups?.files === true,
        nextRunAt: isoTime(site.backups?.next_run_time),
      },
      monitoring: bySite.get(site.id) ?? UNKNOWN_MONITORING,
    })),
  }
}

export async function runInspectSite(args: string[]): Promise<number> {
  const [subcommand, target] = args
  const valid = args.length === 2 && subcommand === "site" && target &&
    (target === "--all" || (!target.startsWith("-") && !/[/@:?#\s]/.test(target)))
  if (!valid) {
    console.log(JSON.stringify(failure("usage", USAGE)))
    return 2
  }
  const result = await inspectSites(loadConfig(), target === "--all" ? null : target)
  console.log(JSON.stringify(result))
  return result.ok ? 0 : 1
}
