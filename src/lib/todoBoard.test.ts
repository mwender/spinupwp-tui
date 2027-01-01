import { describe, expect, test } from "bun:test"
import { drawer, fixInWords, jobsIn, placeNote, places, shortTitle } from "./todoBoard.ts"
import { fold, isNote, isUrgent, planEntries, type Todo, type TodoEvent } from "./todos.ts"

const now = new Date("2026-11-20T12:00:00Z")
const made = (n: number, kind: string, scope: string, title = `item ${n}`, over = {}) =>
  ({ v: 1, at: `2026-11-10T00:00:${String(n).padStart(2, "0")}Z`, by: "sentinel", id: `T-${n}`, event: "created", kind, scope, title, ...over }) as TodoEvent
const deny = { fix: { template: "deny-paths", params: { paths: ["= /xmlrpc.php"], status: 403 } } }
const list = (...e: TodoEvent[]) => [...fold(e).values()]
const ids = (l: Todo[]) => l.map((f) => f.id)

const items = list(
  made(1, "plugin", "site:busy.example.com"),
  made(2, "plugin", "site:busy.example.com"),
  made(3, "nginx", "site:busy.example.com"),
  made(4, "nginx", "site:a.example.com", "Block /xmlrpc.php on a.example.com", deny),
  made(5, "decision", "site:a.example.com"),
  made(6, "server", "site:a.example.com", "URGENT: delete the dump from a.example.com"),
  made(7, "watch", "site:a.example.com"),
  made(8, "sentinel", "fleet"),
  made(9, "server", "server:web1.example.com"),
  made(10, "plugin", "site:b.example.com"),
  { v: 1, at: "2026-11-11T00:00:00Z", by: "operator@x", id: "T-10", event: "done" },
  made(11, "plugin", "site:b.example.com"),
  { v: 1, at: "2026-11-11T00:00:00Z", by: "operator@x", id: "T-11", event: "snoozed", until: "2026-12-01" },
)

describe("places", () => {
  test("urgent first, then what Samurai can fix, then the longest; notes and closed items don't count", () => {
    const p = places(items, now)
    expect(p.map((x) => [x.name, x.total])).toEqual([["a.example.com", 3], ["busy.example.com", 3], ["web1.example.com", 1]])
    expect(placeNote(p[0]!)).toBe("1 urgent · 1 Samurai can fix")
    expect(placeNote(p[1]!)).toBe("")
  })
})

describe("jobsIn and drawer", () => {
  test("groups one place's jobs by what you'd do, leaving empty groups out", () => {
    expect(jobsIn(items, "site:a.example.com", now).map((g) => [g.bucket, ids(g.jobs)])).toEqual([["urgent", ["T-6"]], ["fix", ["T-4"]], ["decide", ["T-5"]]])
    expect(jobsIn(items, "site:b.example.com", now)).toEqual([])
  })
  test("every open item is in exactly one place or in the notes", () => {
    const seen = [...places(items, now).flatMap((p) => jobsIn(items, p.scope, now)), ...drawer(items, "notes", now)].flatMap((g) => ids(g.jobs))
    expect(seen.sort()).toEqual(["T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7", "T-8", "T-9"])
  })
  test("notes, snoozed and closed", () => {
    expect(drawer(items, "notes", now).map((g) => [g.label, ids(g.jobs)])).toEqual([["Whole fleet", ["T-8"]], ["a.example.com", ["T-7"]]])
    expect(drawer(items, "notes", now, "site:a.example.com").flatMap((g) => ids(g.jobs))).toEqual(["T-7"])
    expect(drawer(items, "snoozed", now).flatMap((g) => ids(g.jobs))).toEqual(["T-11"])
    expect(drawer(items, "closed", now).flatMap((g) => ids(g.jobs))).toEqual(["T-10"])
  })
})

describe("wording", () => {
  const t = (title: string, scope = "site:a.example.com") => shortTitle(list(made(1, "nginx", scope, title))[0]!)
  test("drops what the screen already says", () => {
    expect(t("URGENT: delete the dump from a.example.com")).toBe("Delete the dump")
    expect(t("Block /xmlrpc.php on a.example.com")).toBe("Block /xmlrpc.php")
    expect(t("Block it on b.example.com")).toBe("Block it on b.example.com")
    expect(t("Fix on a.example.com")).toBe("Fix on a.example.com") // too short to cut
    expect(t("Cap Redis memory", "fleet")).toBe("Cap Redis memory")
  })
  test("says what a fix does", () => {
    expect(fixInWords(items.find((f) => f.id === "T-4")!)).toEqual({ text: "Requests to this address are refused (403) before WordPress runs:", items: ["= /xmlrpc.php"] })
    expect(fixInWords({ ...items.find((f) => f.id === "T-4")!, fix: { template: "share-page-cache", params: {} } })?.text).toContain("same saved copy")
    expect(fixInWords(items.find((f) => f.id === "T-1")!)).toBeNull()
  })
})

describe("urgent", () => {
  test("from the flag or an old title; an urgent watch item isn't a note", () => {
    const [a, b, c] = list(made(1, "watch", "fleet", "x", { urgent: true }), made(2, "server", "fleet", "URGENT: y"), made(3, "watch", "fleet", "Urgently named")) as [Todo, Todo, Todo]
    expect([a, b, c].map(isUrgent)).toEqual([true, true, false])
    expect([a, b, c].map(isNote)).toEqual([false, false, true])
  })
  test("the agent can raise an item already on record, and only with a real true", () => {
    const before = [made(1, "server", "site:a.example.com")]
    const plan = (urgent: unknown) => planEntries([{ ref: "T-1", event: "still-open", urgent }, { ref: "new-1", kind: "server", scope: "fleet", title: "New", urgent }], fold(before), "r.md", "2026-11-12T00:00:00Z").events
    expect([...fold([...before, ...plan(true)]).values()].map(isUrgent)).toEqual([true, true])
    expect([...fold([...before, ...plan("yes")]).values()].map(isUrgent)).toEqual([false, false])
  })
})
