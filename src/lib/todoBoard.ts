// How the Reports tab sorts the to-do list for a person: places first (a site, a
// server), then the jobs in one place, grouped by what you'd do about them. No
// I/O and no colors, so the order and the wording can be tested.

import { effectiveState, isNote, isOpen, isUrgent, sortById, type Todo } from "./todos.ts"

// What a job asks of you. "fix" is an nginx change Samurai has a template for.
export type Bucket = "urgent" | "fix" | "decide" | "hand"
const BUCKETS: Bucket[] = ["urgent", "fix", "decide", "hand"]
export const BUCKET_LABEL: Record<Bucket, string> = {
  urgent: "URGENT",
  fix: "SAMURAI CAN FIX THESE",
  decide: "YOUR CALL",
  hand: "BY HAND",
}

export const samuraiCanFix = (f: Todo) => f.kind === "nginx" && !!f.fix && f.scope.startsWith("site:")

export function bucketOf(f: Todo): Bucket {
  if (isUrgent(f)) return "urgent"
  if (samuraiCanFix(f)) return "fix"
  return f.kind === "decision" ? "decide" : "hand"
}

// "example.com" for site:example.com; "Whole fleet" for fleet.
export const placeName = (scope: string) => (scope === "fleet" ? "Whole fleet" : scope.replace(/^(site|server):/, ""))

// A title as it reads inside its own place: no "URGENT:" (the heading says it)
// and no "on example.com" at the end (the screen says it).
export function shortTitle(f: Todo): string {
  let t = f.title.replace(/^urgent\s*[:\-–—]\s*/i, "")
  const name = f.scope === "fleet" ? "" : placeName(f.scope)
  if (name) {
    const tail = new RegExp(`\\s+(on|for|from|at)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i")
    const cut = t.replace(tail, "")
    if (cut.length >= 10) t = cut
  }
  return t ? t[0]!.toUpperCase() + t.slice(1) : f.title
}

export interface Place {
  scope: string
  name: string
  total: number
  urgent: number
  fixable: number // not counting the urgent ones
}

// Every place with something open for you, the worst first.
export function places(items: Iterable<Todo>, now: Date): Place[] {
  const by = new Map<string, Place>()
  for (const f of items) {
    if (!isOpen(f, now) || isNote(f)) continue
    const p = by.get(f.scope) ?? { scope: f.scope, name: placeName(f.scope), total: 0, urgent: 0, fixable: 0 }
    const b = bucketOf(f)
    p.total++
    if (b === "urgent") p.urgent++
    if (b === "fix") p.fixable++
    by.set(f.scope, p)
  }
  return [...by.values()].sort((a, b) => b.urgent - a.urgent || b.fixable - a.fixable || b.total - a.total || a.name.localeCompare(b.name))
}

// "1 urgent · 4 Samurai can fix", or "" when neither applies.
export const placeNote = (p: Place) => [p.urgent ? `${p.urgent} urgent` : "", p.fixable ? `${p.fixable} Samurai can fix` : ""].filter(Boolean).join(" · ")

export interface Group {
  label: string
  bucket?: Bucket
  jobs: Todo[]
}

// One place's open jobs, grouped by what you'd do. Empty groups are left out.
export function jobsIn(items: Iterable<Todo>, scope: string, now: Date): Group[] {
  const mine = [...items].filter((f) => f.scope === scope && isOpen(f, now) && !isNote(f)).sort(sortById)
  return BUCKETS.map((b) => ({ label: BUCKET_LABEL[b], bucket: b, jobs: mine.filter((f) => bucketOf(f) === b) })).filter((g) => g.jobs.length)
}

export type Drawer = "notes" | "snoozed" | "closed"

// What's kept out of the way: Sentinel's own notes, and what's snoozed or closed.
// Grouped by place, except closed, which is newest first.
export function drawer(items: Iterable<Todo>, which: Drawer, now: Date, scope?: string): Group[] {
  const list = [...items].filter((f) => {
    if (scope && f.scope !== scope) return false
    const s = effectiveState(f, now)
    if (which === "notes") return s === "open" && isNote(f)
    if (which === "snoozed") return s === "snoozed"
    return (s === "done" || s === "wontfix") && f.kind !== "note"
  })
  if (which === "closed") return list.length ? [{ label: "NEWEST FIRST", jobs: list.sort((a, b) => b.changedAt.localeCompare(a.changedAt)) }] : []
  const by = new Map<string, Todo[]>()
  for (const f of list.sort(sortById)) by.set(f.scope, [...(by.get(f.scope) ?? []), f])
  return [...by.entries()].sort(([a], [b]) => Number(b === "fleet") - Number(a === "fleet") || placeName(a).localeCompare(placeName(b))).map(([s, jobs]) => ({ label: placeName(s), jobs }))
}

// What the fix does, in words, then the exact paths or agent it's about.
export function fixInWords(f: Todo): { text: string; items: string[] } | null {
  if (!f.fix) return null
  const p = f.fix.params
  const paths = Array.isArray(p.paths) ? p.paths.map(String) : []
  const these = paths.length === 1 ? "this address" : "these addresses"
  switch (f.fix.template) {
    case "deny-paths":
      return { text: `Requests to ${these} are refused (${typeof p.status === "number" ? p.status : 403}) before WordPress runs:`, items: paths }
    case "gone-paths":
      return { text: `Requests to ${these} are answered "gone" (410), which tells search engines to forget them:`, items: paths }
    case "block-user-agent":
      return { text: "Visitors whose browser name (user agent) contains this are refused:", items: [String(p.pattern ?? "")] }
    case "cloudflare-real-ip":
      return { text: "The logs show each visitor's real address instead of Cloudflare's. Nothing is blocked.", items: [] }
    case "share-page-cache":
      return { text: "Everyone gets the same saved copy of a page, so fewer visitors wait for WordPress to build it. Nothing is blocked.", items: [] }
    default:
      return { text: `Applies the ${f.fix.template} rule.`, items: [] }
  }
}
