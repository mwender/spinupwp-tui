// `spinuptui ssh <domain>` — non-interactive SSH access lookup for external
// tooling (e.g. an incident-diagnostics agent that's handed only a domain).
// Resolves domain -> site -> server -> SSH target, then runs a live
// connectivity probe (BatchMode, same as probeSite) so the result is a
// trustworthy go/no-go rather than a guess.

import { constants } from "node:fs"
import { access, stat } from "node:fs/promises"
import { resolve } from "node:path"
import type { AppConfig } from "../config.ts"
import type { Server, Site } from "../api/types.ts"
import type { SpinupWPClientLike } from "../api/client.ts"
import { ApiError } from "../api/client.ts"
import { resolveSiteSshTarget, SSH_OPTS } from "./probe.ts"
import { spawn } from "./spawn.ts"

export type SshAccessReason =
  | "no_token"
  | "token_rejected"
  | "site_not_found"
  | "multiple_matches"
  | "server_has_no_ip"
  | "invalid_identity"
  | "permission_denied"
  | "connection_failed"
  | "ssh_error"
  | "api_error"

export interface SshAccessCandidate {
  siteId: number
  serverId: number
  server: string
}

export type SshAccessResult =
  | ({ ok: true } & SshTargetInfo)
  | {
      ok: false
      domain: string
      reason: SshAccessReason
      message: string
      remedy?: string
      candidates?: SshAccessCandidate[]
    }

const GRANT_KEY_REMEDY =
  "Run `spinuptui`, select this site in the Browser view, and press K to grant this device's key (sudo must be connected on the server first — press S)."

// Resolved SSH connection details for a domain, without having tested them.
export interface SshTargetInfo {
  domain: string
  primaryDomain: string
  siteId: number
  serverId: number
  sshTarget: string
  port: number | null
  server: string
}

export type SshTargetResolution =
  | { ok: true; info: SshTargetInfo }
  | { ok: false; result: SshAccessResult & { ok: false } }

// A resolved domain, before anything is done with it. Shared by every
// domain-addressed CLI command (`ssh`, `ssh-exec`, `pull`) so they all fail the
// same way — same reason codes, same messages — on an unknown or ambiguous
// domain, a rejected token, or a server with no IP.
export type SiteResolution =
  | { ok: true; site: Site; server: Server }
  | { ok: false; result: SshAccessResult & { ok: false } }

function normalizeDomain(domain: string): string {
  return domain.toLowerCase().replace(/\.$/, "")
}

export async function resolveSiteByDomain(
  domain: string,
  client: SpinupWPClientLike,
  cfg: AppConfig,
  // Narrows an otherwise ambiguous domain to one server, by name — matching
  // either the full name or its first label ("web1" for "web1.example.com"),
  // which is what the ambiguity message itself prints. Callers that expose no
  // way to pass it (ssh, ssh-exec) simply omit it and keep failing as before.
  opts?: { server?: string | null },
): Promise<SiteResolution> {
  const fail = (
    partial: Omit<SshAccessResult & { ok: false }, "ok" | "domain">,
  ): SiteResolution => ({ ok: false, result: { ok: false, domain, ...partial } })

  if (!cfg.token) {
    return fail({ reason: "no_token", message: "No API token configured. Run `spinuptui login`." })
  }

  let site: Site
  let server: Server
  try {
    const sites = await client.listSites()
    const findMatches = (host: string) => sites.filter(
      (s) => normalizeDomain(s.domain) === host || s.additional_domains?.some((a) => normalizeDomain(a.domain) === host),
    )
    const host = normalizeDomain(domain)
    let matches = findMatches(host)
    if (matches.length === 0) {
      const counterpart = host.startsWith("www.") ? host.slice(4) : `www.${host}`
      matches = findMatches(counterpart)
    }
    if (matches.length === 0) {
      return fail({
        reason: "site_not_found",
        message: `No site matching "${domain}" found in this SpinupWP account.`,
      })
    }
    if (matches.length > 1) {
      const candidates: SshAccessCandidate[] = await Promise.all(
        matches.map(async (s) => {
          const srv = await client.getServer(s.server_id)
          return { siteId: s.id, serverId: s.server_id, server: srv.name }
        }),
      )
      const wanted = opts?.server?.trim().toLowerCase()
      const narrowed = wanted
        ? candidates.filter((c) => {
            const name = c.server.toLowerCase()
            return name === wanted || name.split(".")[0] === wanted
          })
        : candidates
      if (narrowed.length !== 1) {
        return fail({
          reason: "multiple_matches",
          message: wanted
            ? `"${domain}" matches ${matches.length} sites in this account, and ${narrowed.length === 0 ? "none are" : `${narrowed.length} are`} on a server matching "${opts?.server}".`
            : `"${domain}" matches ${matches.length} sites in this account — cannot pick one automatically.`,
          // Every command that resolves a domain takes --server, so this is
          // always actionable — say so here rather than in each of them.
          remedy: `Pick one with --server, e.g. \`--server ${candidates[0]!.server}\`.`,
          candidates,
        })
      }
      site = matches.find((m) => m.id === narrowed[0]!.siteId)!
      server = await client.getServer(site.server_id)
      return server.ip_address
        ? { ok: true, site, server }
        : fail({ reason: "server_has_no_ip", message: `Server "${server.name}" has no IP address on file.` })
    }
    site = matches[0]!
    server = await client.getServer(site.server_id)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return fail({
        reason: "token_rejected",
        message: "Saved API token was rejected (401) — it may be expired or revoked.",
        remedy: "Run `spinuptui login` to save a fresh token.",
      })
    }
    const message = err instanceof ApiError ? err.message : `Unexpected error: ${(err as Error).message}`
    return fail({ reason: "api_error", message })
  }

  if (!server.ip_address) {
    return fail({ reason: "server_has_no_ip", message: `Server "${server.name}" has no IP address on file.` })
  }

  return { ok: true, site, server }
}

// Domain -> site -> server -> SSH target/port, with no live connectivity check.
// Split out of resolveSshAccess so callers that are about to run a real command
// (which is itself a connectivity test) don't pay for a redundant probe first.
export async function resolveSshTargetInfo(
  domain: string,
  client: SpinupWPClientLike,
  cfg: AppConfig,
  opts?: { server?: string | null },
): Promise<SshTargetResolution> {
  const resolved = await resolveSiteByDomain(domain, client, cfg, opts)
  if (!resolved.ok) return resolved

  const { site, server } = resolved
  const target = resolveSiteSshTarget(site, server, cfg.sshUser)
  const port = server.ssh_port && server.ssh_port !== 22 ? server.ssh_port : null

  return {
    ok: true,
    info: {
      domain, primaryDomain: site.domain, siteId: site.id, serverId: server.id,
      sshTarget: target, port, server: server.name,
    },
  }
}

interface SshOptions {
  args: string[]
  env?: NodeJS.ProcessEnv
}

export async function sshOptions(
  identity?: string,
  reuseConnection = true,
): Promise<({ ok: true } & SshOptions) | { ok: false; reason: "invalid_identity"; message: string }> {
  // A reused connection skips authentication, and a persistent connection can
  // stay open after a probe exits.
  const args = identity === undefined && reuseConnection ? SSH_OPTS : [...SSH_OPTS, "-S", "none"]
  if (identity === undefined) return { ok: true, args }

  const path = resolve(identity)
  const invalid = {
    ok: false, reason: "invalid_identity", message: `Cannot read SSH identity file "${identity}".`,
  } as const
  try {
    if (!(await stat(path)).isFile()) return invalid
    await access(path, constants.R_OK)
  } catch {
    return invalid
  }

  return {
    ok: true,
    // ssh_config can add identities even with IdentitiesOnly.
    args: [
      ...args,
      "-F", "/dev/null",
      "-o", "IdentitiesOnly=yes",
      "-o", "IdentityAgent=none",
      "-o", "PreferredAuthentications=publickey",
      "-o", "CertificateFile=/dev/null",
      // Expand the path as one value, including spaces or literal SSH tokens.
      "-o", "IdentityFile=${SPINUPTUI_IDENTITY_FILE}",
    ],
    env: { ...process.env, SPINUPTUI_IDENTITY_FILE: path },
  }
}

// One BatchMode `ssh … true` against an already-resolved target, classified.
// Shared by `ssh` (one domain) and `siblings --probe` (every site on a server)
// so both read a refused key, an unreachable box and anything else the same way.
export type SshProbeStatus = "ok" | "permission_denied" | "connection_failed" | "ssh_error"

const PROBE_TIMEOUT_MS = 15_000

export async function probeSshTarget(
  target: string,
  port: number | null,
  options: SshOptions,
): Promise<{ status: SshProbeStatus; message?: string }> {
  const portOpt = port ? ["-p", String(port)] : []

  let proc: ReturnType<typeof Bun.spawn>
  try {
    proc = spawn(["ssh", ...options.args, ...portOpt, target, "true"], {
      env: options.env,
      stdout: "pipe",
      stderr: "pipe",
      stdin: "ignore",
    })
  } catch (err) {
    return { status: "ssh_error", message: `Failed to launch ssh: ${(err as Error).message}` }
  }

  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    try {
      proc.kill()
    } catch {
      /* already gone */
    }
  }, PROBE_TIMEOUT_MS)

  const exitCode = await proc.exited
  clearTimeout(timeout)
  if (exitCode === 0) return { status: "ok" }

  // Killed by our own timer: ssh never got to say why, so say it here rather
  // than reporting the kill signal's exit code as an unexplained ssh error.
  if (timedOut) {
    return { status: "connection_failed", message: `ssh did not finish within ${PROBE_TIMEOUT_MS / 1000}s.` }
  }

  const stderr = await new Response(proc.stderr as ReadableStream<Uint8Array>).text()
  const tail = stderr.trim().split("\n").slice(-2).join(" ")

  if (/permission denied/i.test(stderr)) return { status: "permission_denied", message: tail || "Permission denied." }
  if (/(connection timed out|operation timed out|connection refused|could not resolve)/i.test(stderr)) {
    return { status: "connection_failed", message: tail || `ssh exited with code ${exitCode}` }
  }
  return { status: "ssh_error", message: tail || `ssh exited with code ${exitCode}` }
}

export async function resolveSshAccess(
  domain: string,
  client: SpinupWPClientLike,
  cfg: AppConfig,
  opts?: { server?: string | null; identity?: string },
): Promise<SshAccessResult> {
  const options = await sshOptions(opts?.identity)
  if (!options.ok) return { ...options, domain }

  const resolution = await resolveSshTargetInfo(domain, client, cfg, opts)
  if (!resolution.ok) return resolution.result
  const { sshTarget, port } = resolution.info

  const probe = await probeSshTarget(sshTarget, port, options)
  if (probe.status === "ok") {
    return { ok: true, ...resolution.info }
  }
  return {
    ok: false,
    domain,
    reason: probe.status,
    message: probe.message ?? "ssh failed.",
    ...(probe.status === "permission_denied" && opts?.identity === undefined ? { remedy: GRANT_KEY_REMEDY } : {}),
  }
}
