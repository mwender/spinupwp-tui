import { ApiError, SpinupWPClient } from "../api/client.ts"
import type { Event, Site } from "../api/types.ts"
import { loadConfig, type AppConfig } from "../config.ts"
import { resolveSiteByDomain } from "./cliSsh.ts"
import { backupSettings, recentBackups } from "./inspectBackup.ts"
import { isoTime, readEventHistory, type EventHistoryClient } from "./inspectEventHistory.ts"
import { resolveStack } from "./inspectStack.ts"

const DEPLOY_USAGE = "Usage: spinuptui inspect deploy <domain> [--after <time>] [--server <name>]"
const STACK_USAGE = "Usage: spinuptui inspect stack <domain> [--server <name>]"
const BACKUP_USAGE = "Usage: spinuptui inspect backup <domain> [--server <name>]"
export const USAGE = `${DEPLOY_USAGE}\n${STACK_USAGE}\n${BACKUP_USAGE}`
export const VALUE_FLAGS = new Set(["--after", "--server"])

const DEFAULT_WINDOW_MS = 24 * 60 * 60 * 1000
const MAX_EVENT_PAGES = 10
const DEPLOY_SCRIPT_GRACE_MS = 60_000

type InspectClient = Pick<SpinupWPClient, "listSites" | "getServer" | "getSite"> & EventHistoryClient
type ScriptState = "absent" | "no_unbounded_composer" | "unbounded_composer" | "unknown"
type EventState = "pending" | "succeeded" | "failed" | "missing" | "unknown"
type DeployKind = "git_deploy" | "deploy_script"

interface Deployment {
  id: number
  kind: DeployKind
  status: string
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  commit?: string
}

function parseAfter(value: string): number {
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value)
  if (!match) return NaN
  const date = new Date(match[1] + "T00:00:00Z")
  return Number.isFinite(+date) && date.toISOString().startsWith(match[1] + "T") ? Date.parse(value) : NaN
}

// Return a repository locator stripped of user info, query parameters and fragments.
function publicRepo(repo: string | null | undefined): string | null {
  if (!repo) return null
  const value = repo.trim()
  if (/[\s\\]/.test(value)) return null
  if (value.includes("://")) {
    const url = URL.parse(value)
    if (!url || !["https:", "http:", "ssh:", "git:"].includes(url.protocol) || !url.hostname || url.pathname.length < 2) return null
    return `${url.protocol}//${url.host}${url.pathname}`
  }
  const scp = /^(?:[^@/:?#]+@)?([\w.-]+):(\/?[^@\s:?#]+)(?:[?#].*)?$/.exec(value)
  return scp ? `ssh://${scp[1]}/${scp[2]!.replace(/^\/+/, "")}` : null
}

const SIMPLE_COMMANDS = new Set([":", "cd", "echo", "printf", "pwd", "set", "true"])
const COMPOSER_FLAGS = /^(?:--(?:no-interaction|no-ansi|ansi|no-plugins|no-scripts|profile|quiet|verbose)|-[nqv]+|-d.+|--working-dir=.+)$/

function composerCommand(words: string[]): ScriptState {
  while (/^[a-z_]\w*=/i.test(words[0] ?? "")) words.shift()
  if (words.length === 0 || SIMPLE_COMMANDS.has(words[0]!)) return "no_unbounded_composer"
  if (/^(?:[^\s]+\/)?php(?:\d+(?:\.\d+)?)?$/.test(words[0]!)) words.shift()
  if (!/^(?:[^\s]+\/)?composer(?:\.phar)?$/.test(words.shift() ?? "")) return "unknown"
  while (words[0]?.startsWith("-")) {
    const flag = words.shift()!
    if (flag === "-d" || flag === "--working-dir") {
      if (!words.shift()) return "unknown"
    } else if (!COMPOSER_FLAGS.test(flag)) return "unknown"
  }
  const action = words[0] ?? ""
  if (action === "u" || action === "up" ||
      (action.length >= 3 && ["update", "upgrade", "require", "remove"].some((cmd) => cmd.startsWith(action)))) {
    return "unbounded_composer"
  }
  return action === "install" || action === "i" ? "no_unbounded_composer" : "unknown"
}

function scriptState(git: Site["git"]): ScriptState {
  if (git === null || git?.enabled === false || git?.deploy_script === null) return "absent"
  if (typeof git?.deploy_script !== "string") return "unknown"
  if (!git.deploy_script.trim()) return "absent"

  // Read simple shell commands, honoring quotes, comments and line continuations.
  // A wrapper or an expansion that could execute another command leaves the
  // check inconclusive. Never execute a deploy script.
  const script = git.deploy_script.replace(/\\\r?\n/g, "")
  const tokens = script.match(/#[^\r\n]*|(?:[^\s'"\\;&|<>()`]+|'[^'\n]*'|"[^"\n]*")+|&&|\|\||[;\n]|[^\s]/g) ?? []
  let words: string[] = []
  let state: ScriptState = "no_unbounded_composer"
  for (const token of [...tokens, "\n"]) {
    if (token.startsWith("#")) continue
    if (["\n", ";", "&&", "||", "&", "|"].includes(token)) {
      const command = composerCommand(words)
      if (command === "unbounded_composer") return command
      if (command === "unknown") state = "unknown"
      words = []
    } else {
      if (/[<>()`\\]|^['"]$/.test(token)) state = "unknown"
      words.push(token.replace(/^(['"])(.*)\1$/, "$2"))
    }
  }
  return state
}

// The API supplies a site id but uses names for event kinds. These are the
// names used for Git fetches and separate deploy script runs.
const DEPLOY_EVENTS = [
  ["Fetching git changes for ", "git_deploy"],
  ["Running deploy script for ", "deploy_script"],
] as const

function deployment(event: Event, kind: DeployKind, created: number): Deployment {
  return {
    id: event.id,
    kind,
    status: event.status,
    createdAt: new Date(created).toISOString(),
    startedAt: isoTime(event.started_at),
    finishedAt: isoTime(event.finished_at),
    ...(typeof event.commit === "string" && /^[a-f0-9]{7,64}$/i.test(event.commit) ? { commit: event.commit } : {}),
  }
}

function deploymentState(status: string): EventState {
  if (["deployed", "completed", "success"].includes(status)) return "succeeded"
  if (["failed", "errored", "error"].includes(status)) return "failed"
  if (["queued", "pending", "updating", "deploying", "running"].includes(status)) return "pending"
  return "unknown"
}

async function recentDeployments(client: InspectClient, site: Site, after: number): Promise<{
  eventState: EventState
  historyComplete: boolean
  deployments: Deployment[]
}> {
  if (after >= Date.now()) return { eventState: "missing", historyComplete: true, deployments: [] }

  let { events, uncertainThrough } = await readEventHistory(client, after, MAX_EVENT_PAGES)

  const deployments: Deployment[] = []
  for (const event of events) {
    const match = DEPLOY_EVENTS.find(([prefix]) => event.name?.startsWith(prefix))
    if (!match) continue
    const created = Date.parse(event.created_at)
    if (event.site_id !== site.id) {
      // An older event with only a name cannot prove which site deployed.
      if (event.site_id == null && (event.server_id == null || event.server_id === site.server_id) &&
          event.name === match[0] + site.domain) uncertainThrough = Math.max(uncertainThrough, created)
      continue
    }
    if (!Number.isInteger(event.id) || typeof event.status !== "string") {
      uncertainThrough = Math.max(uncertainThrough, created)
      continue
    }
    deployments.push(deployment(event, match[1], created))
  }
  deployments.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
  const latest = deployments[0]
  const historyComplete = uncertainThrough === -Infinity
  if (!latest) return { eventState: historyComplete ? "missing" : "unknown", historyComplete, deployments }
  let eventState = Date.parse(latest.createdAt) > uncertainThrough ? deploymentState(latest.status) : "unknown"
  if (eventState === "succeeded" && latest.kind === "git_deploy" &&
      site.git?.enabled !== false && site.git?.deploy_script?.trim()) {
    const finished = Date.parse(latest.finishedAt ?? latest.createdAt)
    eventState = Date.now() - finished < DEPLOY_SCRIPT_GRACE_MS ? "pending" : "unknown"
  }
  return { eventState, historyComplete, deployments }
}

function apiFailure(domain: string, error: unknown, evidence: "deployment" | "backup" = "deployment") {
  if (error instanceof ApiError && error.status === 401) {
    return {
      ok: false as const, domain, reason: "token_rejected",
      message: "Saved API token was rejected (401) — it may be expired or revoked.",
      remedy: "Run `spinuptui login` to save a fresh token.",
    }
  }
  const status = error instanceof ApiError && error.status > 0 ? ` (HTTP ${error.status})` : ""
  return { ok: false as const, domain, reason: "api_error", message: `Could not read ${evidence} evidence from the SpinupWP API${status}.` }
}

export async function resolveDeploy(
  domain: string, client: InspectClient, cfg: AppConfig, opts: { after: number; server?: string },
) {
  try {
    const resolved = await resolveSiteByDomain(domain, client, cfg, { server: opts.server, requireIp: false })
    if (!resolved.ok) {
      return resolved.result.reason === "api_error" ? apiFailure(domain, null) : resolved.result
    }
    const site = await client.getSite(resolved.site.id)
    if (site?.id !== resolved.site.id || site.server_id !== resolved.site.server_id) return apiFailure(domain, null)
    const git = site.git?.enabled === false ? null : site.git
    return {
      ok: true as const,
      domain: site.domain,
      siteId: site.id,
      git: {
        repo: publicRepo(git?.repo),
        branch: git?.branch ?? null,
        pushEnabled: git?.push_enabled === true,
        scriptState: scriptState(git),
      },
      ...await recentDeployments(client, site, opts.after),
    }
  } catch (error) {
    return apiFailure(domain, error)
  }
}

export async function resolveBackup(domain: string, client: InspectClient, cfg: AppConfig, opts: { server?: string; now?: number } = {}) {
  try {
    const resolved = await resolveSiteByDomain(domain, client, cfg, { server: opts.server, requireIp: false })
    if (!resolved.ok) {
      return resolved.result.reason === "api_error" ? apiFailure(domain, null, "backup") : resolved.result
    }
    const site = await client.getSite(resolved.site.id)
    if (site?.id !== resolved.site.id || site.server_id !== resolved.site.server_id) return apiFailure(domain, null, "backup")
    return {
      ok: true as const,
      domain: site.domain,
      siteId: site.id,
      backups: backupSettings(site.backups),
      ...await recentBackups(client, site, opts.now),
    }
  } catch (error) {
    return apiFailure(domain, error, "backup")
  }
}

export async function runInspect(argv: string[]): Promise<number> {
  const [sub, ...args] = argv
  const positionals: string[] = []
  const flags = new Map<string, string>()
  const usage = (message = sub === "deploy" ? DEPLOY_USAGE : sub === "stack" ? STACK_USAGE : sub === "backup" ? BACKUP_USAGE : USAGE) => {
    console.log(JSON.stringify({ ok: false, reason: "usage", message }))
    return 1
  }

  if (sub !== "deploy" && sub !== "stack" && sub !== "backup") return usage()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (!arg.startsWith("-")) {
      positionals.push(arg)
      continue
    }
    if (!VALUE_FLAGS.has(arg) || (sub !== "deploy" && arg === "--after") || flags.has(arg)) return usage()
    const value = args[++i]
    if (!value?.trim() || value.startsWith("-")) return usage(`${arg} needs a value.`)
    flags.set(arg, value)
  }
  if (positionals.length !== 1 || !positionals[0]?.trim()) return usage()
  if (sub === "stack") {
    const cfg = loadConfig()
    const result = await resolveStack(positionals[0], new SpinupWPClient(cfg), cfg, { server: flags.get("--server") })
    console.log(JSON.stringify(result))
    return result.ok ? 0 : 1
  }
  if (sub === "backup") {
    const cfg = loadConfig()
    const result = await resolveBackup(positionals[0], new SpinupWPClient(cfg), cfg, { server: flags.get("--server") })
    console.log(JSON.stringify(result))
    return result.ok ? 0 : 1
  }
  const afterArg = flags.get("--after")
  const after = afterArg === undefined ? Date.now() - DEFAULT_WINDOW_MS : parseAfter(afterArg)
  if (!Number.isFinite(after)) return usage("--after needs an ISO timestamp with timezone, e.g. 2026-12-16T12:00:00Z.")

  const cfg = loadConfig()
  const result = await resolveDeploy(positionals[0], new SpinupWPClient(cfg), cfg, { after, server: flags.get("--server") })
  console.log(JSON.stringify(result))
  return result.ok ? 0 : 1
}
