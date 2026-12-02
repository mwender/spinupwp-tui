// Every module SpinupTUI ships, in dependency order, plus the ones still to come
// (shown as "coming soon" on the Modules screen and in `spinuptui modules`).

import type { ModuleDefinition, UpcomingModule } from "./contract.ts"
import { beaconModule } from "./beacon.ts"
import { schedulerModule } from "./scheduler.ts"
import { sentinelModule } from "./sentinel.ts"
import { samuraiModule } from "./samurai.ts"

export const MODULES: ModuleDefinition[] = [beaconModule, schedulerModule, sentinelModule, samuraiModule]

// Outcome copy only — the same lines feed the landing page. An entry moves to
// MODULES (and out of here) when the module ships.
export const UPCOMING_MODULES: UpcomingModule[] = []

export async function allModuleStatuses() {
  return Promise.all(MODULES.map(async (m) => ({ name: m.name, about: m.summary, dependsOn: m.dependsOn, ...(await m.status()) })))
}
