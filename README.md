<p align="center">
  <img src=".github/assets/banner.png" alt="SpinupTUI" width="100%">
</p>

<h1 align="center">SpinupTUI</h1>

<p align="center">
  A fast, keyboard-driven terminal control center for your
  <a href="https://spinupwp.com">SpinupWP</a> account — browse and monitor your
  servers and sites, and run local-dev workflows against them.<br>
  Built with <a href="https://opentui.com">OpenTUI</a> and <a href="https://bun.sh">Bun</a>.<br>
  <a href="https://spinuptui.com"><b>spinuptui.com</b></a>
</p>

## Screenshots

<p align="center">
  <img src=".github/assets/screenshot-dashboard.png" alt="SpinupTUI Dashboard" width="100%">
</p>
<p align="center">
  <img src=".github/assets/screenshot-servers.png" alt="SpinupTUI Servers" width="49%">
  <img src=".github/assets/screenshot-stacks.png" alt="SpinupTUI Stacks" width="49%">
</p>
<p align="center">
  <img src=".github/assets/screenshot-search.png" alt="SpinupTUI Search" width="49%">
  <img src=".github/assets/screenshot-events.png" alt="SpinupTUI Events" width="49%">
</p>

## Features

- **Fleet dashboard** — connection status, disk usage, pending reboots/upgrades,
  WP update counts, EOL Ubuntu flags, and a recent-activity feed for every server.
- **Server & site browser** — a three-pane navigator (servers → sites →
  details) with a full-width Control strip below showing every action for
  whatever's selected — Site Control or Server Control, grouped and always
  visible, no hidden key combos.
- **Stack detection & fleet composition** — classifies every site as Standard WP,
  Bedrock, Radicle, or Non-WP, with a PHP-version breakdown and an on-demand SSH
  probe for precise identification. → [docs/stack-detection.md](docs/stack-detection.md)
- **Global search** — fuzzy search across every server and site by name, domain,
  or IP, with inline actions on the result.
- **Multiple SpinupWP accounts** (`A`) — keep several accounts (say, your agency's and a client's) and switch between them in-app; the header always names the one you're on. → [docs/multiple-accounts.md](docs/multiple-accounts.md)
- **Events feed** — recent provisioning/operation activity with per-event detail.
- **Live server health** (`h`) — real-time CPU/load/memory/disk over SSH.
  → [docs/server-health.md](docs/server-health.md)
- **Installed plugins & themes** (`e`) — real `wp plugin`/`theme list` over SSH,
  with per-item version and update status. → [docs/plugins-themes.md](docs/plugins-themes.md)
- **Open in browser** (`o`) / **SSH into a site** (`s`) — one-key shortcuts.
- **Local working copies** (`L`) — link a site to its local checkout, or clone
  one from production (`c`) when you don't have it yet; with auto-discovery and
  git-drift indicators. → [docs/local-working-copies.md](docs/local-working-copies.md)
- **DNS migration lens** (`n` / `N`) — see and edit a site's hosting records,
  repoint it to another server. → [docs/dns-access-editing.md](docs/dns-access-editing.md)
- **Database backup & sync** (`d` / `p`, Servers / Search tabs) — download or
  pull a production DB into a linked local copy. → [docs/database-backup-sync.md](docs/database-backup-sync.md)
- **Production media fallback** (`m`, Servers / Search tabs) — serve missing-locally images
  from production after a DB pull. → [docs/production-media-fallback.md](docs/production-media-fallback.md)
- **Update a site** (`u`) — change its PHP version, or update WordPress core over
  SSH (Standard WP, Bedrock and Radicle). → [docs/php-upgrade.md](docs/php-upgrade.md)
- **Enable / disable HTTPS** (`H`) — toggle a site's certificate.
- **Purge cache** (`P`) — clear page + object cache together.
- **Server actions** (`a`) — reboot or restart a service, with the real reason a
  reboot is pending. → [docs/server-actions.md](docs/server-actions.md)
- **Take sites offline** (`a` for a whole server, `O` for one site, or `spinuptui offline`) — for a vulnerability you can't patch yet: nginx stops answering for those sites, so no request reaches PHP through them. Bringing them back re-enables exactly those sites, and Uptime Kuma stays quiet meanwhile. → [docs/taking-sites-offline.md](docs/taking-sites-offline.md)
- **Create & connect a server** (`c` / `V`) — provision a server, then wire it up
  end-to-end (DNS, a vanity site, HTTPS, SSH-key handoff).
  → [docs/creating-connecting-servers.md](docs/creating-connecting-servers.md)
- **Clone a whole server to a new one** (`C`) — a guided wizard that plans,
  copies, verifies, and cuts over DNS on your word.
  → [docs/cloning-a-server.md](docs/cloning-a-server.md) ·
  [how it works](docs/clone-wizard-explained.md)
- **Privileged writes over SSH** (`S` / `K`) — grant or revoke SSH keys directly,
  since the API can't. → [docs/privileged-ssh-writes.md](docs/privileged-ssh-writes.md)
- **Site & server monitoring** (`M`) — a two-pane browser of a site's Uptime
  Kuma monitors (health, front-page fingerprint, an opt-in cache-bypass
  check, and, for vanity/server sites, load/Redis/PHP-fatal sentinels), each
  with a live status dot, an in-context explanation, and one action key to
  register/recalibrate/remove it — plus a cache/outage doctor and alert
  wiring. → [docs/site-monitoring.md](docs/site-monitoring.md) ·
  [docs/uptime-kuma.md](docs/uptime-kuma.md)
- **Modules** (`6`, new in 1.3.0) — the parts of SpinupTUI that keep working after you close it,
  each set up from the same screen. First, **Beacon**: `spinuptui beacon send`
  pages you on Telegram from any cron job, watcher or agent, with retries, long
  messages split instead of dropped, and a send log. A guided setup creates the
  bot connection for you. The pager also answers back: with the listener on
  (`l`), send `/jobs` to your bot to see the station's jobs and extend the ones
  expiring soon with a tap. → [docs/beacon.md](docs/beacon.md)
  Then **Scheduler**: follow-ups that run themselves. Queue "check this
  tomorrow at 8" from any session, and the result arrives through Beacon. Jobs
  and reports live in `~/SpinupTUI/scheduler/`; `spinuptui home sync` (or `f`)
  shares that folder through a private git repository so you can queue from
  any machine. One LaunchAgent ticks every 5 minutes and is the clock the other
  modules run on, and a station heartbeat (`h`) pings your Uptime Kuma each
  tick, so a station that stops is noticed from elsewhere. → [docs/scheduler.md](docs/scheduler.md)
  Then **Sentinel**: watches the fleet, works out what actually broke, and
  writes it up. A page tells you why, not just that something's down, and a
  morning digest covers what monitoring can't see, like a crawler that stopped
  arriving or a cache that stopped hitting. Bring your own agent for diagnosis,
  or use it without one. → [docs/sentinel.md](docs/sentinel.md)
- **Reports** (`7`) — every report Sentinel has written, newest first, each opening with two plain lines: the problem and the fix. Its recommendations become a to-do list you work with one key each (done, won't fix, snooze, comment), and Sentinel reads your decisions before its next diagnosis. → [docs/sentinel.md](docs/sentinel.md#what-the-reports-tell-you-to-do)
- **Samurai** (`f` on an nginx to-do, `F` on a site) — applies the nginx fixes Sentinel's reports recommend: you review the exact rule, it goes in through a small root-owned gate that may only write the site's own rules file and tests every change with `nginx -t`, and Samurai checks the site from outside, rolling back by itself if a check fails. `u` rolls a fix back. Guided setup installs the gate per site through your sudo connection. → [docs/samurai.md](docs/samurai.md)
- **Non-interactive CLI subcommands for external tooling** — `spinuptui ssh <domain>`
  resolves a domain to a live SSH target with a live connectivity probe;
  `spinuptui ssh-exec <domain> -- <command>` runs a command over SSH, but only
  if it's read-only — anything that looks like a write/restart/destructive
  action is denied rather than run, so any agent using it inherits that
  guarantee without building its own guard; `spinuptui incidents <domain>` /
  `--all` surfaces Uptime Kuma's down/up history as JSON; `spinuptui siblings
  <domain>` lists every site sharing that site's server, so a page on a server's
  vanity host leads straight to the co-tenants that could be causing it;
  `spinuptui pull files <domain> [path]` and `spinuptui pull db <domain> --yes`
  set up a local working copy from production without opening the TUI at all —
  the same engines the guided flow drives. Built so another agent/script can go
  from just a domain to "what's wrong and how do I get in", or to a working local
  copy, with no manual lookup. → [CLI subcommands](#cli-subcommands)
- **Deployment inspection** (`spinuptui inspect deploy <domain>`) — read a site's
  Git settings, Composer script check, and recent deployment events as JSON.
  → [docs/inspect.md](docs/inspect.md)
- **WordPress stack inspection** (`spinuptui inspect stack <domain>`) — read
  installed core and plugin versions and check for available updates over SSH.
  → [docs/inspect.md](docs/inspect.md#inspect-a-wordpress-stack)
- **Backup inspection** (`spinuptui inspect backup <domain>`) — read a site's
  backup settings, latest attempt, and recent completed archive receipts.
  → [docs/inspect.md](docs/inspect.md#inspect-recent-backups)
- **Completion toasts** — a non-focus-stealing toast when a background write
  (PHP upgrade, reboot, DNS resolve, …) finishes.
- **Release notes** — an in-app "what's new" after every update, sourced
  straight from that version's GitHub release.

> The tool is **read-only by default** and works great with a Read Only API
> token. The write actions — creating a server, connecting it with a vanity site,
> cloning a server, upgrading a site's PHP version, and rebooting / restarting
> services — need a **Read/Write** token. The SSH actions (sudo connect, grant key,
> clone pull) use **your own SSH access**, not the API token; everything else keeps
> working without any of it.

## Requirements

- [Bun](https://bun.sh) ≥ 1.3 (OpenTUI uses Bun's native FFI). Install with:
  ```sh
  curl -fsSL https://bun.sh/install | bash
  ```
- A SpinupWP API token — create one in your SpinupWP dashboard under
  **Settings → API Tokens**. **Read Only** scope is enough to browse; use
  **Read/Write** if you want to upgrade a site's PHP version.

## Install & run

The easy way — Homebrew (it installs Bun for you):

```sh
brew install mwender/tap/spinuptui
spinuptui login          # save your API token to the config file (once)
spinuptui                # launch from any directory
```

Or, if you already have Bun, install the published package globally:

```sh
bun install -g spinuptui
```

On first launch, if no token is configured you'll be guided through a short
onboarding flow that validates your token and saves it locally.

Tab completion for commands, flags, site domains and Scheduler jobs comes with the Homebrew install from 1.4.0; with Bun, add `source <(spinuptui completion zsh)` to `~/.zshrc` (bash and fish: [docs/shell-completion.md](docs/shell-completion.md)).

### From source

```sh
git clone <this-repo> spinuptui
cd spinuptui
bun install
bun run start
```

To run a source checkout from anywhere, install the `spinuptui` command globally
with a symlink to the checkout (updates as you pull):

```sh
bun run link-global      # = bun link; creates `spinuptui` on your PATH
```

`spinuptui login` is what makes it work outside the project: the project `.env`
is only read from the project directory, so the global command relies on the
token saved in the config file. (Run `bun run unlink-global` to remove the
command.)

For a standalone binary that doesn't need Bun on `PATH` at runtime:

```sh
bun run build:binary     # produces ./spinuptui — move it onto your PATH
```

### Updating

The app tells you when a newer release exists — a gold `✦ vX.Y.Z` appears next
to the version in the header (and in the `?` About panel).

- **Homebrew:** `brew upgrade spinuptui` (the About panel shows the same
  command).
- **Package install:** `bun add -g spinuptui@latest --no-cache` (the About
  panel shows the same command). `--no-cache` matters: without it Bun can
  answer `@latest` from its cached copy of the registry, which right after a
  release may still name the previous version — the command reports success
  and installs nothing new. Don't use `bun update -g` either — while spinuptui
  was pre-1.0, it recorded a caret range (e.g. `^0.22.2`) that excludes every
  later minor release, so `update -g` reports success but silently doesn't
  update.
- **Source checkout:** press **`u`** in the About panel to update in place
  (`git pull --ff-only`; refuses if you have uncommitted changes, and never
  merges/rebases). It can't hot-reload the already-running process, so it tells
  you plainly when to restart — press `q`, then relaunch `spinuptui`. **If the
  update changed dependencies, it tells you to run `bun install` too** before
  restarting. `git pull` by hand works the same way — the global `spinuptui`
  symlink picks up the new code immediately. A standalone binary needs a fresh
  `bun run build:binary` either way.

#### CLI subcommands

```
spinuptui            Launch the dashboard
spinuptui login      Set or update your saved API token
spinuptui where      Show the config path and which source the token came from
spinuptui ssh <domain> [--server <name>]  Print SSH access info for a site
                     as JSON (resolves the
                     site's server, builds its SSH target, and runs a live
                     connectivity probe — for external tooling, e.g. an
                     incident-diagnostics agent handed only a domain)
spinuptui ssh-exec <domain> [--server <name>] -- <command>  Resolve the
                     domain's SSH target and
                     run <command> on it, but only if the command is
                     read-only — anything matching a write/restart/destructive
                     pattern (plugin/theme changes, DB writes, service
                     restarts, file redirection to a real path, etc.) is
                     denied instead of run. Prints JSON: on success,
                     {ok:true, exitCode, stdout, stderr, ...}; on denial,
                     {ok:false, reason:"command_denied", message}. Every
                     attempt (allowed, denied, or unresolved) is appended to
                     <config dir>/logs/ssh-exec-audit.jsonl. Quote <command>
                     as one shell argument if it needs pipes or redirects.
spinuptui siblings <domain> [--server <name>] [--probe]  Print every site
                     sharing a server with this one, as JSON, with the
                     server's own details (IP, SSH port, size, Ubuntu
                     version). Each entry carries its site user and SSH
                     target, whether it's WordPress, its PHP version, whether
                     page cache is on, whether it's the server's vanity host
                     (isVanity), whether SpinupTUI registered Uptime Kuma
                     monitors for it (monitored), and whether it's the domain
                     you asked about (isQuery). The vanity host sorts first,
                     then the queried site, then the rest alphabetically.
                     --probe additionally SSHes into each site user and
                     reports ssh:"ok" | "permission_denied" |
                     "connection_failed" | "ssh_error", which answers "whose
                     logs can I actually read on this box" in one call.
                     Written for whole-server symptoms: a vanity host's
                     ?healthz trips on the load of whichever co-tenant is
                     busy, and site isolation means the vanity user can't see
                     it.
spinuptui incidents <domain> | --all [--hours N]  Print Uptime Kuma down/up
                     incidents as JSON, scoped to sites SpinupTUI manages
                     monitoring for (config.json's kumaMonitors) — --all
                     sweeps every such site in one Kuma connection, --hours
                     sets the lookback window (default 24)
spinuptui inspect deploy <domain> [--after <time>] [--server <name>]
                     Read Git settings and recent deployment events as JSON.
spinuptui inspect stack <domain> [--server <name>]
                     Read installed WordPress versions and check for updates as JSON.
spinuptui inspect backup <domain> [--server <name>]
                     Read backup settings and recent archive receipts as JSON.
spinuptui pull files <domain> [path] [--url <local url>] [--server <name>]
                     [--json]
                     Set up a new local working copy of a site: `git clone` for
                     git-deployed sites, `rsync` over SSH otherwise (excluding
                     uploads and the caching drop-ins), `composer install` for
                     Bedrock/Radicle, then link it. Read-only on production.
                     Refuses a path that exists and isn't empty, and refuses a
                     site that already has a local copy rather than re-syncing
                     over your work. With exactly one `localRoots` entry
                     configured the path is optional (defaults to
                     `<that root>/<domain>`); with several, it's required,
                     since which root a site belongs in isn't knowable. Note
                     the rsync path copies the site's real `wp-config.php` —
                     production credentials and all — so point its DB settings
                     at your local database before `pull db` (the command says
                     so on success, and again if the import is denied). A
                     Bedrock/Radicle clone lands without its `.env` — which is
                     where its DB credentials live and is deliberately not in
                     the repo — and says so the same way. `--server <name>`
                     picks one site when a domain exists on more than one
                     server; the ambiguity message lists the candidates.
spinuptui pull db <domain> [--url <local url>] [--server <name>] --yes [--json]
                     Import production's database into the already-linked local
                     copy, rewriting production URLs to the local URL, after
                     dumping the current local database as a backup. This
                     **overwrites your local database**, so it's gated twice:
                     `"localSync": true` must be set in the config (or
                     `SPINUPWP_LOCAL_SYNC=1`) *and* `--yes` passed on the
                     invocation. Both are checked before any network call.
                     `--url` doubles as "set the local URL, then sync".
spinuptui --version  Print the version
spinuptui --help     Show help
```

`--server <name>` works on every domain-addressed subcommand (`ssh`,
`ssh-exec`, `pull files`, `pull db`). A domain can legitimately exist on more
than one server — a clone-wizard destination, a staging twin — and without it
those commands could only report the ambiguity, not resolve it. It matches the
full server name or its first label (`web1` for `web1.example.com`), and the
ambiguity message lists the candidates to pick from.

Both `pull` commands write human-readable progress to **stderr** and their
result to **stdout** — with `--json`, a single result object (`{ok:true, …}` or
`{ok:false, reason, message, remedy}`), and the exit code mirrors `ok`. That
keeps stdout parseable for an agent while a person watching a ten-minute rsync
can still see it isn't hung. Failures carry a machine-readable `reason`
(`site_not_found`, `multiple_matches`, `already_linked`, `dest_not_empty`,
`ambiguous_dest`, `not_linked`, `missing_env`, `local_sync_disabled`,
`not_confirmed`, …) and, where there's a
clear next step, a `remedy` naming the exact command to run.

## Configuration

The token is resolved in this order (first match wins):

1. **`SPINUPWP_ACCESS_TOKEN`** environment variable. Bun automatically loads a
   `.env` file from the working directory, so a project-local `.env` works:
   ```sh
   # .env
   SPINUPWP_ACCESS_TOKEN=your-token-here
   ```
2. **`~/.config/spinupwp-tui/config.json`** — written by the onboarding wizard.
   Respects `XDG_CONFIG_HOME`.

To reconfigure, delete the config file (the path is shown on the onboarding
screen) and relaunch, or set the environment variable.

More than one SpinupWP account? Add the others in-app with `A`. Each keeps its own token and account settings; see [docs/multiple-accounts.md](docs/multiple-accounts.md).

### Optional settings

These can be set in `config.json` or via an environment variable:

- **`accountSlug`** / `SPINUPWP_ACCOUNT_SLUG` — your SpinupWP account/team slug
  (the first path segment in a SpinupWP URL, e.g. `acme-agency` in
  `https://spinupwp.app/acme-agency/servers/12345`). The API
  doesn't expose it, so it's needed for the `w` deep links into the web app.
  You don't have to set it by hand: first-run setup asks for it (optional), and
  `w` asks the first time it's needed, then saves it to the current account.
- **`sshUser`** / `SPINUPWP_SSH_USER` — override the SSH user for the health view
  and stack probes (see "Server health" below).
- **`localSync`** / `SPINUPWP_LOCAL_SYNC` — opt-in for the **Pull production →
  local** DB sync (`p`); off by default because it overwrites your local database.
  You don't need to set this by hand: pressing `p` on a WordPress site while
  it's off opens an in-app "Enable local sync?" prompt that flips and saves it
  for you — press `p` again afterward to actually pull. Setting it directly is
  still supported for scripted/first-run setups.
  **Prefer `"localSync": true` in `config.json`** — it's read from a fixed path
  (`~/.config/spinupwp-tui/config.json`) so it applies wherever you launch `spinuptui`
  from. The environment variable works too, but note a `.env` is only loaded when
  you launch from the directory that contains it (Bun reads `.env` from the current
  working directory, not from where the installed command lives) — so a repo or
  project `.env` won't take effect for the globally-installed `spinuptui` run from
  elsewhere. For a persistent, location-independent setting, use `config.json`.

- **`uptimeKuma`** / `SPINUP_KUMA_URL` + `SPINUP_KUMA_USERNAME` +
  `SPINUP_KUMA_PASSWORD` — an Uptime Kuma connection for the monitoring
  features. Easiest path: press `m` on any site and connect in-app (creds are
  verified by logging in, then stored in `config.json`, chmod 600, alongside a
  login token so 2FA is only asked once). The env trio exists for
  externally-managed setups and is read-only in the UI.

## Keybindings

| Key | Action |
| --- | --- |
| `1`…`7` | Switch tabs: Dashboard · Servers · Stacks · Search · Events · Modules · Reports |
| `↑`/`↓` or `j`/`k` | Move selection |
| `Enter` / `→` | Drill in (server → its sites) |
| `←` / `Esc` | Go back / collapse |
| `Tab` | Switch focus between columns |
| `g` / `G` | Jump to top / bottom |
| `o` | Open the selected site in your browser |
| `s` | Open a terminal and SSH into the selected site |
| `d` | Download a production DB backup into the linked copy (Servers / Search; WordPress + linked) |
| `p` | Pull the production DB into the linked copy — overwrites local; opt-in via `localSync` (Servers / Search) |
| `m` | Production media fallback: serve missing-locally images from production (Servers / Search; WordPress + linked) |
| `L` | Link / edit a site's local working copy — on an unlinked site, `e` enters a path by hand and `c` clones one from production |
| `t` / `v` | Open the linked copy in a terminal / its local URL in your browser |
| `n` | DNS migration view for a site — its records + TTLs (`⏎` edits a TTL; `p` repoints the record; `a` shows the whole server) |
| `N` | DNS migration view for the whole server |
| `h` | Live server health (CPU/mem/disk over SSH) |
| `e` | List a site's installed plugins & themes over SSH — version + updates (Servers / Search) |
| `f` | Identify a site's stack via SSH (Servers / Search) — same action as Stacks' `d`/`D` below |
| `d` | Identify a site's stack via SSH (Stacks tab only — `d` is DB backup in Servers/Search, above) |
| `D` | Identify every site in the selected stack (Stacks tab) |
| `S` | Auto-discover & batch-link local copies (Stacks tab) |
| `f` | Report sites with no usable local copy (Stacks tab only — `f` identifies a site's stack in Servers/Search, above) |
| `u` | Update a site: PHP version (needs a Read/Write token) or WordPress core (over SSH) (Servers / Stacks / Search) |
| `H` | Enable / disable HTTPS on a site (Servers / Stacks / Search; needs a Read/Write token) |
| `P` | Purge a site's page cache + object cache (Servers / Stacks / Search; needs a Read/Write token) |
| `M` | Site/server monitoring — a two-pane browser of this site's Uptime Kuma monitors (capital, since lowercase `m` is media fallback in Servers/Search). Inside: `↑`/`↓` selects a monitor, `a` registers/recalibrates/repairs it (Front page and Cache bypass open a check-window picker), `x` removes Front page or Cache bypass, `o` opens the selected monitor in Kuma, `d` runs the site doctor, `n` shows/edits alert wiring, and vanity sites add `R`/`r` for page refresh/secret rotation (Servers / Stacks / Search) |
| `R` | Refresh a vanity page's HTML to the currently bundled version — no need to open `M` first. Shown under Vanity in the Servers tab's Control strip and Search's Actions list, for the one site per server whose domain is the server's own hostname |
| `a` | Server actions: reboot / restart a service (Servers / Search; needs a Read/Write token) |
| `c` | Create a new server (Servers tab; needs a Read/Write token) |
| `V` | Add a vanity site at the server's own hostname — DNS + site + HTTPS + SSH-key handoff (Servers tab; offered when no hostname site exists; needs a Read/Write token) |
| `C` | Clone a server's sites to a new/existing destination (Servers tab; needs a Read/Write token + sudo) |
| `S` | Connect sudo on a server for privileged writes — optionally remembered in the macOS Keychain (Servers tab) |
| `K` | Grant / revoke an SSH key on a site, or every site on the server (Servers / Search; needs sudo connected) |
| `F` | Samurai: set the site up for nginx rules, or re-check its setup (Servers / Search; needs sudo connected for the first run) |
| `f` / `u` | On an nginx to-do with a fix: review and apply it with Samurai (setting its site up first if needed) · roll back a fix Samurai applied (Reports tab, To-dos) |
| `w` | Open the selected server/site in the SpinupWP web app |
| `/` | Jump to global search |
| `A` | Accounts — switch, add, rename, or remove SpinupWP accounts (from anywhere) |
| `⏎` / `s` | Set up the selected module — Beacon opens its guided Telegram setup, Scheduler its install plan, Sentinel its setup (Modules tab) |
| `t` | Send a test page through Beacon, or preview Sentinel's digest (Modules tab) |
| `p` | Pause Sentinel for 2 hours, or resume it (Modules tab, Sentinel) |
| `l` | Beacon's listener: install it so the pager answers `/jobs`, see whether it's running, or remove it (Modules tab, Beacon) |
| `f` | Your SpinupTUI folder: where jobs and reports live, and sharing it across machines (Modules tab, Scheduler) |
| `h` | Station heartbeat: set up the Uptime Kuma push monitor, see the last ping, test or remove it (Modules tab, Scheduler) |
| `Tab` / `⏎` | Reports tab: switch between reports and to-dos · read a report, or jump to a to-do's newest report |
| `a` | Talk the selected to-do over with Claude: a session named `Samurai (T-n): …` that you open in the Claude app (Reports tab, To-dos) |
| `p` | Choose whether those Claude sessions ask before every step, or investigate on their own and ask only before a change (Reports tab, To-dos) |
| `d` / `w` / `s` / `c` / `r` | Mark the selected to-do done, won't fix (with the reason Sentinel reads), snoozed to a date, add a comment, or reopen it (Reports tab, To-dos) |
| `r` | Refresh data from the API (on the Reports tab: reload the reports, or reopen a to-do) |
| `i` | Explain the current screen (what each pane and key does) |
| `?` | Toggle the help overlay |
| `q` / `Ctrl+C` | Quit |

In the **Search** tab the box keeps keyboard focus while you type. Press **Tab**
(or **→**) to hand focus to the selected result's **action menu** — `o` / `w` /
`u` / `h` then act on that server or site — and **←** / **Esc** to return to the
search box.

## Server health (SSH)

`h` on a server opens a real-time SSH view — CPU, load, memory/swap, disk, top
processes — read-only, using your local SSH keys. Full details:
[docs/server-health.md](docs/server-health.md).

## Stack detection

The **Stacks** tab (`3`) classifies every site as Standard WP, Bedrock, Radicle,
or Non-WP from API data alone (Radicle needs a probe to surface — see below),
then lets you SSH-probe (`d` / `D`) for a precise ID (WHMCS, Laravel, Static
HTML, WordPress version) that overrides a mislabeled guess. Full details:
[docs/stack-detection.md](docs/stack-detection.md).

## Installed plugins & themes

`e` on a site (Servers / Search tabs) lists its real `wp plugin`/`theme list` over SSH —
status, version, and available updates — the detail the API only gives as bare
counts. Read-only, works on Bedrock and misclassified sites too. Full details:
[docs/plugins-themes.md](docs/plugins-themes.md).

## Upgrading PHP

`u` on a site picks a new PHP version and applies it (`PUT /sites/{id}/php`),
tracking the event to completion in the background. Needs a Read/Write token.
Full details: [docs/php-upgrade.md](docs/php-upgrade.md).

## Server actions

`a` on a server reboots it or restarts a service (Nginx/PHP-FPM/MySQL/Redis),
shows *why* a reboot is pending (the actual OS packages, read over SSH), and for
a pending SpinupWP platform upgrade — which the API can't act on — offers `w` to
jump straight to it in the SpinupWP web app. Needs a Read/Write token. Full
details: [docs/server-actions.md](docs/server-actions.md).

## Site monitoring

`m` on a site opens a full-screen two-pane monitor browser — health,
front-page fingerprint, an opt-in cache-bypass check, and (vanity/server
sites) load/Redis/PHP-fatal sentinels, each with live status, an in-context
explanation, and a single action key to register/recalibrate/remove it —
plus a cache/outage doctor and Kuma alert wiring, all against your own
Uptime Kuma instance. Full details:
[docs/site-monitoring.md](docs/site-monitoring.md) ·
[docs/uptime-kuma.md](docs/uptime-kuma.md).

## Creating & connecting servers

`c` on the Servers tab provisions a new server (priced from the provider
catalog); `V` connects any server with no hostname site end-to-end — DNS, a
placeholder site, HTTPS, and an SSH-key handoff. Needs a Read/Write token. Full
details: [docs/creating-connecting-servers.md](docs/creating-connecting-servers.md).

## Privileged writes over SSH (sudo & SSH keys)

The API can't manage SSH keys or sudo users, so SpinupTUI does it directly:
`S` connects sudo on a server (optionally remembered in the macOS Keychain),
then `K` grants or revokes an SSH key on one site or the whole server. Full
details: [docs/privileged-ssh-writes.md](docs/privileged-ssh-writes.md).

## Cloning a server

`C` on a server opens a guided wizard that plans, sizes, and clones one or more
sites (Standard WP, Bedrock, or files-only) to a new or existing destination
over SSH, verifies each clone, and only repoints DNS when you approve it — all
in the background. Needs a Read/Write token + sudo on both ends. Full details:
[docs/cloning-a-server.md](docs/cloning-a-server.md) ·
[how it works](docs/clone-wizard-explained.md).

## Local working copies

`L` on a site links its local checkout (path + local URL); `t`/`v` open it. The
Stacks tab can auto-discover copies (`S`) and report sites still missing one
(`f`); linked copies show their local git drift. Full details:
[docs/local-working-copies.md](docs/local-working-copies.md).

## Database backup & sync

On a linked WordPress site (Servers or Search tab), `d` downloads a gzipped
production DB backup into `sql/`; `p` (opt-in via `localSync`) pulls production
into your **local** database, backing it up first and rewriting URLs. Works
with Standard WP, Bedrock, and Radicle. Full details:
[docs/database-backup-sync.md](docs/database-backup-sync.md).

## Production media fallback

`m` on a linked WordPress site drops a small mu-plugin that serves any
missing-locally upload straight from production — no file copying, works on
any local stack. Full details:
[docs/production-media-fallback.md](docs/production-media-fallback.md).

## DNS hosts, access & editing

`n` (site) / `N` (server) show only a site's own hosting records — never
MX/TXT/other zone records — with TTLs and edit access. `⏎` edits a TTL, `p`
repoints a record to another of your servers (AWS Route 53 / Cloudflare). Full
details: [docs/dns-access-editing.md](docs/dns-access-editing.md).

## Development

```sh
bun run dev          # run from source
bun run typecheck    # tsc --noEmit
```

### Dev Mode (demos with fake data)

```sh
SPINUP_DEV_MODE=1 bun run dev
```

Boots straight into the dashboard against an in-memory example fleet (12
servers, ~80 sites — a deterministic mix of Standard WP, Bedrock, and non-WP
sites, EOL Ubuntu/PHP versions, and pending updates) — no API token, no network
calls, nothing that can touch a real account. A purple **`DEV MODE`** badge in
the header makes it unmistakable. Every write action (PHP upgrade, HTTPS
toggle, purge cache, reboot, create a server/site) works against the fake data
and shows the same in-progress/toast behavior as the real thing, so it's
useful for screenshots (the ones above were generated this way), walkthroughs,
and UI work without a live account on hand. The clone wizard's SSH-based
file/DB pull is out of scope — it always talks to real servers over SSH,
independent of the API client.

The fixture fleet lives in `src/dev/fixtures.ts`; the fake client it's served
through is `src/dev/mockClient.ts`.

### Project layout

```
src/
  index.tsx          entry — boots OpenTUI, routes onboarding vs app
  config.ts          token resolution + persistence
  api/
    client.ts        typed fetch client (reads + writes, errors, validation)
    types.ts         Server / Site / Event types
  dev/               Dev Mode: fake fleet + client (SPINUP_DEV_MODE, see above)
  lib/               formatting, theme, open-in-browser, SSH helpers
    stack.ts         Tier-1 stack classification + effective (probe-aware) bucket
    probe.ts         Tier-2 SSH stack probe (WHMCS / Bedrock / Laravel / WP / …)
    stackCache.ts    disk-backed probe cache (hydrate on start, write-through)
    phpEol.ts        PHP EOL dates + the version set offered by the upgrade picker
    ubuntuEol.ts     Ubuntu LTS EOL dates (same embedded+refresh pattern as phpEol.ts)
  ui/
    App.tsx          shell: splash gating, key routing, layout
    store.tsx        React-context data store
    Splash / Onboarding / Header / StatusBar / Help
    List.tsx         generic windowed keyboard list
    Details.tsx      shared server/site detail panels
    views/           Dashboard, Browser, Stacks, Search, Events, Health, PhpUpgrade
```

## License

MIT — see [LICENSE](LICENSE).
