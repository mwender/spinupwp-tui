import { afterEach, describe, expect, mock, spyOn, test } from "bun:test"
import { inspectSites } from "./inspectSite.ts"
import { KumaClient, type KumaBeat } from "./uptimeKuma.ts"

const config = { token: "test", baseUrl: "https://api.example.test", uptimeKuma: null }
const connection = { url: "https://monitor.example.test", username: "test", password: "test" }
const site = (id: number, domain: string) => ({ id, domain, server_id: 7, is_wordpress: true })
const fleet = [
  site(4, "missing.example.test"),
  site(3, "stale.example.test"),
  site(2, "down.example.test"),
  {
    ...site(1, "covered.example.test"),
    additional_domains: [{ domain: "alias.example.test" }],
    git: {
      repo: "https://user:password@git.example.test/org/repo.git?key=secret#fragment",
      branch: "main", push_enabled: true, deploy_script: "secret script", deployment_url: "secret hook",
    },
    backups: { files: true, database: false, next_run_time: "2026-12-18T00:00:00Z", storage_provider: { bucket: "secret bucket" } },
  },
]

function api(sites: typeof fleet = fleet, serversAvailable = true) {
  let siteCount = sites.length
  spyOn(globalThis, "fetch").mockImplementation(Object.assign(async (input: Parameters<typeof fetch>[0]) => {
    const { pathname } = new URL(String(input))
    if (pathname === "/sites") return Response.json({ data: sites, pagination: { count: siteCount, next: null } })
    if (!serversAvailable) return new Response("private response", { status: 403 })
    return Response.json({ data: [{ id: 7, name: "web1", ip_address: "192.0.2.7" }], pagination: { count: 1, next: null } })
  }, { preconnect: fetch.preconnect }))
  return { changeTotal: (count: number) => { siteCount = count } }
}

afterEach(() => mock.restore())

describe("site inspection", () => {
  test("looks up an alternate domain and projects only public settings", async () => {
    api()
    const result = await inspectSites(config, "ALIAS.example.test.")
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(result).toMatchObject({
      ok: true,
      schemaVersion: 1,
      sources: { sites: "complete", servers: "complete", kuma: "unconfigured" },
      sites: [{
        domain: "covered.example.test", alternateDomains: ["alias.example.test"],
        siteId: 1, serverId: 7, serverName: "web1", isWordPress: true,
        git: { repo: "https://git.example.test/org/repo.git", branch: "main", pushEnabled: true },
        backups: { files: true, database: false, nextRunAt: "2026-12-18T00:00:00.000Z" },
        monitoring: { coverage: "unknown", health: "unknown", checkedAt: null },
      }],
    })
    expect(JSON.stringify(result)).not.toMatch(/password|secret|192\.0\.2\.7/)
  })

  test("treats ambiguous domains and an incomplete site list as failed reads", async () => {
    const requests = api([...fleet, site(5, "alias.example.test")])
    expect(await inspectSites(config, "alias.example.test")).toMatchObject({ ok: false, reason: "multiple_matches" })
    requests.changeTotal(fleet.length + 2)
    expect(await inspectSites(config, null)).toMatchObject({ ok: false, reason: "api_error" })
  })

  test("keeps site rows when server or Kuma data is unavailable", async () => {
    api(fleet, false)
    spyOn(KumaClient, "connect").mockRejectedValue(new Error("private connection details"))
    const result = await inspectSites({ ...config, uptimeKuma: connection }, null)
    expect(result).toMatchObject({ ok: true, sources: { servers: "unavailable", kuma: "unavailable" } })
    if (!result.ok) throw new Error(result.message)
    expect(result.sites.map((row) => row.siteId)).toEqual([1, 2, 4, 3])
    expect(result.sites.every((row) => row.serverName === null && row.monitoring.coverage === "unknown")).toBe(true)
  })

  test("uses current beats on exact hostnames and exposes incomplete Kuma reads", async () => {
    api()
    const monitors = [
      { id: 1, type: "http", url: "https://alias.example.test/?key=secret", active: true },
      { id: 2, type: "keyword", url: "https://down.example.test", active: 1 },
      { id: 3, type: "http", url: "https://stale.example.test", active: true },
      { id: 4, type: "dns", url: "https://missing.example.test", active: true },
      { id: 5, type: "http", url: "https://missing.example.test", active: false },
      { id: 6, type: "http", url: "https://covered.example.test", active: true },
    ]
    const current = new Date(Date.now() - 10_000).toISOString()
    const stale = new Date(Date.now() - 3_600_000).toISOString()
    const beats = new Map<number, KumaBeat[]>([
      [1, [{ status: 1, time: current.replace("T", " ").replace("Z", "") }, { status: 0, time: stale }]],
      [2, [{ status: 0, time: current }]],
      [3, [{ status: 1, time: stale }]],
    ])
    const reader = {
      login: async () => ({ ok: true, jwt: "private" }),
      disconnect: () => {},
      getMonitors: async () => monitors,
      waitForSnapshot: async (ids: number[]) => {
        expect([...ids].sort()).toEqual([1, 2, 3, 6])
        return beats.has(6)
      },
      beatsFor: (id: number) => beats.get(id) ?? [],
    }
    spyOn(KumaClient, "connect").mockResolvedValue(reader as unknown as KumaClient)
    const result = await inspectSites({ ...config, uptimeKuma: connection }, null)
    expect(result).toMatchObject({ ok: true, sources: { kuma: "partial" } })
    if (!result.ok) throw new Error(result.message)
    expect(result.sites.map((row) => row.monitoring)).toEqual([
      { coverage: "covered", health: "unknown", checkedAt: current },
      { coverage: "covered", health: "down", checkedAt: current },
      { coverage: "missing", health: "unknown", checkedAt: null },
      { coverage: "covered", health: "unknown", checkedAt: null },
    ])
    expect(JSON.stringify(result)).not.toMatch(/key=secret|private/)
    beats.set(6, [{ status: 1, time: current }])
    const complete = await inspectSites({ ...config, uptimeKuma: connection }, null)
    expect(complete).toMatchObject({ ok: true, sources: { kuma: "complete" } })
    if (!complete.ok) throw new Error(complete.message)
    expect(complete.sites[0]?.monitoring).toEqual({ coverage: "covered", health: "healthy", checkedAt: current })
  })
})
