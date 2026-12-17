import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import type { SpinupWPClientLike } from "../api/client.ts"
import type { Server, Site } from "../api/types.ts"
import type { AppConfig } from "../config.ts"
import { resolveSiblings } from "./cliSiblings.ts"
import { resolveSiteByDomain, resolveSshAccess } from "./cliSsh.ts"
import { execSshCommand } from "./sshExec.ts"

const cfg = { token: "test", kumaMonitors: {} } as AppConfig
const servers = [1, 2].map((id) => ({
  id, name: `web${id}.example.net`, ip_address: `192.0.2.${id}`, ssh_port: 2222,
})) as Server[]
const site = (id: number, domain: string, server_id = 1, alternate?: string): Site => ({
  id, domain, server_id, site_user: `site${id}`,
  ...(alternate ? { additional_domains: [{ domain: alternate }] } : {}),
} as Site)

function fakeClient(sites: Site[]): SpinupWPClientLike {
  return {
    listSites: async (serverId?: number) => sites.filter((s) => !serverId || s.server_id === serverId),
    getServer: async (id: number) => servers.find((s) => s.id === id)!,
  } as SpinupWPClientLike
}

describe("domain lookup", () => {
  const apex = site(10, "Example.com", 1, "Extra.example.net")
  const www = site(11, "www.example.org")
  const client = fakeClient([apex, www])

  test.each([
    ["EXAMPLE.COM", apex],
    ["example.com.", apex],
    ["WWW.Example.COM.", apex],
    ["example.ORG", www],
    ["EXTRA.EXAMPLE.NET.", apex],
    ["www.extra.example.net", apex],
  ] as const)("resolves %s", async (domain, target) => {
    expect(await resolveSiteByDomain(domain, client, cfg)).toMatchObject({ ok: true, site: target })
  })

  test("a registered match wins over its www counterpart", async () => {
    const target = site(12, "www.example.com", 2)
    expect(await resolveSiteByDomain("WWW.EXAMPLE.COM.", fakeClient([apex, target]), cfg))
      .toMatchObject({ ok: true, site: target })
  })

  test.each(["example.com", "WWW.EXAMPLE.COM."])("keeps ambiguity for %s", async (domain) => {
    const target = site(12, "other.example.com", 2, "EXAMPLE.COM.")
    const duplicates = fakeClient([apex, target])
    expect(await resolveSiteByDomain(domain, duplicates, cfg)).toMatchObject({
      ok: false, result: { reason: "multiple_matches", candidates: [{ siteId: 10 }, { siteId: 12 }] },
    })
    expect(await resolveSiteByDomain(domain, duplicates, cfg, { server: "WEB2" }))
      .toMatchObject({ ok: true, site: target })
  })

  test("reports an unknown domain with the original input", async () => {
    expect(await resolveSiteByDomain("Absent.example.net.", client, cfg)).toMatchObject({
      ok: false, result: { reason: "site_not_found", domain: "Absent.example.net." },
    })
  })
})

describe("SSH identity", () => {
  test("rejects a missing key before looking up a site or connecting", async () => {
    const dir = mkdtempSync(join(tmpdir(), "spinuptui-ssh-"))
    try {
      const identity = join(dir, "missing")
      expect(await resolveSshAccess("example.com", fakeClient([]), cfg, { identity }))
        .toMatchObject({ ok: false, reason: "invalid_identity", message: expect.stringContaining("Cannot read SSH identity file") })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("shares SSH options across commands and probes siblings in sequence", async () => {
    const dir = mkdtempSync(join(tmpdir(), "spinuptui-ssh-"))
    const oldPath = process.env.PATH
    const oldConfig = process.env.XDG_CONFIG_HOME
    const argsFile = join(dir, "args")
    try {
      process.env.PATH = [dir, oldPath].join(delimiter)
      process.env.XDG_CONFIG_HOME = dir
      writeFileSync(join(dir, "ssh"), `#!/bin/sh
dir="$(dirname "$0")"
mkdir "$dir/active" || exit 1
trap 'rmdir "$dir/active"' EXIT
printf '%s\\n' "$@" > "$dir/args"
sleep 0.05
echo 6.9.0
`, { mode: 0o755 })
      const client = fakeClient([site(10, "example.com"), site(11, "other.example.com")])
      const domain = "WWW.Example.COM."
      const match = { ok: true, domain, primaryDomain: "example.com", siteId: 10, serverId: 1 }
      expect(await resolveSshAccess(domain, client, cfg)).toMatchObject(match)
      const args = () => readFileSync(argsFile, "utf8").trimEnd().split("\n")
      const legacyArgs = [
        "-o", "BatchMode=yes", "-o", "ConnectTimeout=7", "-o", "StrictHostKeyChecking=accept-new",
        "-o", "ControlMaster=auto", "-o", "ControlPath=/tmp/spinup-cm-%r@%h:%p", "-o", "ControlPersist=30s",
        "-p", "2222", "site10@192.0.2.1",
      ]
      expect(args()).toEqual([...legacyArgs, "true"])
      expect(await execSshCommand(domain, "wp core version", client, cfg)).toMatchObject(match)
      expect(args()).toEqual([...legacyArgs, "wp core version"])
      expect(await resolveSiblings(domain, client, cfg, { probe: true })).toMatchObject({
        ...match, sites: [{ domain: "example.com", ssh: "ok" }, { domain: "other.example.com", ssh: "ok" }],
      })
      expect(args()).toEqual([...legacyArgs.slice(0, -3), "-S", "none", "-p", "2222", "site11@192.0.2.1", "true"])

      const identity = join(dir, "site key")
      writeFileSync(identity, "")
      expect(await resolveSshAccess(domain, client, cfg, { identity })).toMatchObject(match)
      const pinned = args().slice(0, -4)
      expect(pinned).toContain("IdentitiesOnly=yes")
      expect(pinned).toContain("IdentityAgent=none")
      expect(pinned).toContain("IdentityFile=${SPINUPTUI_IDENTITY_FILE}")
      expect(await execSshCommand(domain, "wp core version", client, cfg, { identity })).toMatchObject(match)
      expect(args()).toEqual([...pinned, "-p", "2222", "site10@192.0.2.1", "wp core version"])
      expect(await resolveSiblings(domain, client, cfg, { probe: true, identity })).toMatchObject({
        ...match, sites: [{ domain: "example.com", ssh: "ok" }, { domain: "other.example.com", ssh: "ok" }],
      })
      expect(args()).toEqual([...pinned, "-p", "2222", "site11@192.0.2.1", "true"])
    } finally {
      if (oldPath === undefined) delete process.env.PATH
      else process.env.PATH = oldPath
      if (oldConfig === undefined) delete process.env.XDG_CONFIG_HOME
      else process.env.XDG_CONFIG_HOME = oldConfig
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
