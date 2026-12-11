// Centralized color palette + status helpers. Tweaking these restyles the whole app.
//
// SPIKE (spike/amber-theme): palettes are selectable. The choice is resolved ONCE,
// at module load, from SPINUPTUI_THEME — every view reads `theme.x` at render
// time and some modules capture values at import, so switching mid-session is
// deliberately out of scope. A real version would read the saved setting here.

export type ThemeName = "spinup" | "amber"

type Palette = {
  name: ThemeName
  /** Control-room presentation: uppercase tracked labels, status plates, level bars. */
  telemetry: boolean
  brand: string
  brandDim: string
  accent: string
  text: string
  textDim: string
  textFaint: string
  bg: string
  bgAlt: string
  bgPanel: string
  border: string
  borderActive: string
  selectedBg: string
  good: string
  warn: string
  update: string
  bad: string
  info: string
  purple: string
}

// SpinupWP's brand green anchors the default theme.
const spinup: Palette = {
  name: "spinup",
  telemetry: false,
  brand: "#00d18f", // SpinupWP green
  brandDim: "#0a8f64",
  accent: "#5ec8ff", // sky blue for highlights/links
  text: "#e6edf3",
  textDim: "#8b949e",
  textFaint: "#586069",
  bg: "#0d1117",
  bgAlt: "#161b22",
  bgPanel: "#11161d",
  border: "#30363d",
  borderActive: "#00d18f",
  selectedBg: "#1f6f53",
  good: "#3fb950",
  warn: "#d29922",
  update: "#ffd23f", // bright gold — "new version available" nudge; brighter/cleaner than warn-amber so it reads as "new", not "caution"
  bad: "#f85149",
  info: "#5ec8ff",
  purple: "#bc8cff",
}

// Control-room amber on warm black, after the MIT-licensed EVA-UI kit's
// "original" palette. Amber is the brand AND the chrome, so warn moves to a
// brighter yellow and "update" to off-white gold to stay distinguishable.
const amber: Palette = {
  name: "amber",
  telemetry: true,
  brand: "#f08724",
  brandDim: "#8a4c14",
  accent: "#ffb05c",
  text: "#f4e8dc",
  textDim: "#a8998c", // ink at ~62% over the background
  textFaint: "#6b5a4d",
  bg: "#060405",
  bgAlt: "#12090a",
  bgPanel: "#0b0607",
  border: "#5a3414", // amber at ~24%
  borderActive: "#f08724",
  selectedBg: "#4a2608",
  good: "#5ee39b", // nominal mint
  warn: "#ffd23f",
  update: "#ffe9a8",
  bad: "#e31c18", // alarm vermilion
  info: "#4c96ff",
  purple: "#c89bff",
}

const PALETTES: Record<ThemeName, Palette> = { spinup, amber }

export const THEME_NAMES = Object.keys(PALETTES) as ThemeName[]

function resolveTheme(): Palette {
  const want = (process.env.SPINUPTUI_THEME ?? "").trim().toLowerCase()
  return PALETTES[want as ThemeName] ?? spinup
}

export const theme: Readonly<Palette> = resolveTheme()

// Map an arbitrary status/connection string to a semantic color.
export function statusColor(status: string | null | undefined): string {
  const s = (status ?? "").toLowerCase()
  if (["connected", "deployed", "provisioned", "completed", "active", "success"].includes(s)) {
    return theme.good
  }
  if (["connecting", "provisioning", "deploying", "queued", "running", "pending", "in_progress"].includes(s)) {
    return theme.warn
  }
  if (["disconnected", "failed", "errored", "error", "offline"].includes(s)) {
    return theme.bad
  }
  return theme.textDim
}

// A small colored dot used throughout the UI to denote status at a glance.
export function statusDot(status: string | null | undefined): string {
  const s = (status ?? "").toLowerCase()
  if (["connected", "deployed", "provisioned", "completed", "active", "success"].includes(s)) return "●"
  if (["connecting", "provisioning", "deploying", "queued", "running", "pending", "in_progress"].includes(s)) return "◐"
  if (["disconnected", "failed", "errored", "error", "offline"].includes(s)) return "✕"
  return "○"
}

// Color a disk-usage percentage: green < 70, amber < 90, red otherwise.
export function diskColor(pct: number): string {
  if (pct < 70) return theme.good
  if (pct < 90) return theme.warn
  return theme.bad
}
