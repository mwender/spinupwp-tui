import type { Event, Site } from "../api/types.ts"
import { isoTime, readEventHistory, type EventHistoryClient } from "./inspectEventHistory.ts"

const WINDOW_MS = 8 * 86_400_000
const MAX_EVENT_PAGES = 16
const BACKUP_EVENT = /^Performing (.+) backup$/i
const UNITS: Record<string, number> = {
  B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12,
  KIB: 1024, MIB: 1024 ** 2, GIB: 1024 ** 3, TIB: 1024 ** 4,
}

export function backupSettings(settings: Site["backups"]) {
  const retention = settings?.retention_period
  return {
    database: typeof settings?.database === "boolean" ? settings.database : null,
    files: typeof settings?.files === "boolean" ? settings.files : null,
    nextRunAt: isoTime(settings?.next_run_time),
    retentionDays: settings?.is_backups_retention_period_enabled !== false &&
      typeof retention === "number" && Number.isSafeInteger(retention) && retention > 0 ? retention : null,
  }
}

function sizeBytes(line: string | undefined): number | null {
  const match = /^Done:?\s+(\d+(?:\.\d+)?)\s*(B|[KMGT]i?B)$/i.exec(line ?? "")
  if (!match) return null
  const unit = UNITS[match[2]!.toUpperCase()]!
  const size = Number(match[1]) * unit
  const bytes = unit === 1 ? size : Math.round(size)
  return Number.isSafeInteger(bytes) ? bytes : null
}

function archive(lines: string[], marker: RegExp) {
  const index = lines.findIndex((line) => marker.test(line))
  return { present: index !== -1, sizeBytes: index === -1 ? null : sizeBytes(lines[index + 1]) }
}

function receipt(event: Event, finishedAt: string) {
  const output = typeof event.output === "string" ? event.output : ""
  const lines = output.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const database = archive(lines, /^Dumping database to \S+\.sql\.gz$/i)
  const files = archive(lines, /^Archiving files to \S+\.tar\.gz$/i)
  return { eventId: event.id, finishedAt, database, files }
}

function attemptState(status: string) {
  if (["deployed", "completed", "success"].includes(status)) return "completed"
  if (["failed", "errored", "error"].includes(status)) return "failed"
  if (["queued", "pending", "updating", "deploying", "running"].includes(status)) return "running"
  return "unknown"
}

export async function recentBackups(client: EventHistoryClient, site: Site, now?: number) {
  const after = (now ?? Date.now()) - WINDOW_MS
  let { events, uncertainThrough } = await readEventHistory(client, after, MAX_EVENT_PAGES)
  const observedAt = now ?? Date.now()
  let latest: { created: number; eventId: number; finishedAt: string | null; state: ReturnType<typeof attemptState> } | undefined
  let receiptsUncertain = false
  const candidates: ReturnType<typeof receipt>[] = []
  for (const event of events) {
    const match = BACKUP_EVENT.exec(event.name)
    if (!match) continue
    const created = Date.parse(event.created_at)
    if (event.site_id !== site.id || event.server_id !== site.server_id) {
      if ((event.site_id === site.id && event.server_id == null) ||
          (event.site_id == null && (event.server_id == null || event.server_id === site.server_id) &&
            match[1] === site.domain)) uncertainThrough = Math.max(uncertainThrough, created)
      continue
    }
    if (!Number.isSafeInteger(event.id) || event.id <= 0) {
      uncertainThrough = Math.max(uncertainThrough, created)
      continue
    }
    const state = attemptState(event.status)
    const finishedAt = isoTime(event.finished_at)
    const finished = finishedAt === null ? NaN : Date.parse(finishedAt)
    const validFinish = finished >= created && finished <= observedAt ? finishedAt : null
    if (!latest || created > latest.created || (created === latest.created && event.id > latest.eventId)) {
      latest = { created, eventId: event.id, finishedAt: validFinish, state }
    }
    if (state === "unknown") receiptsUncertain = true
    if (state !== "completed") continue
    if (!validFinish) {
      receiptsUncertain = true
      continue
    }
    const item = receipt(event, validFinish)
    if (item.database.present || item.files.present) candidates.push(item)
    else receiptsUncertain = true
  }

  candidates.sort((a, b) => b.finishedAt.localeCompare(a.finishedAt) || b.eventId - a.eventId)
  const database = candidates.find((item) => item.database.present)
  const files = candidates.find((item) => item.files.present)
  const receipts = candidates.filter((item) => item === database || item === files)
  const historyComplete = uncertainThrough === -Infinity
  return {
    receiptState: receipts.length ? "found" : historyComplete && !receiptsUncertain ? "missing" : "unknown",
    historyComplete,
    latestAttempt: latest && latest.created > uncertainThrough
      ? { state: latest.state, eventId: latest.eventId, finishedAt: latest.finishedAt }
      : { state: historyComplete ? "missing" : "unknown", eventId: null, finishedAt: null },
    receipts,
  } as const
}
