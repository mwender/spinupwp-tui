// Samurai: applies the nginx fixes Sentinel's reports recommend, through the
// spinuptui-nginx gate (lib/samurai). Nothing runs unattended in v1, so it
// declares no Scheduler jobs; its status is what's set up and applied.

import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { isDevMode } from "../dev/devMode.ts"
import { listProposals } from "../lib/samurai/fix.ts"
import { setUpHere } from "../lib/samurai/setup.ts"
import { moduleStateDir, moduleWorkDir, type ModuleCheck, type ModuleDefinition, type ModuleStatus } from "./contract.ts"

function sitesSetUp(): string[] {
  const keys = join(moduleStateDir("samurai"), "keys")
  if (!existsSync(keys)) return []
  return readdirSync(keys)
    .filter((f) => f.endsWith(".pub"))
    .map((f) => f.slice(0, -4))
    .filter((d) => setUpHere(d))
    .sort()
}

export const samuraiModule: ModuleDefinition = {
  id: "samurai",
  name: "Samurai",
  summary: "Applies the nginx fixes Sentinel recommends once you've reviewed the exact rule, and checks the site from outside.",
  dependsOn: ["beacon", "sentinel"],
  configKey: "samurai",
  stateDir: () => moduleStateDir("samurai"),
  workDir: () => moduleWorkDir("samurai"),
  jobs: [],
  async status(): Promise<ModuleStatus> {
    // Dev Mode is for screenshots: never real site names.
    if (isDevMode()) {
      return { id: "samurai", state: "ok", summary: "2 sites set up, 1 fix in place", checks: [{ name: "sites", ok: true, detail: "example.com, shop.example.com" }, { name: "fixes in place", ok: true, detail: "T-4 on example.com" }, { name: "last proposal", ok: true, detail: "T-4: applied" }] }
    }
    const sites = sitesSetUp()
    if (!sites.length) {
      return { id: "samurai", state: "not_configured", summary: "No site set up", checks: [], remedy: "Press F on a site (Servers tab), or f on an nginx to-do, to set it up." }
    }
    const all = listProposals()
    const applied = all.filter((p) => p.status === "applied")
    const last = all.at(-1)
    const checks: ModuleCheck[] = [
      { name: "sites", ok: true, detail: sites.join(", ") },
      { name: "fixes in place", ok: true, detail: applied.length ? applied.map((p) => `${p.todoId} on ${p.domain}`).join(", ") : "none yet" },
    ]
    if (last) {
      const failed = last.status === "failed"
      checks.push({ name: "last proposal", ok: !failed || !/rollback failed/.test(last.error ?? ""), detail: `${last.todoId}: ${last.status}${last.error ? ` (${last.error.slice(0, 120)})` : ""}` })
    }
    const bad = checks.some((c) => !c.ok)
    return { id: "samurai", state: bad ? "degraded" : "ok", summary: `${sites.length} site${sites.length === 1 ? "" : "s"} set up, ${applied.length} fix${applied.length === 1 ? "" : "es"} in place`, checks, ...(bad ? { remedy: "A fix's rollback failed: check that site now, then run spinuptui samurai list." } : {}) }
  },
}
