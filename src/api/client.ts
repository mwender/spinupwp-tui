// Thin typed wrapper around the SpinupWP REST API using fetch + Bearer auth.
// Reads (GET) work with any token. The handful of write methods (e.g.
// upgradeSitePhp) need a Read/Write-scoped token; since the API exposes no
// token-scope endpoint, a write that comes back 403 is treated as "token is
// read-only" (see mutate()).

import type {
  ApiList,
  ApiSingle,
  Server,
  Site,
  Event,
  ProviderMetadata,
  CreateServerPayload,
  CreateSitePayload,
  AdditionalDomain,
  AddDomainPayload,
  UpdateSiteGitPayload,
  PageCachePayload,
  NginxSettings,
  PathRedirect,
} from "./types.ts"

// The restartable services SpinupWP exposes (POST /servers/{id}/services/{svc}/restart).
export type ServerService = "nginx" | "php" | "mysql" | "redis"

export class ApiError extends Error {
  status: number
  body?: string
  constructor(message: string, status: number, body?: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.body = body
  }
}

// Pull the human-readable reason out of a SpinupWP error body. The API answers
// validation failures Laravel-style — {"message": "...", "errors": {field: [..]}}
// — and a bare "HTTP 400" hides exactly the part the user needs (which field,
// and why). Returns "" when the body has nothing usable, so callers can fall
// back to the status-only message.
export function apiErrorDetail(body: string | undefined): string {
  const text = (body ?? "").trim()
  if (!text) return ""
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    // Not JSON (an HTML error page, say) — a short plain-text body is still worth
    // showing; anything long is noise.
    return text.length <= 200 && !text.startsWith("<") ? text : ""
  }
  if (!json || typeof json !== "object") return ""
  const j = json as { message?: unknown; error?: unknown; errors?: unknown }
  const parts: string[] = []
  const message = typeof j.message === "string" ? j.message : typeof j.error === "string" ? j.error : ""
  if (j.errors && typeof j.errors === "object") {
    for (const v of Object.values(j.errors as Record<string, unknown>)) {
      for (const m of Array.isArray(v) ? v : [v]) if (typeof m === "string" && !parts.includes(m)) parts.push(m)
    }
  }
  // Laravel's top-level message usually just repeats the first field error
  // ("The php version is invalid. (and 1 more error)") — prefer the field list.
  if (parts.length) return parts.join(" ")
  return message
}

function httpErrorMessage(status: number, body: string): string {
  const detail = apiErrorDetail(body)
  return detail ? `SpinupWP API error (HTTP ${status}): ${detail}` : `SpinupWP API error (HTTP ${status}).`
}

export interface ClientOptions {
  token: string
  baseUrl: string
}

// The public surface the store (and Onboarding) actually calls. Extracted so a fake
// implementation (see src/dev/mockClient.ts, used by SPINUP_DEV_MODE) can stand in for
// SpinupWPClient wherever it's consumed, without either side depending on the other.
export interface SpinupWPClientLike {
  validateToken(): Promise<{ ok: true } | { ok: false; reason: string }>
  listServers(): Promise<Server[]>
  getServer(id: number): Promise<Server>
  providerMetadata(provider: string): Promise<ProviderMetadata>
  createServer(payload: CreateServerPayload): Promise<{ event_id: number }>
  listSites(serverId?: number): Promise<Site[]>
  getSite(id: number): Promise<Site>
  createSite(payload: CreateSitePayload): Promise<{ event_id: number }>
  updateSiteGit(siteId: number, payload: UpdateSiteGitPayload): Promise<{ event_id: number | null } | undefined>
  enablePageCache(siteId: number, payload?: PageCachePayload): Promise<{ event_id: number }>
  updatePageCache(siteId: number, payload: PageCachePayload): Promise<{ event_id: number }>
  disablePageCache(siteId: number): Promise<{ event_id: number }>
  updateNginx(siteId: number, payload: NginxSettings): Promise<{ event_ids: number[] }>
  listPathRedirects(siteId: number): Promise<PathRedirect[]>
  addPathRedirect(siteId: number, payload: Omit<PathRedirect, "created_at">): Promise<{ event_id: number }>
  enableWpCron(siteId: number, interval: number): Promise<{ event_id: number }>
  updateWpCron(siteId: number, interval: number): Promise<{ event_id: number }>
  disableWpCron(siteId: number): Promise<{ event_id: number }>
  enableHttps(siteId: number): Promise<{ event_id: number }>
  disableHttps(siteId: number): Promise<{ event_id: number } | undefined>
  purgePageCache(siteId: number): Promise<{ event_id: number }>
  purgeObjectCache(siteId: number): Promise<{ event_id: number }>
  listSiteDomains(siteId: number): Promise<AdditionalDomain[]>
  addSiteDomain(siteId: number, payload: AddDomainPayload): Promise<{ event_id: number }>
  listEvents(maxPages?: number): Promise<Event[]>
  getEvent(id: number): Promise<Event>
  upgradeSitePhp(siteId: number, phpVersion: string): Promise<{ event_id: number }>
  rebootServer(serverId: number): Promise<{ event_id: number }>
  restartService(serverId: number, service: ServerService): Promise<{ event_id: number }>
  disableSite(siteId: number): Promise<{ event_id: number }>
  enableSite(siteId: number): Promise<{ event_id: number }>
}

const MAX_PAGES = 100 // hard safety cap when auto-paginating

// ---- Rate-limit awareness -------------------------------------------------
// SpinupWP sends X-RateLimit-Remaining on every response (Laravel throttle,
// 1-minute windows). All traffic funnels through fetchWithRateLimit below:
// PROACTIVE pacing — when the window is nearly spent, spread the remaining
// requests across what's left of it instead of slamming into the wall — plus
// REACTIVE Retry-After backoff on 429 (safe to retry: a 429 was rejected before
// any processing). Module-level so every client instance shares one budget.
// Born from the 2026-07-02 prod clone retry, where three concurrent site workers'
// event polling burned the window and made SUCCESSFUL operations look failed.
let rlRemaining = Infinity
let rlResetAt = 0
let rlLimit = 0 // X-RateLimit-Limit as last seen; 0 = no response yet
export const RL_LOW_WATER = 8 // start pacing when fewer than this many requests remain
const RL_MAX_RETRIES = 3
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function rlUpdate(headers: Headers): void {
  // Number(null) is 0, so a missing header must not read as "0 left".
  const remHeader = headers.get("x-ratelimit-remaining")
  const rem = Number(remHeader)
  if (remHeader !== null && Number.isFinite(rem)) rlRemaining = rem
  const limit = Number(headers.get("x-ratelimit-limit"))
  if (Number.isFinite(limit) && limit > 0) rlLimit = limit
  // No reset header outside 429s — assume the standard 1-minute window rolls over.
  if (rlResetAt < Date.now()) rlResetAt = Date.now() + 60_000
  rlNotify()
}

// Read side for the header's headroom indicator: what's left of this minute's
// budget, so a user sees the wall coming before a 429 (or before pacing makes
// the app feel slow). null until the first response has told us the limit.
export interface RateLimitSnapshot {
  remaining: number
  limit: number
  resetAt: number
}
const rlListeners = new Set<() => void>()
function rlNotify(): void {
  for (const l of rlListeners) l()
}
export function rateLimitSnapshot(): RateLimitSnapshot | null {
  if (!rlLimit || !Number.isFinite(rlRemaining)) return null
  // Past the window's end the last count is stale: a fresh window is full.
  const remaining = rlResetAt < Date.now() ? rlLimit : rlRemaining
  return { remaining, limit: rlLimit, resetAt: rlResetAt }
}
export function onRateLimitChange(listener: () => void): () => void {
  rlListeners.add(listener)
  return () => rlListeners.delete(listener)
}

async function rlGate(): Promise<void> {
  if (rlRemaining > RL_LOW_WATER) return
  const windowLeft = Math.max(0, rlResetAt - Date.now())
  const delay = rlRemaining <= 1 ? windowLeft : Math.ceil(windowLeft / Math.max(1, rlRemaining))
  if (delay > 0) await sleep(delay + Math.random() * 300)
}

export class SpinupWPClient implements SpinupWPClientLike {
  private token: string
  private baseUrl: string

  constructor(opts: ClientOptions) {
    this.token = opts.token
    this.baseUrl = opts.baseUrl.replace(/\/+$/, "")
  }

  // Gate → fetch → learn from headers; on 429 wait out Retry-After (default 20s)
  // and retry a few times before surfacing it. Network errors become ApiError(0).
  private async fetchWithRateLimit(url: string, init: RequestInit): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      await rlGate()
      let res: Response
      try {
        res = await fetch(url, init)
      } catch (err) {
        throw new ApiError(`Network error reaching the SpinupWP API: ${(err as Error).message}`, 0)
      }
      rlUpdate(res.headers)
      if (res.status === 429 && attempt < RL_MAX_RETRIES) {
        const ra = Number(res.headers.get("retry-after"))
        const waitMs = (Number.isFinite(ra) && ra > 0 ? ra : 20) * 1000
        rlRemaining = 0
        rlResetAt = Date.now() + waitMs
        rlNotify()
        await sleep(waitMs + Math.random() * 500)
        continue
      }
      return res
    }
  }

  private async request<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
    const url = new URL(this.baseUrl + path)
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v))
      }
    }

    const res = await this.fetchWithRateLimit(url.toString(), {
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: "application/json",
        "User-Agent": "spinupwp-tui",
      },
    })

    if (res.status === 401) {
      throw new ApiError("Unauthorized — your access token was rejected (401).", 401)
    }
    if (res.status === 403) {
      throw new ApiError("Forbidden — this token lacks permission for that resource (403).", 403)
    }
    if (res.status === 429) {
      throw new ApiError("Rate limited by the SpinupWP API (429). Try again shortly.", 429)
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "")
      throw new ApiError(httpErrorMessage(res.status, body), res.status, body)
    }

    return (await res.json()) as T
  }

  // Write request (POST/PUT/PATCH/DELETE) with a JSON body. A 403 here almost
  // always means the token lacks Read/Write scope — there's no scope endpoint to
  // check up front, so we detect it by attempting the write and translating the
  // 403 into an actionable message. All other statuses mirror request().
  private async mutate<T>(path: string, method: string, body?: unknown): Promise<T> {
    const url = this.baseUrl + path
    const res = await this.fetchWithRateLimit(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "spinupwp-tui",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    if (res.status === 401) {
      throw new ApiError("Unauthorized — your access token was rejected (401).", 401)
    }
    if (res.status === 403) {
      throw new ApiError(
        "Your token is read-only — this action needs a Read/Write token. Run `spinuptui login` to set one.",
        403,
      )
    }
    if (res.status === 429) {
      throw new ApiError("Rate limited by the SpinupWP API (429). Try again shortly.", 429)
    }
    if (!res.ok) {
      const errBody = await res.text().catch(() => "")
      throw new ApiError(httpErrorMessage(res.status, errBody), res.status, errBody)
    }

    // Some write endpoints (e.g. PHP upgrade) return a bare body, others 204.
    if (res.status === 204) return undefined as T
    return (await res.json().catch(() => undefined)) as T
  }

  // Fetch a single page of a list resource.
  private listPage<T>(path: string, page: number, params?: Record<string, string | number | undefined>) {
    return this.request<ApiList<T>>(path, { page, limit: 100, ...params })
  }

  // Follow pagination until exhausted, aggregating all items.
  private async listAll<T>(path: string, params?: Record<string, string | number | undefined>, requireComplete = false): Promise<T[]> {
    const all: T[] = []
    let page = 1
    while (page <= MAX_PAGES) {
      const res = await this.listPage<T>(path, page, params)
      all.push(...res.data)
      if (requireComplete && (!res.pagination || typeof res.pagination.count !== "number")) {
        throw new ApiError("Missing pagination information.", 0)
      }
      if (!res.pagination?.next) {
        if (requireComplete && all.length !== res.pagination.count) {
          throw new ApiError("The result count changed during pagination.", 0)
        }
        return all
      }
      page += 1
    }
    if (requireComplete) throw new ApiError("Pagination limit reached.", 0)
    return all
  }

  // ---- Token validation -------------------------------------------------

  // Lightweight call used by onboarding to verify a token works.
  async validateToken(): Promise<{ ok: true } | { ok: false; reason: string }> {
    try {
      await this.request<ApiList<Server>>("/servers", { limit: 1 })
      return { ok: true }
    } catch (err) {
      if (err instanceof ApiError) return { ok: false, reason: err.message }
      return { ok: false, reason: (err as Error).message }
    }
  }

  // ---- Servers ----------------------------------------------------------

  listServers({ requireComplete = false } = {}): Promise<Server[]> {
    return this.listAll<Server>("/servers", undefined, requireComplete)
  }

  async getServer(id: number): Promise<Server> {
    const res = await this.request<ApiSingle<Server>>(`/servers/${id}`)
    return res.data
  }

  // The catalog of sizes + regions (with pricing) a provider offers. Provider is
  // a key the API recognizes: digitalocean | vultr | linode | hetzner. The
  // endpoint may or may not be data-wrapped, so normalize defensively.
  async providerMetadata(provider: string): Promise<ProviderMetadata> {
    const raw = await this.request<Record<string, unknown>>(`/providers/${provider}/metadata`)
    const data = raw && typeof raw === "object" && "data" in raw ? (raw.data as Record<string, unknown>) : raw
    return data as unknown as ProviderMetadata
  }

  // Provision a managed server. Async on SpinupWP's side: returns an event_id to
  // poll via getEvent() (provisioning averages ~10 min). Needs a Read/Write token.
  createServer(payload: CreateServerPayload): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>("/servers", "POST", payload)
  }

  // ---- Sites ------------------------------------------------------------

  listSites(serverId?: number, { requireComplete = false } = {}): Promise<Site[]> {
    return this.listAll<Site>("/sites", serverId ? { server_id: serverId } : undefined, requireComplete)
  }

  async getSite(id: number): Promise<Site> {
    const res = await this.request<ApiSingle<Site>>(`/sites/${id}`)
    return res.data
  }

  // Create a site. Async on SpinupWP's side: returns an event_id to poll via
  // getEvent(). Needs a Read/Write token. HTTPS is enabled separately — see
  // enableHttps().
  createSite(payload: CreateSitePayload): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>("/sites", "POST", payload)
  }

  // Additional domains on a site (the extra hostnames nginx answers for). The
  // clone wizard re-creates the source's set on the dest — a fresh site only
  // serves its primary domain otherwise.
  async listSiteDomains(siteId: number): Promise<AdditionalDomain[]> {
    return this.listAll<AdditionalDomain>(`/sites/${siteId}/domains`)
  }

  // Add an additional domain to a site. Async (nginx reconfig) → returns an
  // event_id to poll. Needs a Read/Write token.
  addSiteDomain(siteId: number, payload: AddDomainPayload): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/domains`, "POST", payload)
  }

  // Update a site's Git settings (at least one field). Changing only the deploy
  // script or push-to-deploy needs no server work, so SpinupWP answers with a null
  // event_id — the new values are in place when this resolves. Needs a Read/Write
  // token.
  updateSiteGit(siteId: number, payload: UpdateSiteGitPayload): Promise<{ event_id: number | null } | undefined> {
    return this.mutate<{ event_id: number | null } | undefined>(`/sites/${siteId}/git`, "PUT", payload)
  }

  // Page cache on an existing site (the API added enable/disable/settings in
  // 2026-09; before that only purge existed). Async → event_id. Lists in the
  // payload are newline-separated. Needs a Read/Write token.
  enablePageCache(siteId: number, payload: PageCachePayload = {}): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/page-cache`, "POST", payload)
  }
  updatePageCache(siteId: number, payload: PageCachePayload): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/page-cache`, "PUT", payload)
  }
  disablePageCache(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/page-cache`, "DELETE")
  }

  // Nginx toggles (PHP in uploads, xmlrpc.php, multisite subdirectory rewrites;
  // public_folder too, unused here). One event PER CHANGED SETTING comes back as
  // `event_ids` — empty when nothing changed. Needs a Read/Write token.
  updateNginx(siteId: number, payload: NginxSettings): Promise<{ event_ids: number[] }> {
    return this.mutate<{ event_ids: number[] }>(`/sites/${siteId}/nginx`, "PUT", payload)
  }

  // Path redirects (nginx-level, per site). Adding a from+to pair the site already
  // has is rejected. Async → event_id. Needs a Read/Write token.
  async listPathRedirects(siteId: number): Promise<PathRedirect[]> {
    return this.listAll<PathRedirect>(`/sites/${siteId}/path-redirects`)
  }
  addPathRedirect(siteId: number, payload: Omit<PathRedirect, "created_at">): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/path-redirects`, "POST", payload)
  }

  // Server-level WP cron (a system cron job replacing WordPress's page-load cron).
  // interval is minutes, one of WP_CRON_INTERVALS. The Site object doesn't report
  // it — read the site user's crontab instead (wpCronInterval in serverClone.ts).
  // Async → event_id. Needs a Read/Write token.
  enableWpCron(siteId: number, interval: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/cron`, "POST", { interval })
  }
  updateWpCron(siteId: number, interval: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/cron`, "PUT", { interval })
  }
  disableWpCron(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/cron`, "DELETE")
  }

  // Enable HTTPS on a site. `type: "webroot"` requests a Let's Encrypt cert (the
  // domain must already resolve to the server for LE to issue, so this runs after
  // the DNS A record has propagated). Async → returns an event_id to poll. Needs a
  // Read/Write token.
  enableHttps(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/https`, "POST", { type: "webroot" })
  }

  // Disable HTTPS on a site (removes the certificate). May return an event_id to
  // poll, or settle synchronously (204 → undefined) — the store handles both.
  // Needs a Read/Write token.
  disableHttps(siteId: number): Promise<{ event_id: number } | undefined> {
    return this.mutate<{ event_id: number } | undefined>(`/sites/${siteId}/https`, "DELETE")
  }

  // Purge a site's page cache / WordPress object cache. There's no enable/disable
  // for either on an existing site (only at site-creation time) — purge is the
  // only available write. Async → returns an event_id to poll. Needs a Read/Write
  // token.
  purgePageCache(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/page-cache/purge`, "POST")
  }
  purgeObjectCache(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/object-cache/purge`, "POST")
  }

  // ---- Events -----------------------------------------------------------

  // Events can be numerous; cap to the most recent few pages for the feed.
  async listEvents(maxPages = 3): Promise<Event[]> {
    const all: Event[] = []
    let page = 1
    while (page <= maxPages) {
      const res = await this.listPage<Event>("/events", page)
      all.push(...res.data)
      if (!res.pagination?.next) break
      page += 1
    }
    return all
  }

  // Fetch a single event by id — used to track an async write to completion.
  async getEvent(id: number): Promise<Event> {
    const res = await this.request<ApiSingle<Event>>(`/events/${id}`)
    return res.data
  }

  // ---- Writes -----------------------------------------------------------

  // Change a site's PHP version. Async on SpinupWP's side: returns an event_id
  // to poll via getEvent(). SpinupWP installs the version on the server first if
  // it isn't already present. Needs a Read/Write token (see mutate()).
  upgradeSitePhp(siteId: number, phpVersion: string): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/php`, "PUT", { php_version: phpVersion })
  }

  // Reboot a server. Async → returns an event_id to poll via getEvent().
  rebootServer(serverId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/servers/${serverId}/reboot`, "POST")
  }

  // Restart a single service on a server (nginx / php / mysql / redis). Async →
  // returns an event_id to poll via getEvent().
  restartService(serverId: number, service: ServerService): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/servers/${serverId}/services/${service}/restart`, "POST")
  }

  // Take a site offline without touching its files, database or certificate.
  // Verified on a test box: nginx drops the site's server block, so port 80
  // returns an empty reply and 443 fails the TLS handshake — no request reaches
  // PHP. The site's PHP-FPM pool and cron stay in place. Async → event_id.
  disableSite(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/disable`, "POST")
  }

  // Undo disableSite: the site serves traffic again exactly as before.
  enableSite(siteId: number): Promise<{ event_id: number }> {
    return this.mutate<{ event_id: number }>(`/sites/${siteId}/enable`, "POST")
  }
}
