// The operator's changes to a to-do: done, won't fix, snooze, comment, reopen.
// Shared by `spinuptui todos` and the Reports tab, so both write the same events
// and refuse the same things. Every change is one appended event, signed with
// this machine's name, then committed with Sentinel's folder when that's in git.

import { existsSync } from "node:fs"
import { join, relative } from "node:path"
import { moduleWorkDir } from "../modules/contract.ts"
import { effectiveState, validateFix, withLedger, type Todo, type TodoEvent } from "./todos.ts"
import { commitAndPush, stationName } from "./schedulerGit.ts"
import { gitRootOf } from "./schedulerJobs.ts"

export type TodoAction = "done" | "wontfix" | "snooze" | "comment" | "reopen"
export const TODO_ACTIONS: readonly TodoAction[] = ["done", "wontfix", "snooze", "comment", "reopen"]

// Who signed a change. The operator's words are what Sentinel defers to; a
// Claude session's are another agent's findings, read like an earlier report.
export type Signer = "operator" | "claude"
export const signedBy = (who: Signer) => `${who}@${stationName()}`
export const operator = () => signedBy("operator")

// What a Claude session may change. Won't fix and snooze are decisions Sentinel
// defers to, so only the operator makes them.
export const CLAUDE_ACTIONS: readonly TodoAction[] = ["comment", "done", "reopen"]

export interface ChangeInput {
  action: TodoAction
  text: string
  until?: string // snooze only: YYYY-MM-DD
  by: string
  now: Date
}

export type Planned = { ok: true; event: TodoEvent } | { ok: false; reason: string; message: string }

export const validDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

// What a change appends to one item, or why it's refused. No I/O, so Dev Mode can
// apply it to its in-memory list and the tests can call it directly.
export function planChange(f: Todo, input: ChangeInput): Planned {
  const { action, now } = input
  const text = input.text.trim()
  if (input.by.startsWith("claude@") && !CLAUDE_ACTIONS.includes(action)) return { ok: false, reason: "not_allowed", message: `Only the operator can mark a to-do ${action === "wontfix" ? "won't fix" : "snoozed"}.` }
  const base = { v: 1 as const, at: now.toISOString(), by: input.by, id: f.id }
  const state = effectiveState(f, now)
  switch (action) {
    case "comment":
      if (!text) return { ok: false, reason: "usage", message: "Nothing to say." }
      return { ok: true, event: { ...base, event: "comment", text } }
    case "wontfix":
      if (!text) return { ok: false, reason: "usage", message: "A reason is required: Sentinel reads it before it recommends this again." }
      if (state === "wontfix") return { ok: false, reason: "already_wontfix", message: `${f.id} is already won't fix.` }
      return { ok: true, event: { ...base, event: "wontfix", text } }
    case "snooze": {
      const until = input.until ?? ""
      if (!validDay(until)) return { ok: false, reason: "usage", message: "A date is required, as YYYY-MM-DD." }
      if (Date.parse(`${until}T23:59:59Z`) < now.getTime()) return { ok: false, reason: "usage", message: `${until} has already passed.` }
      return { ok: true, event: { ...base, event: "snoozed", until, ...(text ? { text } : {}) } }
    }
    case "reopen":
      if (state === "open") return { ok: false, reason: "already_open", message: `${f.id} is already open.` }
      return { ok: true, event: { ...base, event: "reopened", ...(text ? { text } : {}) } }
    case "done":
      if (state === "done") return { ok: false, reason: "already_done", message: `${f.id} is already done.` }
      return { ok: true, event: { ...base, event: "done", ...(text ? { text } : {}) } }
  }
}

export type Changed = { ok: true; event: TodoEvent } | { ok: false; reason: string; message: string }

// Plans and appends under the ledger's lock, so the item is read fresh: another
// machine's change merged in a moment ago is what it's judged against.
export function changeTodo(rawId: string, input: ChangeInput, path?: string): Changed {
  const id = rawId.toUpperCase()
  return withLedger<Changed>(({ items }) => {
    const f = items.get(id)
    if (!f) return { events: [], result: { ok: false, reason: "unknown_todo", message: `No to-do "${rawId}".` } }
    const p = planChange(f, input)
    return p.ok ? { events: [p.event], result: p } : { events: [], result: p }
  }, path)
}

export interface FixInput {
  fix: unknown
  title?: string
  text: string
  by: string
  now: Date
  replace?: boolean // swap a fix the to-do already has
}

// Attaches one of Samurai's templates to an open to-do, once someone has worked
// out that a rule is the answer. It applies nothing: the operator still reviews
// and applies it, as if Sentinel had recommended it.
export function planFix(f: Todo, input: FixInput): Planned {
  if (effectiveState(f, input.now) !== "open") return { ok: false, reason: "not_open", message: `${f.id} isn't open.` }
  if (!f.scope.startsWith("site:")) return { ok: false, reason: "not_a_site", message: `${f.id} is about ${f.scope}, not one site; Samurai applies fixes to one site at a time.` }
  if (f.fix && !input.replace) return { ok: false, reason: "has_fix", message: `${f.id} already has a Samurai fix (${f.fix.template}). Pass --replace to swap it.` }
  const v = validateFix(input.fix)
  if (!v.fix) return { ok: false, reason: "invalid_fix", message: `That isn't a fix Samurai can apply: ${v.why}.` }
  const title = input.title?.replace(/\s+/g, " ").trim().slice(0, 200)
  const text = input.text.trim()
  return { ok: true, event: { v: 1, at: input.now.toISOString(), by: input.by, id: f.id, event: "fix-set", fix: v.fix, ...(title ? { title } : {}), ...(text ? { text } : {}) } }
}

export function setFix(rawId: string, input: FixInput, path?: string): Changed {
  return withLedger<Changed>(({ items }) => {
    const f = items.get(rawId.toUpperCase())
    if (!f) return { events: [], result: { ok: false, reason: "unknown_todo", message: `No to-do "${rawId}".` } }
    const p = planFix(f, input)
    return { events: p.ok ? [p.event] : [], result: p }
  }, path)
}

// Commits the ledger with Sentinel's folder, when that folder is in git. Returns
// what went wrong, or null; a failed push is retried by the next commit.
export async function commitLedger(message: string): Promise<string | null> {
  const work = moduleWorkDir("sentinel")
  const root = gitRootOf(work)
  if (!root) return null
  const paths = ["todos.jsonl", ".gitattributes"].filter((f) => existsSync(join(work, f))).map((f) => relative(root, join(work, f)))
  if (!paths.length) return null
  return commitAndPush(root, paths, message).catch((e: Error) => e.message)
}

// "won't fix", not "wontfix", wherever a person reads it.
export const stateLabel = (state: string, until?: string) => (state === "wontfix" ? "won't fix" : state === "snoozed" && until ? `snoozed until ${until}` : state)
