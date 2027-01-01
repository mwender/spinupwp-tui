import { describe, expect, test } from "bun:test"
import { planFix } from "./todoActions.ts"
import { fold, type TodoEvent } from "./todos.ts"

const created: TodoEvent = { v: 1, at: "2026-12-01T00:00:00Z", by: "sentinel", id: "T-1", event: "created", kind: "decision", scope: "site:example.com", title: "Find out why pages miss the cache" }
const now = new Date("2026-12-02T00:00:00Z")
const input = { fix: { template: "share-page-cache", params: {} }, title: "Share one cached page", text: "Jetpack sends Vary: accept", by: "claude@test", now }

describe("attaching a fix to a to-do", () => {
  test("makes it an nginx to-do Samurai can apply, still open", () => {
    const r = planFix(fold([created]).get("T-1")!, input)
    if (!r.ok) throw new Error(r.message)
    expect(fold([created, r.event]).get("T-1")).toMatchObject({ kind: "nginx", state: "open", title: "Share one cached page", fix: input.fix, comments: [{ by: "claude@test", text: "Jetpack sends Vary: accept" }] })
  })
  test("replaces a fix only when told to", () => {
    const f = { ...fold([created]).get("T-1")!, fix: { template: "deny-paths", params: { paths: ["= /x"] } } }
    expect(planFix(f, input)).toMatchObject({ ok: false, reason: "has_fix" })
    expect(planFix(f, { ...input, replace: true }).ok).toBe(true)
  })
  test("refuses an unknown template, a closed to-do, and one that isn't about a site", () => {
    const f = fold([created]).get("T-1")!
    expect(planFix(f, { ...input, fix: { template: "anything", params: {} } })).toMatchObject({ ok: false, reason: "invalid_fix" })
    expect(planFix({ ...f, state: "done" }, input)).toMatchObject({ ok: false, reason: "not_open" })
    expect(planFix({ ...f, scope: "server:web1.example.com" }, input)).toMatchObject({ ok: false, reason: "not_a_site" })
  })
})
