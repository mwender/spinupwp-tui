import { expect, test } from "bun:test"
import type { SpinupWPClientLike } from "../../api/client.ts"
import { purgePageCache } from "./pageCache.ts"

const client = (purge: () => Promise<{ event_id: number }>, status: string) => ({ purgePageCache: purge, getEvent: async () => ({ status }) }) as unknown as SpinupWPClientLike

test("says nothing when the purge finished, and what went wrong when it didn't", async () => {
  const queued = async () => ({ event_id: 1 })
  expect(await purgePageCache(client(queued, "deployed"), 1, 1)).toBeNull()
  expect(await purgePageCache(client(queued, "failed"), 1, 1)).toContain("failed")
  expect(await purgePageCache(client(async () => Promise.reject(new Error("read-only token")), "deployed"), 1, 1)).toBe("read-only token")
})
