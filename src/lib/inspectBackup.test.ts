import { expect, test } from "bun:test"
import { ApiError } from "../api/client.ts"
import type { Event, Server, Site } from "../api/types.ts"
import type { AppConfig } from "../config.ts"
import { resolveBackup } from "./cliInspect.ts"

const cfg = { token: "test-token" } as AppConfig
const site = {
  id: 42, domain: "example.com", server_id: 1,
  backups: {
    database: true, files: true, retention_period: 14, next_run_time: "2026-12-18T03:00:00Z",
    storage_provider: { id: 2, region: "example-region", bucket: "example-bucket" },
  },
} as Site
const now = Date.parse("2026-12-17T12:00:00Z")
const database = "Dumping database to example.sql.gz\r\n\x1b[32mDone: 4.2MB\x1b[0m"
const files = "Archiving files to example.tar.gz\nDone: 2 MiB"
const completed: Event = {
  id: 10, site_id: 42, server_id: 1, name: "Performing example.com backup",
  status: "deployed", created_at: "2026-12-16T03:00:00Z",
  started_at: null, finished_at: "2026-12-16T03:05:00Z", initiated_by: null, output: database + "\n" + files,
}

function page(data: Event[], next: string | null = null) {
  return { data, pagination: { previous: null, next, count: data.length, per_page: 100 } }
}

function client(pages = [page([completed])], detail = site) {
  return {
    listSites: async () => [site],
    getServer: async () => ({ id: 1, name: "web1.example.com", ip_address: null }) as Server,
    getSite: async () => detail,
    getEventPage: async () => page([]),
    async *eventPages(max: number) {
      yield* pages.slice(0, max)
    },
  }
}

test("reports safe settings and both archive sizes while surfacing a newer failed attempt", async () => {
  const failed = {
    ...completed, id: 11, status: "failed", output: database,
    created_at: "2026-12-17T03:00:00Z", finished_at: "2026-12-17T03:01:00Z",
  }
  const result = await resolveBackup(site.domain, client([page([failed, completed])]), cfg, { now })
  expect(result).toEqual({
    ok: true, domain: "example.com", siteId: 42,
    backups: { database: true, files: true, retentionDays: 14, nextRunAt: "2026-12-18T03:00:00.000Z" },
    historyComplete: true,
    receiptState: "found",
    latestAttempt: { state: "failed", eventId: 11, finishedAt: "2026-12-17T03:01:00.000Z" },
    receipts: [{
      eventId: 10, finishedAt: "2026-12-16T03:05:00.000Z",
      database: { present: true, sizeBytes: 4_200_000 },
      files: { present: true, sizeBytes: 2_097_152 },
    }],
  })
})

test("picks the newest completed event per component and keeps a running attempt visible", async () => {
  const filesOnly = {
    ...completed, id: 12, created_at: "2026-12-17T02:00:00Z", finished_at: "2026-12-17T02:05:00Z",
    output: "Archiving files to example.tar.gz\nDone: 12 MB unexpected",
  }
  const databaseOnly = { ...completed, output: database }
  const running = {
    ...filesOnly, id: 13, status: "queued", created_at: "2026-12-17T04:00:00Z", finished_at: null,
  }
  const wrongSite = { ...running, id: 14, site_id: 78 }
  const wrongServer = { ...running, id: 15, server_id: 2 }
  expect(await resolveBackup(site.domain, client([page([wrongServer, wrongSite, running, filesOnly, databaseOnly])]), cfg, { now }))
    .toMatchObject({
      historyComplete: true, receiptState: "found",
      latestAttempt: { state: "running", eventId: 13, finishedAt: null },
      receipts: [
        { eventId: 12, files: { present: true, sizeBytes: null }, database: { present: false, sizeBytes: null } },
        { eventId: 10, files: { present: false, sizeBytes: null }, database: { present: true, sizeBytes: 4_200_000 } },
      ],
    })
})

test("orders receipts by finish time and the latest attempt by creation time", async () => {
  const laterStart = { ...completed, id: 11, created_at: "2026-12-16T03:01:00Z" }
  const laterFinish = { ...completed, finished_at: "2026-12-16T03:07:00Z" }
  expect(await resolveBackup(site.domain, client([page([laterStart, laterFinish])]), cfg, { now }))
    .toMatchObject({ latestAttempt: { eventId: 11 }, receipts: [{ eventId: 10 }] })
})

test("reports missing only when the history can establish absence", async () => {
  const off = { ...site, backups: { database: false, files: false, retention_period: 14, is_backups_retention_period_enabled: false } }
  const atCutoff = { ...completed, created_at: "2026-12-09T12:00:00Z" }
  expect(await resolveBackup(site.domain, client([page([atCutoff], "next")], off), cfg, { now }))
    .toMatchObject({
      backups: { database: false, files: false, retentionDays: null, nextRunAt: null },
      historyComplete: true, receiptState: "missing", latestAttempt: { state: "missing" }, receipts: [],
    })

  const incomplete = { ...client(), async *eventPages() { yield page([], "next"); throw new Error("network error") } }
  expect(await resolveBackup(site.domain, incomplete, cfg, { now }))
    .toMatchObject({ historyComplete: false, receiptState: "unknown", latestAttempt: { state: "unknown" } })
})

test("keeps positive receipts from a partial feed even when the latest attempt is uncertain", async () => {
  expect(await resolveBackup(site.domain, client([page([completed], "next")]), cfg, { now }))
    .toMatchObject({
      historyComplete: false, receiptState: "found", latestAttempt: { state: "unknown", eventId: null },
      receipts: [{ eventId: completed.id }],
    })
})

test("distinguishes unusable archive output and a name-only event from a missing receipt", async () => {
  const unusable = { ...completed, output: "Done: 3 MB" }
  expect(await resolveBackup(site.domain, client([page([unusable])]), cfg, { now }))
    .toMatchObject({ historyComplete: true, receiptState: "unknown", latestAttempt: { state: "completed" }, receipts: [] })
  const nameOnly = { ...completed, site_id: null }
  expect(await resolveBackup(site.domain, client([page([nameOnly])]), cfg, { now }))
    .toMatchObject({ historyComplete: false, receiptState: "unknown", latestAttempt: { state: "unknown" }, receipts: [] })
})

test("returns a JSON-safe API failure when the event feed is unavailable", async () => {
  const offline = { ...client(), async *eventPages() { throw new ApiError("private response", 503) } }
  expect(await resolveBackup(site.domain, offline, cfg, { now })).toEqual({
    ok: false, domain: site.domain, reason: "api_error",
    message: "Could not read backup evidence from the SpinupWP API (HTTP 503).",
  })
})
