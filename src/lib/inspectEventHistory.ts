import { ApiError, type SpinupWPClient } from "../api/client.ts"
import type { Event } from "../api/types.ts"

export type EventHistoryClient = Pick<SpinupWPClient, "eventPages" | "getEventPage">

export function isoTime(value: unknown): string | null {
  const ms = typeof value === "string" ? Date.parse(value) : NaN
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

interface TimestampGroup {
  first: number
  last: number
  repeated: boolean
}

// Shift the page boundary so the equal-timestamp group fits inside one
// response. A repeat in a split group can hide another row in that group.
async function readTimestampGroup(client: EventHistoryClient, created: number, group: TimestampGroup): Promise<Event[] | null> {
  const first = Math.max(0, group.first - 1)
  for (let limit = 99; limit > group.last - group.first; limit--) {
    const index = Math.floor(first / limit)
    if (index !== Math.floor((group.last + 1) / limit)) continue
    const { data, pagination } = await client.getEventPage(index + 1, limit)
    const times = data.map((event) => Date.parse(event.created_at))
    if (times.some((time, i) => !Number.isFinite(time) || (i > 0 && time > times[i - 1]!))) return null
    // New events can shift offsets. Check both sides of the group on the
    // returned page before trusting that it is whole.
    const hasNewer = index === 0 || times[0]! > created
    const hasOlder = pagination?.next === null || times.at(-1)! < created
    const matches = data.filter((_, i) => times[i] === created)
    if (!hasNewer || !hasOlder || matches.length === 0 ||
        new Set(matches.map((event) => event.id)).size !== matches.length) return null
    return matches
  }
  return null
}

export async function readEventHistory(client: EventHistoryClient, after: number, maxPages: number) {
  const events = new Map<number, Event>()
  const groups = new Map<number, TimestampGroup>()
  let readPage = false
  let covered = false
  let ordered = true
  let previous = Infinity
  let rows = 0
  try {
    for await (const { data, pagination } of client.eventPages(maxPages)) {
      if (!Array.isArray(data)) throw new Error("Invalid event page")
      readPage = true
      for (const event of data) {
        const index = rows++
        const created = Date.parse(event.created_at)
        if (!Number.isFinite(created) || created > previous) ordered = false
        previous = created
        if (!Number.isFinite(created) || created <= after) continue
        const group = groups.get(created) ?? { first: index, last: index, repeated: false }
        group.last = index
        group.repeated ||= events.has(event.id)
        groups.set(created, group)
        events.set(event.id, event)
      }
      // The live feed runs newest first. Confirm the order of the pages read
      // before using a timestamp to stop. Exhaustion also covers the window.
      if (pagination?.next === null || (ordered && previous <= after)) {
        covered = true
        break
      }
    }
  } catch (error) {
    if (!readPage || (error instanceof ApiError && error.status === 401)) throw error
  }

  // The oldest timestamp on a truncated feed can itself be split across the
  // final boundary. A later event remains useful once all newer rows are read.
  let uncertainThrough = !ordered ? Infinity : covered ? -Infinity : previous
  if (ordered) {
    let repairs = 0
    for (const [created, group] of groups) {
      if (!group.repeated) continue
      let recovered: Event[] | null = null
      try {
        if (repairs++ < maxPages - 1) recovered = await readTimestampGroup(client, created, group)
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) throw error
      }
      if (recovered) {
        for (const event of recovered) events.set(event.id, event)
      } else {
        uncertainThrough = Math.max(uncertainThrough, created)
      }
    }
  }

  return { events: [...events.values()], uncertainThrough }
}
