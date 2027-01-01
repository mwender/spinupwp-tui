// Purges a site's page cache through SpinupWP, for rolling back a rule that
// changed what the cache holds. Returns what went wrong, or null.

import type { SpinupWPClientLike } from "../../api/client.ts"
import { pollEvent } from "../cloneDomains.ts"

export async function purgePageCache(client: SpinupWPClientLike, siteId: number, pollMs = 2_000): Promise<string | null> {
  try {
    const { event_id } = await client.purgePageCache(siteId)
    const r = await pollEvent(client, event_id, 120_000, pollMs)
    if (r.outcome === "done") return null
    return r.outcome === "failed" ? "the purge failed on SpinupWP" : "SpinupWP didn't confirm the purge"
  } catch (e) {
    return (e as Error).message
  }
}
