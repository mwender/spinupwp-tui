// Reports tab: what Sentinel found, as work you can get through. One screen at a
// time, each opened with Enter and left with Esc: pick a place (a site or a
// server), pick a job there, and do it. Reports, history, Sentinel's own notes
// and closed jobs are one step further in. The grouping and wording are in
// lib/todoBoard.ts; every change is an event appended to the ledger and committed
// like the CLI's (docs/2026-11-11_samurai-spec.md).

import { useEffect, useMemo, useRef, useState } from "react"
import { useKeyboard, useTerminalDimensions } from "@opentui/react"
import { theme } from "../../lib/theme.ts"
import { truncate } from "../../lib/format.ts"
import { openUrl } from "../../lib/open.ts"
import { Panel } from "../components.tsx"
import { List } from "../List.tsx"
import { StatusBar, type KeyHint } from "../StatusBar.tsx"
import { setUpHere } from "../../lib/samurai/setup.ts"
import { devSetUp } from "./SamuraiSetup.tsx"
import { isDevMode } from "../../dev/devMode.ts"
import { useStore } from "../store.tsx"
import { toast } from "../toast.ts"
import { reportSource } from "../reportSource.ts"
import { wrapText, type ReportRow } from "../../lib/reports.ts"
import { effectiveState, isUrgent, type Ledger, type Todo } from "../../lib/todos.ts"
import { operator, stateLabel, type TodoAction } from "../../lib/todoActions.ts"
import { drawer, fixInWords, jobsIn, placeName, placeNote, places, samuraiCanFix, shortTitle, type Drawer, type Group } from "../../lib/todoBoard.ts"
import type { TodoSessionRecord } from "../../lib/todoSession.ts"

// Where you are. Each screen remembers the row it's on, by key, so going back
// lands where you left, even if the list changed meanwhile.
type Screen = { key?: string; index: number } & (
  | { at: "places" }
  | { at: "jobs"; scope: string }
  | { at: "drawer"; which: Drawer; scope?: string }
  | { at: "job"; id: string; more: boolean; openedAt: number }
  | { at: "reports"; site?: string; todo?: string }
  | { at: "read"; path: string; scroll: number }
  | { at: "history"; id: string; scroll: number }
)

const HOME: Screen = { at: "places", index: 0 }

interface Row {
  key: string
  text: string
  heading?: boolean // can't be selected
  color?: string
  mark?: string // one character before the text
  markColor?: string
  note?: string // middle column
  noteColor?: string
  end?: string // right-aligned
  open?: Screen
  act?: () => void
}

interface Prompt {
  action: TodoAction
  id: string
  title: string
  label: string
  required: boolean
  value: string
}

const INPUT_STYLE = { backgroundColor: theme.bgAlt, focusedBackgroundColor: theme.bgAlt, textColor: theme.text }

// Lines of prose stay this narrow on a wide terminal, so they can be read.
const PROSE = 92
// Enter on a list, pressed twice, shouldn't also run the job's first action.
const ENTER_GUARD_MS = 350

const plusDays = (now: Date, n: number) => new Date(now.getTime() + n * 86_400_000).toISOString().slice(0, 10)

// What each action asks for. Won't fix needs its reason because Sentinel reads it
// before it recommends the same thing again.
function promptFor(action: TodoAction, f: Todo, now: Date): Prompt {
  const base = { action, id: f.id, title: shortTitle(f) }
  switch (action) {
    case "done":
      return { ...base, label: "Done. A comment, if you like (what you did):", required: false, value: "" }
    case "wontfix":
      return { ...base, label: "Won't fix. Why? Sentinel reads this before it recommends it again:", required: true, value: "" }
    case "snooze":
      return { ...base, label: "Snooze until (YYYY-MM-DD), then a comment if you like:", required: true, value: `${plusDays(now, 7)} ` }
    case "comment":
      return { ...base, label: "Comment:", required: true, value: "" }
    case "reopen":
      return { ...base, label: "Reopen. A comment, if you like (why):", required: false, value: "" }
  }
}

// The to-do's last event is Samurai's fix going in, and it hasn't been undone.
const samuraiApplied = (f: Todo) => [...f.history].reverse().find((e) => e.event === "fix-applied" || e.event === "fix-rolled-back")?.event === "fix-applied"

// The site an nginx to-do with a fix is about, when Samurai would need setting
// up there first; null when f should just explain.
const siteNeedingSetup = (f: Todo): string | null => {
  if (f.kind !== "nginx" || !f.fix || !f.scope.startsWith("site:")) return null
  const domain = f.scope.slice(5)
  return (isDevMode() ? devSetUp.has(domain) : setUpHere(domain)) ? null : domain
}

const gap = (key: string): Row => ({ key: `gap:${key}`, text: "", heading: true })
const heading = (key: string, text: string, color: string = theme.purple): Row => ({ key: `h:${key}`, text, heading: true, color })
const DRAWER_NAME: Record<Drawer, string> = { notes: "Sentinel's notes", snoozed: "Snoozed", closed: "Done and won't fix" }

const countJobs = (groups: Group[]) => groups.reduce((n, g) => n + g.jobs.length, 0)

// The selected row: the one remembered by key, else the nearest to where it was.
function selectedIn(rows: Row[], s: Screen): number {
  const byKey = s.key ? rows.findIndex((r) => r.key === s.key) : -1
  if (byKey >= 0) return byKey
  const i = Math.min(s.index, rows.length - 1)
  for (let n = Math.max(0, i); n < rows.length; n++) if (!rows[n]!.heading) return n
  for (let n = i; n >= 0; n--) if (!rows[n]!.heading) return n
  return 0
}

export function Reports({ rows }: { rows: number }) {
  const { route, inputMode, overlayOpen, setInputMode, reportsSite, setReportsSite, sites: accountSites, setSamuraiSetupSite, samuraiFix, setSamuraiFix } = useStore()
  const { width } = useTerminalDimensions()
  const src = reportSource()
  const [stack, setStack] = useState<Screen[]>([HOME])
  // Keys can arrive faster than the screen redraws. Reading the stack from here,
  // not from the last render, is what keeps a held arrow key from losing presses.
  const stackRef = useRef(stack)
  const [find, setFind] = useState("") // the site filter on the first screen
  const [finding, setFinding] = useState(false)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [promptError, setPromptError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const [starting, setStarting] = useState<string | null>(null) // a to-do whose Claude session is starting
  const [sessions, setSessions] = useState<Record<string, TodoSessionRecord>>({})
  const [asks, setAsks] = useState(() => src.asksFirst()) // do Claude sessions prompt before each tool use?
  const [data, setData] = useState<{ ledger: Ledger; reports: ReportRow[] } | null>(null)

  const active = route === "reports"
  const now = new Date()
  const items = data ? [...data.ledger.items.values()] : []
  const allReports = data?.reports ?? []

  const go = (next: Screen[]) => {
    stackRef.current = next
    setStack(next)
  }
  const patch = (p: Partial<Record<"key" | "index" | "scroll" | "more", unknown>>) => go([...stackRef.current.slice(0, -1), { ...stackRef.current.at(-1)!, ...p } as Screen])
  const back = () => stackRef.current.length > 1 && (setFlash(null), go(stackRef.current.slice(0, -1)))

  const stamp = useRef("")
  const load = () => {
    const ledger = src.ledger()
    stamp.current = src.stamp()
    setData({ ledger, reports: src.reports(ledger.items, new Date()) })
    setSessions(src.sessions())
  }

  // Samurai changes the to-do's state; show it when its screen closes.
  const fixOpen = samuraiFix !== null
  useEffect(() => {
    if (!fixOpen && data) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixOpen])

  // Load on opening the tab, and pick up changes from elsewhere (the worker, the
  // CLI, another machine's merge) while it's open.
  useEffect(() => {
    if (!active) return
    load()
    const t = setInterval(() => {
      if (src.stamp() !== stamp.current) load()
    }, 5_000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // Arriving from a site's details: straight to its jobs, with the list behind it.
  useEffect(() => {
    if (!active || !reportsSite) return
    const scope = `site:${reportsSite}`
    setFind("")
    go([{ ...HOME, key: scope }, { at: "jobs", scope, index: 0 }])
    setReportsSite(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reportsSite])

  const say = (msg: string, ms = 5000) => {
    setFlash(msg)
    setTimeout(() => setFlash((m) => (m === msg ? null : m)), ms)
  }

  // ---- what a job's actions do ----

  const ask = (action: TodoAction, f: Todo) => {
    setPromptError(null)
    setPrompt(promptFor(action, f, new Date()))
  }

  const openFix = (f: Todo) => {
    const domain = siteNeedingSetup(f)
    if (!domain) return setSamuraiFix({ todo: f, mode: "apply" })
    const site = accountSites.find((s) => s.domain === domain)
    if (!site) return say(`${domain} isn't a site in this SpinupWP account, so Samurai can't be set up for it from here.`, 8000)
    setSamuraiSetupSite(site)
  }

  const askClaude = (f: Todo) => {
    if (starting) return say("A Claude session is already starting…")
    setStarting(f.id)
    void src.session(f).then((r) => {
      setStarting(null)
      setSessions(src.sessions())
      if (!r.ok) return say(`${r.message}${r.remedy ? ` ${r.remedy}` : ""}`, 15000)
      const verb = r.status === "running" ? "is already running" : r.status === "resumed" ? "picked up where it left off" : "started"
      toast.success(`${r.record.name} ${verb}`)
      say(`The session ${verb}. Open "${r.record.name}" in the Claude app.`, 20000)
    })
  }

  const toggleAsks = () => {
    const next = !asks
    void src.setAsksFirst(next).then((err) => {
      if (err) return say(`Couldn't save the setting: ${err}`, 10000)
      setAsks(next)
      say(next ? "The next Claude session will ask you before each step." : "The next Claude session will look around on its own, and still ask you before it changes anything.", 12000)
    })
  }

  const openFile = (path: string) => {
    const abs = src.file(path)
    if (!abs) return say("Dev Mode's reports aren't files on disk.")
    openUrl(abs)
    say("Opening the file…", 2000)
  }

  const reportsFor = (f: Todo) => allReports.filter((r) => f.reports.includes(r.path))

  // A job's actions: the main one first, the everyday ones, and the rest behind
  // "More". The letter in `end` runs the same thing directly.
  const actionsOf = (f: Todo, more: boolean): Row[] => {
    const state = effectiveState(f, now)
    const open = state === "open"
    const fixable = open && samuraiCanFix(f)
    const found = reportsFor(f)
    const claude: Row = {
      key: "a",
      end: "a",
      text: starting === f.id ? "Starting a Claude session… this can take a minute" : sessions[f.id] ? "Open its Claude session again" : "Work on it with Claude",
      act: () => askClaude(f),
    }
    const report: Row | null = found.length
      ? { key: "o", end: "", text: found.length === 1 ? "Read the report" : `Read its reports (${found.length})`, open: found.length === 1 ? { at: "read", path: found[0]!.path, scroll: 0, index: 0 } : { at: "reports", todo: f.id, index: 0 } }
      : null
    const change = (key: string, text: string, action: TodoAction): Row => ({ key, end: key, text, act: () => ask(action, f) })
    const main: Row[] = [
      ...(fixable ? [{ key: "f", end: "f", text: siteNeedingSetup(f) ? `Set up Samurai for ${placeName(f.scope)} (once per site), then fix it` : "Review the fix, then apply it", act: () => openFix(f) }] : []),
      ...(open && !fixable ? [claude] : []),
      ...(state === "done" || state === "wontfix" ? [change("r", "Reopen it", "reopen")] : []),
      ...(samuraiApplied(f) ? [{ key: "u", end: "u", text: "Roll back Samurai's fix", act: () => setSamuraiFix({ todo: f, mode: "rollback" }) }] : []),
      ...(report ? [report] : []),
      ...(open || state === "snoozed" ? [change("d", "Mark it done", "done")] : []),
    ]
    const rest: Row[] = [
      ...(state === "snoozed" ? [change("r", "Reopen it now", "reopen")] : []),
      ...(open || state === "snoozed" ? [change("s", open ? "Snooze it" : "Change the snooze date", "snooze"), change("w", "Won't fix, and tell Sentinel why", "wontfix")] : []),
      change("c", "Add a comment", "comment"),
      ...(open && !fixable ? [] : [claude]),
      { key: "h", end: "h", text: "History and full details", open: { at: "history", id: f.id, scroll: 0, index: 0 } },
      { key: "p", end: "p", text: `Claude asks: ${asks ? "before every step" : "only before changing something"}`, act: toggleAsks },
    ]
    return more ? [...main, ...rest] : [...main, { key: "more", end: "m", text: "More…", act: () => patch({ more: true, key: rest[0]!.key }) }]
  }

  // ---- what each screen lists ----

  const jobRow = (f: Todo): Row => ({
    key: f.id,
    text: shortTitle(f),
    end: f.id,
    mark: isUrgent(f) ? "!" : " ",
    markColor: theme.bad,
    open: { at: "job", id: f.id, more: false, openedAt: 0, index: 0 },
  })
  const grouped = (groups: Group[]): Row[] =>
    groups.flatMap((g, i) => [...(i ? [gap(g.label)] : []), heading(g.label, g.label, g.bucket === "urgent" ? theme.bad : g.bucket === "fix" ? theme.good : theme.purple), ...g.jobs.map(jobRow)])

  const rowsOf = (s: Screen): Row[] => {
    switch (s.at) {
      case "places": {
        const q = find.trim().toLowerCase()
        const all = places(items, now)
        const shown = all.filter((p) => !q || p.name.toLowerCase().includes(q))
        const row = (p: (typeof all)[number]): Row => ({
          key: p.scope,
          text: p.name,
          mark: p.urgent ? "!" : " ",
          markColor: theme.bad,
          note: placeNote(p),
          noteColor: p.urgent ? theme.bad : theme.good,
          end: String(p.total),
          open: { at: "jobs", scope: p.scope, index: 0 },
        })
        const section = (label: string, list: typeof all, color?: string): Row[] => (list.length ? [heading(label, label, color), ...list.map(row), gap(label)] : [])
        const calm = shown.filter((p) => !p.urgent)
        // Sites with nothing open can still be found by name, for their reports.
        const quiet = q ? [...new Set(allReports.map((r) => r.site))].filter((d) => d.includes(q) && !all.some((p) => p.name === d)).sort() : []
        const aside = (which: Drawer): Row[] => {
          const n = countJobs(drawer(items, which, now))
          return n ? [{ key: which, text: DRAWER_NAME[which], end: String(n), open: { at: "drawer", which, index: 0 } }] : []
        }
        return [
          ...section("START HERE", shown.filter((p) => p.urgent), theme.bad),
          ...section("SITES", calm.filter((p) => p.scope.startsWith("site:"))),
          ...section("SERVERS", calm.filter((p) => !p.scope.startsWith("site:"))),
          ...(quiet.length ? [heading("quiet", "NOTHING OPEN"), ...quiet.map((d): Row => ({ key: `site:${d}`, text: d, open: { at: "jobs", scope: `site:${d}`, index: 0 } }))] : []),
          ...(q ? [] : [heading("aside", "OUT OF THE WAY"), ...aside("notes"), ...aside("snoozed"), ...aside("closed"), { key: "reports", text: "Every report", end: String(allReports.length), open: { at: "reports", index: 0 } as Screen }]),
        ]
      }
      case "jobs": {
        const jobs = grouped(jobsIn(items, s.scope, now))
        const site = s.scope.startsWith("site:") ? s.scope.slice(5) : null
        const notes = countJobs(drawer(items, "notes", now, s.scope))
        const written = site ? allReports.filter((r) => r.site === site).length : 0
        const also: Row[] = [
          ...(notes ? [{ key: "notes", text: "Sentinel's notes", end: String(notes), open: { at: "drawer", which: "notes", scope: s.scope, index: 0 } as Screen }] : []),
          ...(site && written ? [{ key: "reports", text: "Reports", end: String(written), open: { at: "reports", site, index: 0 } as Screen }] : []),
        ]
        return [...(jobs.length ? jobs : [heading("clear", "✓ Nothing left to do here", theme.good)]), ...(also.length ? [gap("also"), heading("also", "BACKGROUND"), ...also] : [])]
      }
      case "drawer":
        return grouped(drawer(items, s.which, now, s.scope))
      case "job": {
        const f = data?.ledger.items.get(s.id)
        return f ? actionsOf(f, s.more) : []
      }
      case "reports":
        return allReports
          .filter((r) => (!s.site || r.site === s.site) && (!s.todo || data?.ledger.items.get(s.todo)?.reports.includes(r.path)))
          .map((r) => ({ key: r.path, text: r.short?.problem ?? r.summary, mark: `${r.date}${s.site ? "" : `  ${truncate(r.site, 26).padEnd(26)}`} `, markColor: theme.textDim, open: { at: "read", path: r.path, scroll: 0, index: 0 } }))
      default:
        return []
    }
  }

  const screen = stack.at(-1)!
  const list = rowsOf(screen)
  const sel = selectedIn(list, screen)

  const paneWidth = Math.max(20, width - 8)
  const prose = Math.min(PROSE, paneWidth)
  const viewRows = Math.max(3, rows - 6)

  // ---- the two screens that are read, not chosen from ----

  const docKey = screen.at === "read" ? screen.path : screen.at === "history" ? screen.id : ""
  const docLines = useMemo((): Line[] => {
    if (screen.at === "read") return markdownLines(src.read(screen.path) ?? "This report's file is gone.", prose)
    const f = screen.at === "history" ? data?.ledger.items.get(screen.id) : undefined
    return f ? historyLines(f, now, prose) : []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.at, docKey, prose, data])
  const maxScroll = Math.max(0, docLines.length - viewRows)

  const move = (delta: number) => {
    const s = stackRef.current.at(-1)!
    const r = rowsOf(s)
    let n = selectedIn(r, s)
    const step = Math.sign(delta)
    for (let left = Math.abs(delta); left > 0; left--) {
      let next = n + step
      while (r[next]?.heading) next += step
      if (!r[next]) break
      n = next
    }
    if (r[n]) patch({ key: r[n]!.key, index: n })
  }

  const enter = (row: Row | undefined) => {
    if (!row || row.heading) return
    if (row.act) return row.act()
    if (!row.open) return
    setFlash(null)
    patch({ key: row.key, index: rowsOf(stackRef.current.at(-1)!).indexOf(row) })
    const next = row.open.at === "job" ? { ...row.open, openedAt: Date.now() } : row.open
    go([...stackRef.current, next])
  }

  const startFinding = () => {
    setFlash(null)
    go([{ ...HOME }])
    setFinding(true)
  }

  const submit = () => {
    if (!prompt) return
    let text = prompt.value.trim()
    let until: string | undefined
    if (prompt.action === "snooze") {
      const m = /^(\S+)\s*(.*)$/.exec(text)
      until = m?.[1] ?? ""
      text = m?.[2] ?? ""
    }
    if (prompt.required && prompt.action !== "snooze" && !text) return setPromptError(prompt.action === "wontfix" ? "A reason is required: Sentinel reads it." : "Nothing to say yet.")
    const r = src.change(prompt.id, { action: prompt.action, text, until, by: operator(), now: new Date() })
    if (!r.ok) return setPromptError(r.message)
    const id = r.event.id
    const action = prompt.action
    setPrompt(null)
    setPromptError(null)
    load()
    const after = src.ledger().items.get(id)
    toast.success(action === "comment" ? `Comment added to ${id}` : `${id} is now ${after ? stateLabel(effectiveState(after, new Date()), after.until) : action}`)
    // It has left this list, so go back to the list and the next job.
    if (action !== "comment") back()
    void src.commit(`todos: ${id} ${action}`).then((err) => err && toast.error(`Saved, but not synced: ${err}`))
  }

  // While either input has the focus, only ↑ ↓ ⏎ and Esc get to the handler below.
  const typing = prompt !== null || finding
  useEffect(() => {
    if (!typing || !active) return
    setInputMode(true)
    return () => setInputMode(false)
  }, [typing, active, setInputMode])

  useKeyboard((key) => {
    if (!active || overlayOpen) return
    if (prompt) {
      if (key.name === "escape") {
        setPrompt(null)
        setPromptError(null)
      }
      return
    }
    if (finding) {
      if (key.name === "up") return move(-1)
      if (key.name === "down") return move(1)
      if (key.name === "escape") {
        setFind("")
        setFinding(false)
        return go([HOME])
      }
      return // Enter is the input's onSubmit
    }
    if (inputMode) return
    const name = key.shift && key.name?.length === 1 ? key.name.toUpperCase() : key.name
    const s = stackRef.current.at(-1)!

    switch (name) {
      case "escape":
      case "left":
      case "backspace":
        if (stackRef.current.length > 1) return back()
        if (find) setFind("")
        return
      case "/":
        return startFinding()
    }

    if (s.at === "read" || s.at === "history") {
      const to = (n: number) => patch({ scroll: Math.max(0, Math.min(maxScroll, n)) })
      switch (name) {
        case "up":
        case "k":
          return to(s.scroll - 1)
        case "down":
        case "j":
          return to(s.scroll + 1)
        case "pageup":
        case "b":
          return to(s.scroll - viewRows + 1)
        case "pagedown":
        case "space":
          return to(s.scroll + viewRows - 1)
        case "g":
          return to(0)
        case "G":
          return to(maxScroll)
        case "o":
          return s.at === "read" ? openFile(s.path) : undefined
      }
      return
    }

    switch (name) {
      case "up":
      case "k":
        return move(-1)
      case "down":
      case "j":
        return move(1)
      case "pageup":
        return move(-viewRows + 1)
      case "pagedown":
        return move(viewRows - 1)
      case "g":
        return move(-1e6)
      case "G":
        return move(1e6)
      case "return":
      case "right": {
        if (s.at === "job" && Date.now() - s.openedAt < ENTER_GUARD_MS) return
        const r = rowsOf(s)
        return enter(r[selectedIn(r, s)])
      }
    }

    if (s.at === "job") {
      const f = data?.ledger.items.get(s.id)
      if (f) return enter(actionsOf(f, name !== "m").find((r) => r.end && r.end === name))
    }
    if (name === "r") {
      load()
      say("Reloaded.", 1500)
    }
  })

  if (!data) return <box style={{ flexGrow: 1 }} />

  // ---- drawing ----

  const job = screen.at === "job" ? data.ledger.items.get(screen.id) : undefined
  const trail = stack.map(crumb).join(" › ")
  const reading = screen.at === "read" || screen.at === "history"
  const open = screen.at === "places" ? places(items, now).reduce((n, p) => n + p.total, 0) : 0
  const noteWidth = 30
  const nameWidth = Math.min(44, Math.max(24, paneWidth - noteWidth - 8))

  const hints: KeyHint[] = prompt
    ? [
        { key: "⏎", label: "save" },
        { key: "esc", label: "cancel" },
      ]
    : finding
      ? [
          { key: "⏎", label: "open" },
          { key: "↑↓", label: "choose" },
          { key: "esc", label: "clear" },
        ]
      : reading
        ? [
            { key: "↑↓/space", label: "scroll" },
            ...(screen.at === "read" ? [{ key: "o", label: "open the file" }] : []),
            { key: "esc", label: "back" },
          ]
        : [
            { key: "↑↓", label: "choose" },
            { key: "⏎", label: screen.at === "job" ? "do it" : "open" },
            ...(stack.length > 1 ? [{ key: "esc", label: "back" }] : [{ key: "/", label: "find a site" }]),
          ]

  const about = job ? jobLines(job, now, prose, Math.max(4, viewRows - list.length - 2), siteNeedingSetup(job) !== null) : []
  const listRows = screen.at === "job" ? list.length : viewRows - (screen.at === "places" && (finding || find) ? 2 : 0) - (flash ? 2 : 0)

  return (
    <box style={{ flexGrow: 1, flexDirection: "column" }}>
      <box style={{ flexGrow: 1, flexDirection: "row", padding: 1 }}>
        <Panel title={` ${truncate(trail, paneWidth - 2)} `} active flexGrow={1} bottomTitle={reading && maxScroll ? ` ${Math.min(100, Math.round(((screen.scroll + viewRows) / docLines.length) * 100))}% ` : open ? ` ${open} open ` : undefined}>
          {flash && (
            <box style={{ flexDirection: "column", flexShrink: 0 }}>
              <text content={truncate(flash, paneWidth)} fg={theme.accent} wrapMode="none" />
              <box style={{ height: 1 }} />
            </box>
          )}
          {screen.at === "places" && (finding || find) && (
            <box style={{ flexDirection: "column", flexShrink: 0 }}>
              <box style={{ flexDirection: "row", height: 1 }}>
                <text content="Find a site: " fg={theme.accent} style={{ flexShrink: 0 }} />
                {finding ? (
                  <input
                    focused
                    value={find}
                    onInput={(v) => (setFind(v), go([{ ...HOME }]))}
                    onSubmit={() => {
                      setFinding(false)
                      const r = rowsOf(stackRef.current.at(-1)!)
                      const row = r[selectedIn(r, stackRef.current.at(-1)!)]
                      if (find.trim()) enter(row)
                    }}
                    style={{ ...INPUT_STYLE, flexGrow: 1 }}
                  />
                ) : (
                  <text content={`${find}   (esc clears it)`} fg={theme.text} wrapMode="none" />
                )}
              </box>
              <box style={{ height: 1 }} />
            </box>
          )}
          {reading ? (
            <Lines lines={docLines.slice(screen.scroll, screen.scroll + viewRows - (flash ? 2 : 0))} />
          ) : (
            <>
              {job && <Lines lines={about} />}
              <List
                items={list}
                selectedIndex={sel}
                viewportRows={listRows}
                keyFor={(r) => r.key}
                skip={(r) => !!r.heading}
                emptyText={screen.at === "places" ? (find ? `No site matches "${find}".` : "Nothing here yet. Sentinel adds work as its reports recommend it.") : "Nothing here."}
                renderRow={(r, on) =>
                  r.heading ? (
                    <text content={r.text || " "} fg={r.color ?? theme.purple} attributes={1} wrapMode="none" />
                  ) : screen.at === "job" ? (
                    <>
                      <text content={on ? " ❯ " : "   "} fg={theme.text} wrapMode="none" style={{ flexShrink: 0 }} />
                      <text content={r.text.padEnd(58)} fg={on ? theme.text : theme.textDim} wrapMode="none" style={{ flexShrink: 1 }} />
                      <text content={` ${r.end ?? ""}`} fg={theme.textFaint} wrapMode="none" style={{ flexShrink: 0 }} />
                    </>
                  ) : screen.at === "places" ? (
                    <>
                      <text content={` ${r.mark ?? " "} `} fg={r.markColor} attributes={1} wrapMode="none" style={{ flexShrink: 0 }} />
                      <text content={truncate(r.text, nameWidth - 1).padEnd(nameWidth)} fg={theme.text} wrapMode="none" style={{ flexShrink: 0 }} />
                      <text content={(r.end ?? "").padStart(4)} fg={theme.textDim} wrapMode="none" style={{ flexShrink: 0 }} />
                      <text content={`   ${r.note ?? ""}`} fg={on ? theme.text : r.noteColor} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                    </>
                  ) : (
                    <>
                      <text content={` ${r.mark ?? " "} `} fg={on ? theme.text : r.markColor} wrapMode="none" style={{ flexShrink: 0 }} />
                      <text content={r.text} fg={theme.text} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                      <text content={` ${r.end ?? ""} `} fg={theme.textFaint} wrapMode="none" style={{ flexShrink: 0 }} />
                    </>
                  )
                }
              />
            </>
          )}
        </Panel>
      </box>
      {prompt && <PromptBox prompt={prompt} error={promptError} width={Math.min(84, width - 6)} onInput={(v) => (setPrompt({ ...prompt, value: v }), setPromptError(null))} onSubmit={submit} />}
      <StatusBar hints={hints} showGlobal={!typing} omitGlobal={["r"]} />
    </box>
  )
}

function crumb(s: Screen): string {
  switch (s.at) {
    case "places":
      return "Reports"
    case "jobs":
      return placeName(s.scope)
    case "drawer":
      return DRAWER_NAME[s.which]
    case "job":
      return s.id
    case "reports":
      return s.site || s.todo ? "Reports" : "Every report"
    case "read":
      return s.path.split("/").at(-1)!.replace(/\.md$/, "")
    case "history":
      return "History"
  }
}

function PromptBox({ prompt, error, width, onInput, onSubmit }: { prompt: Prompt; error: string | null; width: number; onInput: (v: string) => void; onSubmit: () => void }) {
  return (
    <box style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", justifyContent: "center", alignItems: "center", zIndex: 200 }}>
      <Panel title={` ${prompt.action === "wontfix" ? "Won't fix" : prompt.action[0]!.toUpperCase() + prompt.action.slice(1)} `} active style={{ backgroundColor: theme.bg, width }}>
        <box style={{ flexDirection: "column", paddingTop: 1, paddingBottom: 1 }}>
          <text content={truncate(prompt.title, width - 6)} fg={theme.text} wrapMode="none" />
          <box style={{ height: 1 }} />
          <text content={prompt.label} fg={theme.accent} />
          <input focused value={prompt.value} onInput={onInput} onSubmit={onSubmit} style={INPUT_STYLE} />
          <box style={{ height: 1 }} />
          {error ? <text content={`✕ ${error}`} fg={theme.bad} /> : <text content="Saved to the to-do list and synced with your SpinupTUI folder." fg={theme.textFaint} wrapMode="none" />}
        </box>
      </Panel>
    </box>
  )
}

// ---- text ------------------------------------------------------------------------------

interface Line {
  text: string
  color?: string
  bold?: boolean
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <box style={{ flexDirection: "column", flexShrink: 0 }}>
      {lines.map((l, i) => (
        <text key={i} content={l.text || " "} fg={l.color ?? theme.text} attributes={l.bold ? 1 : 0} wrapMode="none" />
      ))}
    </box>
  )
}

const para = (text: string, width: number, color?: string, indent = ""): Line[] => wrapText(text, width, indent).map((t) => ({ text: t, ...(color ? { color } : {}) }))
const blank: Line = { text: "" }
const label = (text: string): Line => ({ text, color: theme.purple, bold: true })

function markdownLines(text: string, width: number): Line[] {
  const out: Line[] = []
  let fenced = false
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    if (/^```/.test(raw)) {
      fenced = !fenced
      out.push({ text: raw, color: theme.textFaint })
      continue
    }
    if (fenced) {
      out.push({ text: raw, color: theme.textDim })
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(raw)
    if (h) {
      out.push(...para(h[2]!, width, h[1]!.length === 1 ? theme.brand : theme.accent).map((l) => ({ ...l, bold: true })))
      continue
    }
    const item = /^(\s*(?:[-*]|\d+\.)\s+)/.exec(raw)
    out.push(...para(raw, width, undefined, item ? " ".repeat(item[1]!.length) : ""))
  }
  return out
}

// A job, in the order you'd ask about it: what it is, what's wrong, what the fix
// does. Kept to `max` lines so the actions under it are always on screen; the
// history screen has all of it.
function jobLines(f: Todo, now: Date, width: number, max: number, needsSetup: boolean): Line[] {
  const state = effectiveState(f, now)
  const seen = f.reports.length
  const fix = fixInWords(f)
  const said = [...f.comments].reverse().find((c) => !c.by.startsWith("sentinel"))
  const status = [
    placeName(f.scope),
    state === "open" ? null : stateLabel(state, f.until),
    `first seen ${f.createdAt.slice(0, 10)}`,
    seen > 1 ? `in ${seen} reports` : null,
  ].filter(Boolean)
  const head: Line[] = [
    ...para(`${isUrgent(f) ? "URGENT: " : ""}${shortTitle(f)}`, width, isUrgent(f) && state === "open" ? theme.bad : theme.text).map((l) => ({ ...l, bold: true })),
    { text: status.join("  ·  "), color: theme.textDim },
  ]
  const fixLines: Line[] = fix
    ? [
        blank,
        label(state === "open" ? "WHAT THE FIX DOES" : "THE FIX"),
        ...para(fix.text, width),
        ...fix.items.flatMap((p) => para(`  ${p}`, width, theme.accent, "    ")),
        ...(state === "open" && samuraiCanFix(f) ? para(needsSetup ? "Nothing changes until you've seen the exact rule and said yes." : "You'll see the exact rule first. If the site stops answering as it should, it's undone.", width, theme.textDim) : []),
      ]
    : []
  const saidLines: Line[] = said ? [blank, label(said.by.startsWith("claude") ? "CLAUDE SAID" : "YOU SAID"), ...clip(para(said.text, width), 3)] : []
  // On a short terminal, what's wrong comes first: what was said goes, then the
  // fix, which its review screen shows in full before anything changes.
  const room = (...extra: Line[][]) => max - head.length - 2 - extra.reduce((n, l) => n + l.length, 0)
  const wanted = Math.min(4, f.detail ? para(f.detail, width).length : 0)
  const extras = [[fixLines, saidLines], [fixLines], []].find((e) => room(...e) >= wanted) ?? []
  const why: Line[] = f.detail ? [blank, label("WHAT'S WRONG"), ...clip(para(f.detail, width), Math.max(1, room(...extras)))] : []
  return [...clip([...head, ...why, ...extras.flat()], max), blank]
}

const clip = (lines: Line[], max: number): Line[] => (lines.length <= max ? lines : [...lines.slice(0, Math.max(0, max - 1)), { text: "… more under History", color: theme.textFaint }])

const historyLine = (e: Todo["history"][number]) => {
  const what = e.event === "snoozed" ? `snoozed until ${e.until}` : e.event === "wontfix" ? "won't fix" : e.event === "report" ? "seen again" : e.event
  const text = "text" in e && e.text ? `: ${e.text}` : ""
  return `${e.at.slice(0, 16).replace("T", " ")}  ${e.by}  ${what}${text}`
}

function historyLines(f: Todo, now: Date, width: number): Line[] {
  return [
    ...para(`${f.id}  ${f.title}`, width).map((l) => ({ ...l, bold: true })),
    { text: `${stateLabel(effectiveState(f, now), f.until)}  ·  ${f.kind}  ·  ${f.scope}`, color: theme.textDim },
    blank,
    ...(f.detail ? [...para(f.detail, width), blank] : []),
    ...(f.fix ? [label(`FIX: ${f.fix.template}`), ...para(JSON.stringify(f.fix.params), width, theme.textDim, "  "), blank] : []),
    label("HISTORY"),
    ...f.history.flatMap((e) => para(historyLine(e), width, e.by.startsWith("operator") ? theme.text : e.by.startsWith("claude") ? theme.purple : theme.textDim, "  ")),
  ]
}
