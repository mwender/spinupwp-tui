import { describe, expect, test } from "bun:test"
import { ApiError } from "../api/client.ts"
import type { Event, Server, Site } from "../api/types.ts"
import type { AppConfig } from "../config.ts"
import { resolveDeploy, runInspect } from "./cliInspect.ts"

const cfg = { token: "test-token" } as AppConfig
const site = {
  id: 42, domain: "example.com", server_id: 1,
  additional_domains: [{ domain: "alias.example.com" }],
  git: {
    repo: "https://user:secret@example.com/team/site.git?token=secret#secret",
    branch: "main", push_enabled: true, deploy_script: "# composer update\ncd ~/files && composer install --no-dev",
  },
} as Site
const event: Event = {
  id: 70, site_id: 42, server_id: 1, name: "Fetching git changes for example.com",
  status: "deployed", created_at: "2026-01-02T03:04:05.000000Z",
  started_at: null, finished_at: "2026-01-02T03:05:00Z", initiated_by: null, output: "secret event output",
}
const after = Date.parse("2026-01-02T00:00:00Z")

function page(data: Event[], next: string | null = null) {
  return { data, pagination: { previous: null, next, count: data.length, per_page: 100 } }
}

function client(pages = [page([event])]) {
  return {
    listSites: async () => [site],
    getServer: async (id: number) => ({ id, name: `web${id}.example.com`, ip_address: null }) as Server,
    getSite: async (_id: number) => site,
    getEventPage: async (_page: number, _limit: number) => page([]),
    async *eventPages(maxPages: number) {
      yield* pages.slice(0, maxPages)
    },
  }
}

describe("inspect deploy", () => {
  test("reads Git settings and safe event fields for the resolved site", async () => {
    const events = [
      { ...event, id: 73, name: "Running deploy script for example.com", created_at: "2026-01-02T03:06:00Z" },
      { ...event, id: 72, site_id: 56 }, // same domain and server, different site
      { ...event, id: 71, name: "Creating site example.com" },
      { ...event, commit: "0123456789abcdef" },
      { ...event, id: 69, created_at: new Date(after).toISOString() }, // exclusive cutoff
    ]
    const result = await resolveDeploy("alias.example.com", client([page(events)]), cfg, { after })

    expect(result).toEqual({
      ok: true, domain: "example.com", siteId: 42,
      git: { repo: "https://example.com/team/site.git", branch: "main", pushEnabled: true, scriptState: "no_unbounded_composer" },
      eventState: "succeeded",
      historyComplete: true,
      deployments: [
        { id: 73, kind: "deploy_script", status: "deployed", createdAt: "2026-01-02T03:06:00.000Z", startedAt: null, finishedAt: "2026-01-02T03:05:00.000Z" },
        { id: 70, kind: "git_deploy", status: "deployed", createdAt: "2026-01-02T03:04:05.000Z", startedAt: null, finishedAt: "2026-01-02T03:05:00.000Z", commit: "0123456789abcdef" },
      ],
    })
  })

  test("passes through the usual ambiguity and accepts a short server name", async () => {
    const other = { ...site, id: 56, server_id: 2 }
    const api = { ...client([page([])]), listSites: async () => [site, other], getSite: async () => other }
    const result = await resolveDeploy(site.domain, api, cfg, { after })
    expect(result).toMatchObject({
      ok: false, reason: "multiple_matches",
      candidates: [{ siteId: 42, serverId: 1, server: "web1.example.com" }, { siteId: 56, serverId: 2, server: "web2.example.com" }],
    })
    expect(await resolveDeploy(site.domain, api, cfg, { after, server: "WEB2" })).toMatchObject({ ok: true, siteId: 56 })
  })

  test.each([
    ["queued", "pending"], ["updating", "pending"], ["failed", "failed"], ["new_status", "unknown"],
  ])("uses the latest event when its provider status is %s", async (status, eventState) => {
    const events = [{ ...event, id: 71, status }, event]
    expect(await resolveDeploy(site.domain, client([page(events)]), cfg, { after })).toMatchObject({ ok: true, eventState })
  })

  test("distinguishes a covered empty window from incomplete history", async () => {
    const old = { ...event, id: 69, created_at: "2026-01-01T00:00:00Z" }
    const other = { ...event, site_id: 56 }
    expect(await resolveDeploy(site.domain, client([page([other], "next"), page([old], "next")]), cfg, { after }))
      .toMatchObject({ ok: true, eventState: "missing", historyComplete: true, deployments: [] })

    const capped = Array.from({ length: 11 }, (_, i) => page([{ ...other, id: 100 - i }], "next"))
    expect(await resolveDeploy(site.domain, client(capped), cfg, { after }))
      .toMatchObject({ ok: true, eventState: "unknown", historyComplete: false, deployments: [] })

    const partial = { ...client(), async *eventPages() { yield page([event], "next"); throw new Error("network failure") } }
    expect(await resolveDeploy(site.domain, partial, cfg, { after }))
      .toMatchObject({ ok: true, eventState: "unknown", historyComplete: false, deployments: [{ id: event.id }] })
  })

  test("an ordered feed can establish the latest state even with older pages unread", async () => {
    const latest = { ...event, name: "Running deploy script for example.com" }
    const older = { ...event, id: 69, site_id: 56, created_at: "2026-01-02T02:00:00Z" }
    const partial = { ...client(), async *eventPages() { yield page([latest, older], "next"); throw new Error("network failure") } }
    expect(await resolveDeploy(site.domain, partial, cfg, { after }))
      .toMatchObject({ ok: true, eventState: "succeeded", historyComplete: false, deployments: [{ id: latest.id }] })
  })

  test("repairs a shuffled timestamp boundary and reports each deployment once", async () => {
    const other = { ...event, site_id: 56, created_at: "2026-01-02T04:00:00Z" }
    const first = Array.from({ length: 98 }, (_, i) => ({ ...other, id: 300 - i }))
    const repeated = { ...event, name: "Running deploy script for example.com" }
    const tied = { ...event, id: 69, site_id: 56 }
    const hidden = { ...repeated, id: 71, status: "failed" }
    const old = { ...other, id: 68, created_at: "2026-01-01T00:00:00Z" }
    const pages = [page([...first, repeated, tied], "next"), page([repeated, old], "next")]
    const api = {
      ...client(pages),
      getEventPage: async (n: number, limit: number) => {
        expect([n, limit]).toEqual([2, 97])
        return page([first.at(-1)!, tied, hidden, repeated, old], "next")
      },
    }
    expect(await resolveDeploy(site.domain, api, cfg, { after }))
      .toMatchObject({
        ok: true, eventState: "failed", historyComplete: true, deployments: [{ id: 71 }, { id: 70 }],
      })
    expect(await resolveDeploy(site.domain, client(pages), cfg, { after }))
      .toMatchObject({
        ok: true, eventState: "unknown", historyComplete: false, deployments: [{ id: 70 }],
      })
    const newer = { ...other, id: 400, site_id: site.id, name: repeated.name }
    const aheadOfGap = [page([newer, ...first.slice(1), repeated, tied], "next"), pages[1]!]
    expect(await resolveDeploy(site.domain, client(aheadOfGap), cfg, { after }))
      .toMatchObject({
        ok: true, eventState: "succeeded", historyComplete: false, deployments: [{ id: 400 }, { id: 70 }],
      })
  })

  test("a finished Git fetch waits for the configured script and stays inconclusive if it never appears", async () => {
    const finished_at = new Date().toISOString()
    const fresh = { ...event, created_at: finished_at, finished_at }
    expect(await resolveDeploy(site.domain, client([page([fresh])]), cfg, { after }))
      .toMatchObject({ ok: true, eventState: "pending", historyComplete: true })
    expect(await resolveDeploy(site.domain, client(), cfg, { after }))
      .toMatchObject({ ok: true, eventState: "unknown", historyComplete: true })

    const noScript = { ...client(), getSite: async () => ({ ...site, git: { ...site.git!, deploy_script: null } }) }
    expect(await resolveDeploy(site.domain, noScript, cfg, { after }))
      .toMatchObject({ ok: true, eventState: "succeeded", historyComplete: true })
  })

  test("requires an event site id for positive evidence", async () => {
    const ambiguous = { ...event, site_id: undefined }
    expect(await resolveDeploy(site.domain, client([page([ambiguous])]), cfg, { after }))
      .toMatchObject({ ok: true, eventState: "unknown", historyComplete: false, deployments: [] })
  })

  test("reports a disabled Git configuration and an empty future window", async () => {
    const api = {
      ...client(), getSite: async () => ({ ...site, git: { ...site.git!, enabled: false } }),
      async *eventPages() { throw new Error("a future window needs no API event read") },
    }
    expect(await resolveDeploy(site.domain, api, cfg, { after: Date.now() + 60_000 }))
      .toMatchObject({
        ok: true, eventState: "missing", historyComplete: true, deployments: [],
        git: { repo: null, branch: null, pushEnabled: false, scriptState: "absent" },
      })
  })

  test.each([
    ["php /usr/local/bin/composer.phar --working-dir ~/files require vendor/plugin", "unbounded_composer"],
    ["COMPOSER_MEMORY_LIMIT=-1 composer --no-interaction \\\n  'update'", "unbounded_composer"],
    ["echo ok | ./composer remove vendor/plugin", "unbounded_composer"],
    ['bash "$DEPLOY_SCRIPT"', "unknown"],
    ["composer `cat action`", "unknown"],
    [undefined, "unknown"],
    [null, "absent"],
  ])("classifies %j without returning the script", async (deploy_script, scriptState) => {
    const git = { ...site.git!, deploy_script, repo: "private-user@git.example.com:team/site.git" }
    const api = { ...client(), getSite: async () => ({ ...site, git }) }
    expect(await resolveDeploy(site.domain, api, cfg, { after })).toMatchObject({
      git: { repo: "ssh://git.example.com/team/site.git", scriptState },
    })
  })

  test("returns a safe error when the event feed cannot be read", async () => {
    const api = { ...client(), async *eventPages() { throw new ApiError("secret response body", 503) } }
    expect(await resolveDeploy(site.domain, api, cfg, { after })).toEqual({
      ok: false, domain: site.domain, reason: "api_error", message: "Could not read deployment evidence from the SpinupWP API (HTTP 503).",
    })
  })

  test.each([
    [], ["other"], ["deploy"], ["deploy", "example.com", "extra"], ["stack"],
    ["backup"], ["backup", "example.com", "--after", "2026-01-02T00:00Z"],
    ["stack", "example.com", "--after", "2026-01-02T00:00Z"], ["stack", "example.com", "--server"],
    ["deploy", "example.com", "--unknown"], ["deploy", "example.com", "--server"],
    ["deploy", "example.com", "--after", "2026-01-02"], ["deploy", "example.com", "--after", "2026-02-30T00:00Z"],
  ].map((args) => [args] as const))("rejects %j before making API calls", async (args) => {
    const entries: string[] = []
    const log = console.log
    try {
      console.log = (message: string) => entries.push(message)
      expect(await runInspect([...args])).toBe(1)
    } finally {
      console.log = log
    }
    expect(entries.map((entry) => JSON.parse(entry))).toEqual([{ ok: false, reason: "usage", message: expect.any(String) }])
  })
})
