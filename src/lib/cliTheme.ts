// `spinuptui theme`: list the color themes and which one the app will use, or
// save a choice. The app reads it at launch (see lib/theme.ts), so a change
// shows the next time it starts.

import { loadConfig, saveConfig } from "../config.ts"
import { DEFAULT_THEME, isThemeName, resolveThemeChoice, themeAbout, THEME_NAMES, type ThemeChoice } from "./theme.ts"

export const USAGE = `Usage:
  spinuptui theme [--json]        list the themes and which one the app uses
  spinuptui theme <name>          save a theme; it applies the next time the app starts
  spinuptui theme reset           go back to the default theme

For one launch only: spinuptui --theme <name>, or SPINUPTUI_THEME=<name>.
Either one wins over the saved theme.`

export const VALUE_FLAGS = new Set<string>()

const SOURCE_LABEL: Record<ThemeChoice["source"], string> = {
  flag: "--theme",
  env: "SPINUPTUI_THEME",
  config: "saved setting",
  default: "default",
}

export function describeUnknown(u: NonNullable<ThemeChoice["unknown"]>): string {
  const where = u.source === "config" ? "the saved theme" : SOURCE_LABEL[u.source]
  return `Unknown theme "${u.value}" (from ${where}). Themes: ${THEME_NAMES.join(", ")}.`
}

export async function runTheme(argv: string[]): Promise<number> {
  const json = argv.includes("--json")
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE)
    return 0
  }
  const pos = argv.filter((a) => !a.startsWith("-"))
  const want = pos[0]?.trim().toLowerCase()

  if (want === "reset") {
    await saveConfig({ theme: undefined })
    return report(json, "reset")
  }
  if (want) {
    if (!isThemeName(want)) {
      const message = `Unknown theme "${want}". Themes: ${THEME_NAMES.join(", ")}.`
      if (json) console.log(JSON.stringify({ ok: false, reason: "unknown_theme", message }))
      else console.error(message)
      return 1
    }
    await saveConfig({ theme: want })
    return report(json, "saved")
  }
  return report(json, null)
}

function report(json: boolean, changed: "saved" | "reset" | null): number {
  const saved = loadConfig().theme
  const choice = resolveThemeChoice({ env: process.env.SPINUPTUI_THEME, config: saved })
  if (json) {
    console.log(
      JSON.stringify({
        ok: true,
        active: choice.name,
        source: choice.source,
        saved,
        themes: THEME_NAMES.map((name) => ({ name, about: themeAbout(name), default: name === DEFAULT_THEME })),
        ...(choice.unknown ? { warning: describeUnknown(choice.unknown) } : {}),
      }),
    )
    return 0
  }
  if (changed === "saved") console.log(`Saved theme "${saved}". It applies the next time you start SpinupTUI.`)
  if (changed === "reset") console.log(`Theme reset to the default ("${DEFAULT_THEME}"). It applies the next time you start SpinupTUI.`)
  if (choice.unknown) console.error(describeUnknown(choice.unknown))
  if (changed && choice.source === "env") console.log(`Note: SPINUPTUI_THEME=${process.env.SPINUPTUI_THEME} is set in this shell and wins over the saved theme.`)
  if (!changed) {
    const width = Math.max(...THEME_NAMES.map((n) => n.length))
    for (const name of THEME_NAMES) {
      const mark = name === choice.name ? "●" : " "
      console.log(`${mark} ${name.padEnd(width)}  ${themeAbout(name)}`)
    }
    console.log(`\nIn use: ${choice.name} (${SOURCE_LABEL[choice.source]}). Change it with \`spinuptui theme <name>\`.`)
  }
  return 0
}
