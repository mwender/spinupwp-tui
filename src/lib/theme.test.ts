import { describe, expect, test } from "bun:test"
import { applyTheme, DEFAULT_THEME, resolveThemeChoice, theme, THEME_NAMES } from "./theme.ts"

describe("resolveThemeChoice", () => {
  test("nothing set: the default", () => {
    expect(resolveThemeChoice({})).toEqual({ name: DEFAULT_THEME, source: "default" })
  })
  test("flag beats env beats config", () => {
    expect(resolveThemeChoice({ flag: "amber", env: "spinup", config: "spinup" })).toEqual({ name: "amber", source: "flag" })
    expect(resolveThemeChoice({ env: "amber", config: "spinup" })).toEqual({ name: "amber", source: "env" })
    expect(resolveThemeChoice({ config: "amber" })).toEqual({ name: "amber", source: "config" })
  })
  test("case and whitespace don't matter", () => {
    expect(resolveThemeChoice({ env: "  Amber " }).name).toBe("amber")
  })
  test("an unknown name is reported and falls through to the next source", () => {
    expect(resolveThemeChoice({ env: "ambr", config: "amber" })).toEqual({
      name: "amber",
      source: "config",
      unknown: { value: "ambr", source: "env" },
    })
    expect(resolveThemeChoice({ config: "neon" })).toEqual({ name: DEFAULT_THEME, source: "default", unknown: { value: "neon", source: "config" } })
  })
})

describe("applyTheme", () => {
  test("swaps the live palette in place, and back", () => {
    const ref = theme
    applyTheme("amber")
    expect(ref.name).toBe("amber")
    expect(ref.telemetry).toBe(true)
    applyTheme(DEFAULT_THEME)
    expect(ref.name).toBe(DEFAULT_THEME)
    expect(ref.telemetry).toBe(false)
  })
  test("every palette defines every color", () => {
    const keys = Object.keys(theme).sort()
    for (const name of THEME_NAMES) {
      applyTheme(name)
      expect(Object.keys(theme).sort()).toEqual(keys)
      for (const [k, v] of Object.entries(theme)) if (typeof v === "string" && k !== "name" && k !== "about") expect(v).toMatch(/^#[0-9a-f]{6}$/)
    }
    applyTheme(DEFAULT_THEME)
  })
})
