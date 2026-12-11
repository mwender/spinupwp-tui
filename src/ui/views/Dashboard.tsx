// Fleet dashboard: at-a-glance health of every server and site in the account.

import { useMemo } from "react"
import { theme, diskColor } from "../../lib/theme.ts"
import { formatBytes, diskUsedPct, bar, truncate, timeAgo } from "../../lib/format.ts"
import { Panel } from "../components.tsx"
import { useStore } from "../store.tsx"
import type { Server } from "../../api/types.ts"

// A single headline metric card. Height 5 = 2 border rows + 3 content lines.
function Stat({ label, value, color = theme.text, sub, code }: { label: string; value: string; color?: string; sub?: string; code?: string }) {
  return (
    <box
      border
      borderColor={theme.border}
      style={{ flexDirection: "column", flexGrow: 1, paddingLeft: 1, paddingRight: 1, height: 5 }}
    >
      {theme.telemetry ? (
        <box style={{ flexDirection: "row", height: 1 }}>
          <text content={label.toUpperCase()} fg={theme.brand} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
          {code ? <text content={code} fg={theme.textFaint} style={{ flexShrink: 0 }} /> : null}
        </box>
      ) : (
        <text content={label} fg={theme.textDim} />
      )}
      <text content={value} fg={color} attributes={1} />
      <text content={sub ?? ""} fg={theme.textFaint} />
    </box>
  )
}

// ── Telemetry-look helpers (amber theme spike) ────────────────────────────────

// Segmented level bar: one cell per 10%, lit cells in the level's color.
function levelBar(fraction: number, cells = 10): string {
  const lit = Math.round(Math.min(1, Math.max(0, fraction)) * cells)
  return "▰".repeat(lit) + "▱".repeat(cells - lit)
}

// Status plate word for a disk level, mirroring diskColor's thresholds.
function plate(pct: number): { word: string; color: string } {
  if (pct < 70) return { word: "NOMINAL", color: theme.good }
  if (pct < 90) return { word: "ALERT", color: theme.warn }
  return { word: "CRITICAL", color: theme.bad }
}

// Block sparkline of events per day, ending at the newest event (not "now", so
// Dev Mode's fixed-date fixtures draw something too).
const SPARK = "▁▂▃▄▅▆▇█"
function eventSpark(events: { created_at: string }[], days: number): { line: string; total: number } {
  const times = events.map((e) => Date.parse(e.created_at)).filter((t) => Number.isFinite(t))
  if (times.length === 0) return { line: SPARK[0]!.repeat(days), total: 0 }
  const end = Math.max(...times)
  const DAY = 86_400_000
  const buckets = new Array<number>(days).fill(0)
  let total = 0
  for (const t of times) {
    const back = Math.floor((end - t) / DAY)
    if (back < days) {
      buckets[days - 1 - back]!++
      total++
    }
  }
  const max = Math.max(1, ...buckets)
  return { line: buckets.map((n) => (n === 0 ? " " : SPARK[Math.min(7, Math.round((n / max) * 7))])).join(""), total }
}

function serverDiskFraction(s: Server): number {
  return diskUsedPct(s.disk_space?.used, s.disk_space?.total) / 100
}

export function Dashboard({ rows }: { rows: number }) {
  const { servers, sites, events, isServerOsEol } = useStore()

  const agg = useMemo(() => {
    const connected = servers.filter((s) => s.connection_status === "connected").length
    const reboot = servers.filter((s) => s.reboot_required).length
    const upgrade = servers.filter((s) => s.upgrade_required).length
    let used = 0
    let total = 0
    for (const s of servers) {
      if (s.disk_space) {
        used += s.disk_space.used || 0
        total += s.disk_space.total || 0
      }
    }
    const wp = sites.filter((s) => s.is_wordpress).length
    const pluginUpd = sites.reduce((n, s) => n + (s.wp_plugin_updates || 0), 0)
    const themeUpd = sites.reduce((n, s) => n + (s.wp_theme_updates || 0), 0)
    const coreUpd = sites.filter((s) => s.wp_core_update).length
    const https = sites.filter((s) => s.https?.enabled).length
    return { connected, reboot, upgrade, used, total, wp, pluginUpd, themeUpd, coreUpd, https }
  }, [servers, sites])

  // Servers sorted by disk pressure (busiest first) for the watchlist.
  const byDisk = useMemo(
    () => [...servers].sort((a, b) => serverDiskFraction(b) - serverDiskFraction(a)),
    [servers],
  )

  // Things that want attention: reboots, upgrades, pending WP updates.
  const attention = useMemo(() => {
    const items: { text: string; color: string }[] = []
    for (const s of servers) {
      if (s.reboot_required) items.push({ text: `${s.name} — reboot required`, color: theme.warn })
      if (s.upgrade_required) items.push({ text: `${s.name} — SpinupWP upgrade required`, color: theme.warn })
      const off = sites.filter((x) => x.server_id === s.id && x.disabled_at).length
      if (off) items.push({ text: `${s.name} — ${off} site${off === 1 ? "" : "s"} offline`, color: theme.bad })
      if (isServerOsEol(s)) items.push({ text: `${s.name} — Ubuntu ${s.ubuntu_version} is EOL, clone to a newer server`, color: theme.bad })
    }
    return items
  }, [servers, sites, isServerOsEol])

  const spark = useMemo(() => eventSpark(events, 14), [events])

  const diskPct = agg.total > 0 ? (agg.used / agg.total) * 100 : 0
  const listRows = Math.max(3, rows - 9) // minus the stat-card band (5), status bar, and panel chrome

  return (
    <box style={{ flexGrow: 1, flexDirection: "column", padding: 1 }}>
      {/* Headline metrics */}
      <box style={{ flexDirection: "row", gap: 1 }}>
        <Stat label="Servers" code="// 01" value={String(servers.length)} color={theme.brand} sub={`${agg.connected} connected`} />
        <Stat label="Sites" code="// 02" value={String(sites.length)} color={theme.accent} sub={`${agg.wp} WordPress`} />
        <Stat
          label="Fleet Disk" code="// 03"
          value={`${diskPct.toFixed(0)}%`}
          color={diskColor(diskPct)}
          sub={`${formatBytes(agg.used)} / ${formatBytes(agg.total)}`}
        />
        <Stat
          label="WP Updates" code="// 04"
          value={String(agg.pluginUpd + agg.themeUpd + agg.coreUpd)}
          color={agg.pluginUpd + agg.themeUpd + agg.coreUpd > 0 ? theme.warn : theme.good}
          sub={`${agg.pluginUpd} plugin · ${agg.coreUpd} core`}
        />
        <Stat
          label="Maintenance" code="// 05"
          value={String(agg.reboot + agg.upgrade)}
          color={agg.reboot + agg.upgrade > 0 ? theme.warn : theme.good}
          sub={`${agg.reboot} reboot · ${agg.upgrade} upgrade`}
        />
      </box>

      {/* Two columns: disk watchlist + attention/activity */}
      <box style={{ flexGrow: 1, flexDirection: "row", gap: 1, marginTop: 1 }}>
        <Panel title={theme.telemetry ? " DISK LOAD // BY SERVER " : " Disk usage by server "} flexGrow={1}>
          <box style={{ flexGrow: 1, flexDirection: "column" }}>
            {byDisk.slice(0, listRows).map((s) => {
              const frac = serverDiskFraction(s)
              const pct = frac * 100
              return (
                theme.telemetry ? (
                  <box key={s.id} style={{ flexDirection: "row", height: 1 }}>
                    <text content={truncate(s.name, 30)} fg={theme.text} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                    <text content={levelBar(frac)} fg={diskColor(pct)} style={{ flexShrink: 0 }} />
                    <text content={` ${pct.toFixed(0)}%`.padStart(5)} fg={diskColor(pct)} style={{ flexShrink: 0 }} />
                    {pct < 70 ? (
                      <text content={" NOMINAL  "} fg={theme.good} style={{ flexShrink: 0, marginLeft: 1 }} />
                    ) : (
                      <text content={` ${plate(pct).word.padEnd(9)}`} fg={theme.bg} bg={plate(pct).color} attributes={1} style={{ flexShrink: 0, marginLeft: 1 }} />
                    )}
                  </box>
                ) : (
                <box key={s.id} style={{ flexDirection: "row", height: 1 }}>
                  <text content={truncate(s.name, 30)} fg={theme.text} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                  <text content={bar(frac, 10)} fg={diskColor(pct)} style={{ flexShrink: 0 }} />
                  <text content={` ${pct.toFixed(0)}%`.padStart(5)} fg={diskColor(pct)} style={{ flexShrink: 0 }} />
                  <text content={s.disk_space ? `  ${formatBytes(s.disk_space.used)}` : "  —"} fg={theme.textDim} style={{ flexShrink: 0 }} />
                </box>
                )
              )
            })}
          </box>
        </Panel>

        <box style={{ flexDirection: "column", flexGrow: 1, gap: 1 }}>
          <Panel title={theme.telemetry ? ` ALARMS // ${String(attention.length).padStart(2, "0")} ` : ` Needs attention (${attention.length}) `} flexGrow={1}>
            <box style={{ flexGrow: 1, flexDirection: "column" }}>
              {attention.length === 0 ? (
                <text content={theme.telemetry ? "■ ALL SYSTEMS NOMINAL" : "✓ All servers healthy"} fg={theme.good} />
              ) : (
                attention.slice(0, Math.max(1, Math.floor(listRows / 2))).map((a, i) => (
                  <box key={i} style={{ flexDirection: "row", height: 1 }}>
                    <text content={theme.telemetry ? `${a.color === theme.bad ? "■ CRIT" : "▲ WARN"}  ${truncate(a.text, 60)}` : `• ${truncate(a.text, 60)}`} fg={a.color} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                  </box>
                ))
              )}
            </box>
          </Panel>
          <Panel title={theme.telemetry ? " EVENT LOG // 14 DAYS " : " Recent activity "} flexGrow={1}>
            <box style={{ flexGrow: 1, flexDirection: "column" }}>
              {theme.telemetry && events.length > 0 ? (
                <box style={{ flexDirection: "row", height: 1 }}>
                  <text content={spark.line} fg={theme.brand} style={{ flexShrink: 0 }} />
                  <text content={`  ${spark.total} EVENTS`} fg={theme.textDim} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                </box>
              ) : null}
              {events.length === 0 ? (
                <text content="No recent events" fg={theme.textFaint} />
              ) : (
                events.slice(0, Math.max(1, Math.floor(listRows / 2))).map((e) => (
                  <box key={e.id} style={{ flexDirection: "row", height: 1 }}>
                    <text content={truncate(e.name, 44)} fg={theme.text} wrapMode="none" style={{ flexGrow: 1, flexShrink: 1 }} />
                    <text content={" " + timeAgo(e.created_at)} fg={theme.textFaint} style={{ flexShrink: 0 }} />
                  </box>
                ))
              )}
            </box>
          </Panel>
        </box>
      </box>
    </box>
  )
}
