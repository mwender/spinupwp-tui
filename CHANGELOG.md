# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

From 1.0.0, the public surface (CLI subcommands/flags, config file location and
format, and token-resolution behavior) changes incompatibly only in a major
version; such changes are called out here.

## [Unreleased]

## [1.4.0-alpha.6] - 2027-01-01

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **Urgent to-dos.** Sentinel can mark a to-do urgent, when waiting a day could cause real harm, and the Reports tab puts its site first. Earlier to-dos titled "URGENT: …" count too. `spinuptui todos` says which are urgent.

### Changed
- **The Reports tab starts with a site, not a list of everything.** Pick a site or server (the worst are first, and `/` finds one by name), then one of its jobs, grouped into urgent, what Samurai can fix, your call, and by hand. A job's screen says what's wrong, what the fix does and what you can do, with the main action already selected. `⏎` goes in and `esc` comes back. It replaces the two side-by-side lists and their `Tab`, `v`, `t` and `x` keys.
- **Sentinel's own notes are out of your way.** Its `sentinel` and `watch` to-dos, which don't wait on you, have their own row at the bottom of the tab and aren't counted in a site's open to-dos.
- **Sentinel writes shorter to-do titles,** in plain words and without repeating the site's name.
- **Samurai can be set up on sites with hand-written nginx files.** Setup used to refuse sites managed by one particular deploy tool. Samurai still writes only its own `server/samurai.conf`.

### Fixed
- **Scrolling fast in the Reports tab no longer drops key presses.**

## [1.4.0-alpha.5] - 2026-12-02

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **Samurai: apply an nginx to-do's fix (`f` in the Reports tab, or `spinuptui samurai propose`/`apply`).** Samurai shows the exact rule it would add to the site's `server/samurai.conf` and the checks it will make, applies exactly that on `y` through the gate (`nginx -t`, then reload), and checks the site from outside: each blocked path answers as the rule says, and the home page as before. A failed check puts the previous file back by itself and pages you. The to-do is marked done with the proposal recorded on it; `u` (or `samurai rollback`) takes the rule out again. Rules come only from four reviewed templates (deny-paths, gone-paths, block-user-agent, cloudflare-real-ip), and Samurai refuses any that would catch pages WordPress needs, search engines, monitors or browsers. See [docs/samurai.md](docs/samurai.md).
- **Samurai setup (`F` on a site, `f` on an nginx to-do, or `spinuptui samurai setup <domain>`).** Sets a site up for those fixes. Setup installs a small root-owned gate on the server through your sudo connection, registers the site so the gate may write only its own `server/samurai.conf`, makes this machine's deploy key, copies the site's nginx config here, and proves the path by pushing an empty rules file through `nginx -t` and checking the site from outside. Every step and every path it writes is shown before it runs. See [docs/samurai.md](docs/samurai.md).
- **Samurai is a module.** It has its own card on the Modules tab and in `spinuptui modules`: the sites set up for it, the fixes in place, and how the last proposal went.
- **Choose whether to-do sessions ask before every step (`p` on the Reports tab's To-dos).** "Claude asks: every step" is the default, as before. Switch to "Claude asks: before changes" and a session started with `a` investigates without a prompt for each command, and still asks you in the conversation before it changes a server, a monitor, DNS or a site. It applies to the next session you start or resume, and replaces editing `sessionPermissionMode` in `config.json` by hand.

### Fixed
- **A to-do session that can't log in no longer looks started.** When Claude Code had no usable login, the session sat idle with "Login expired", never reached the Claude app, and `a` still reported it as started (or, pressed again, as running). SpinupTUI now spots that error, stops the session and says what to check; pressing `a` again starts a fresh one rather than resuming the stuck one.

## [1.4.0-alpha.4] - 2026-11-17

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **Tab completion for zsh, bash and fish (`spinuptui completion <shell>`).** Tab completes commands, subcommands and flags, the fixed values flags take, and the things SpinupTUI can look up: site domains and server names, Scheduler job ids and sources, Beacon channels, to-dos and Sentinel incidents. `spinuptui sch<Tab>` becomes `spinuptui scheduler`, and `scheduler cancel <Tab>` lists your jobs. For a Bun install it's one line in your shell's rc file; Homebrew will install it for you from the stable 1.4.0. See [docs/shell-completion.md](docs/shell-completion.md).

### Changed
- **An unknown command is an error, not the dashboard.** `spinuptui shedule` used to open the dashboard; it now says the command is unknown, suggests `scheduler`, and exits 1. A script or shell rc file calling a command this version doesn't have fails at once instead of looking hung.
- **`spinuptui -h` lists every module subcommand, including `scheduler cancel`.** The help and completion now come from one table of commands, so a subcommand can't appear in one and not the other; tests check that table against each module's own usage text.

## [1.4.0-alpha.3] - 2026-11-13

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **Talk a to-do over with Claude (`a` on the Reports tab, or `spinuptui todos session <id>`).** It starts a Claude Code session for that to-do, named `Samurai (T-12): <title>`, that you open from the Claude app on any device. The session reads the to-do's reports first and says what it would do; it changes nothing until you agree, and records what it finds on the to-do signed as Claude. Pressing `a` again brings back the same conversation. See [docs/sentinel.md](docs/sentinel.md#talk-a-to-do-over-with-claude).
- **Idle to-do sessions stop themselves.** Sentinel's tick stops one after 30 idle minutes once its to-do is closed, or a day while it's open, and the session says so when it closes its to-do. The conversation is kept for `a` to resume. A closed to-do's git worktree is removed once its work is on main, and kept otherwise.

### Changed
- **Sentinel's agent knows more without a playbook of its own.** Every site on the server is in scope for a diagnosis, whoever it belongs to, read-only, and the prompt explains SpinupWP's layout: where files and logs live, and which wp-cli commands work.
- **Sentinel keeps log excerpts and `.env` files out of git.** Its folder gets a `.gitignore` for them, so pulled logs and credentials stay on the machine when the folder is shared.
- **The docs say how to keep your own playbook** (`AGENTS.md`, plus a `notes/` folder) in Sentinel's folder, next to the reports.

## [1.4.0-alpha.2] - 2026-11-13

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **A Reports tab (`7`) for Sentinel's reports and the to-dos they leave you.** The reports list shows every report, newest first, with its summary and how many of its to-dos are still open, and `⏎` reads one without leaving the app. The to-do list groups items by fleet, server and site, and marks them done, won't fix, snoozed or commented with one key each, the same changes `spinuptui todos` makes. A site's details show its open to-dos, and `⏎` there opens the tab filtered to that site. See [docs/sentinel.md](docs/sentinel.md#what-the-reports-tell-you-to-do).
- **Every report opens with two plain lines: the problem, and the fix.** Each is a sentence or two for someone who reads nothing else, and the detail follows below. The page that announces a report leads with them, and the Reports tab shows them in its list and preview. An update restates both as things stand after it.
- **`spinuptui todos … --as claude` signs a change as a Claude session.** Sentinel reads those notes as another agent's findings, not as your decision, so a session can record what it found without speaking for you. A Claude-signed change can comment, mark done or reopen; won't fix and snooze stay yours.

### Changed
- **`spinuptui todos snooze` refuses a date that has already passed.**
- **New PHP-fatal monitors wait two minutes for a heartbeat, not one.** The checker beats every minute, but its beat could land a fraction of a second after Uptime Kuma's own check, so a beat that was only late counted as missed, and a few in a row paged. A fatal still pages straight away, because the checker reports it. Only a checker that stops running altogether is noticed later, after about four minutes. Monitors you already have keep their settings; to change one, set its Heartbeat Interval to 120 in Uptime Kuma.

## [1.4.0-alpha.1] - 2026-11-11

A pre-release on npm's `next` tag; `@latest` and Homebrew stay on 1.3.0.

### Added
- **Sentinel keeps a list of what its reports tell you to do.** Each recommendation becomes a to-do with an ID, a kind, a scope and a state, and the agent sees the list before every diagnosis: it refers to items by ID instead of repeating them, stops recommending what you've marked won't fix, and reopens a fix that didn't hold. `spinuptui todos` lists them and marks them done, won't fix or snoozed, and the digest says what's open. It's kept as an append-only log in your SpinupTUI folder that merges cleanly between machines. See [docs/sentinel.md](docs/sentinel.md#what-the-reports-tell-you-to-do).

### Changed
- **A repeat within 6 hours is now called an update**, in the digest's counts, `/incidents` and the docs: it's an update to the report you already have, and "follow-up" stays Scheduler's word for a check that runs later. Nothing about how repeats are handled has changed.

## [1.3.0] - 2026-11-10

**Modules: the parts of SpinupTUI that keep working after you close it.** The Modules tab (`6`) and `spinuptui modules` show each one's status on this machine and set it up from the same place. Three ship in this release, and each builds on the one before: **Beacon** pages you, **Scheduler** runs follow-ups on a clock, and **Sentinel** watches the fleet, works out what broke, and writes it up. Turning on Scheduler makes a machine a *station*, so put it on one that stays awake. They've been in pre-release on npm's `next` tag since 1.2.0-alpha.1; this rolls up 1.3.0-alpha.1 to alpha.9.

### Added
- **Beacon: `spinuptui beacon send` pages you on Telegram.** One command any script, cron job or agent can use instead of its own `curl` to the Telegram API. Long messages are split into numbered parts instead of rejected, sends are retried and logged, and exit codes tell a caller what happened (`0` delivered, `1` not configured, `2` failed). `spinuptui beacon setup` walks you through making a bot with @BotFather and finds your chat by itself, and saves nothing until a test message has arrived. See [docs/beacon.md](docs/beacon.md).
- **The pager answers back.** With Beacon's listener on (`l` on the Beacon card, or `spinuptui beacon listener install`), send `/jobs` to your bot for the station's jobs, soonest expiry first, with an **Extend 1 year** button on recurring jobs about to expire, and **Run again** on failed or blocked ones. It answers only your own private chat. See [docs/beacon.md](docs/beacon.md#let-the-pager-answer-you).
- **Team boards.** A Basecamp message board for your own team's record, where Sentinel posts its reports. `spinuptui beacon setup basecamp` (or `b` in Sentinel's setup) finds the Basecamp CLI, shows which account reports will post as and recommends a separate user, lists your projects and the people in the one you pick, and can post a test message first. `beacon add basecamp` does the same for scripts. A board is never paged.
- **Scheduler: follow-ups that run themselves.** Queue "check this tomorrow at 8" (`spinuptui scheduler add …`) and the station runs it, writes a report, and sends you the result through Beacon. A job can be a SpinupTUI command, a script, or a prompt for an agent CLI (Claude Code or Codex, read-only by default), once or recurring, and every job carries an expiry so a forgotten one stops by itself. `list`, `show`, `run`, `cancel`, `extend` and `validate` round it out, and a job that couldn't do its work reports `blocked` instead of `ok`. See [docs/scheduler.md](docs/scheduler.md).
- **One LaunchAgent for everything.** `spinuptui scheduler install --plan|--apply`, or `⏎` on the Scheduler card, installs a tick at login and every five minutes, with the PATH a bare launchd environment lacks, and doesn't report success until a tick has run. It's the clock every module's recurring work runs on.
- **Your SpinupTUI folder.** Jobs and reports live in `~/SpinupTUI/`, which explains itself in a `README.md`. `spinuptui home sync` (or `f`) shares it through a private git repository, so you can queue a job from any machine with a commit and read reports anywhere; only one station runs a repository's jobs.
- **Station heartbeat.** Every tick pings an Uptime Kuma push monitor you run somewhere else, so a station that stops, or can't page you, is noticed from outside. `h` on the Scheduler card, or `spinuptui scheduler heartbeat setup`, creates the monitor if SpinupTUI has your Kuma login. See [docs/scheduler.md](docs/scheduler.md#know-when-the-station-itself-stops).
- **Sentinel: know why, not just that it's down.** Every 5 minutes it checks Uptime Kuma, groups what went down by server, pages you, and writes it up: the evidence on its own, or a full diagnosis if you bring an agent CLI. The agent reads servers only through `ssh-exec` and can't post anything; Sentinel saves the report, posts it to your team board, and pages a one-line summary naming the site the diagnosis blamed. A repeat within 6 hours gets a follow-up on the same report instead of a new one. A lapsed agent login delays work instead of losing it. Set it up from the Modules tab, or `spinuptui sentinel setup`; `spinuptui sentinel attach` adopts an existing Kuma's monitors without changing anything in Kuma. See [docs/sentinel.md](docs/sentinel.md).
- **A morning digest that only speaks up about what's new.** Sentinel's 08:00 message covers station health, the last 24 hours, server updates and your expectation checks: a crawler that stopped arriving, a cache that stopped hitting, a box that latches under load. A flag is New on the day it trips, then Ongoing with its age, and the digest is silent unless something needs you. Preview it with `t` on the Sentinel card.
- **Choose how often Uptime Kuma checks a site.** In the monitoring overlay (`M`), `a` on the health check now opens a window picker (1m, 2m, 5m or 10m) before registering or repairing. Kuma's 1 minute is still the default. Picking a window for a site that's already monitored changes its monitor in place, so history and alert wiring survive, and your pick becomes the default for the next site you set up, the vanity wizard's included. A failed check is still retried every minute. The heartbeat crons keep their one-minute beat.

### Changed
- **Headless commands start about three times faster.** `beacon send`, `incidents`, `ssh-exec`, `scheduler` and the rest no longer load the dashboard's renderer before looking at their arguments, which matters for something started every five minutes.
- **`spinuptui incidents` output** gains `monitorId` on each event and a `failedMonitors` list, so a caller can tell "no events" from "couldn't read that monitor".

### Fixed
- **A reboot's Uptime Kuma maintenance window now ends by itself after 30 minutes.** It used to stay open until SpinupTUI deleted it when the reboot finished. Quitting the app mid-reboot, or a failed delete, left the server's monitors in Maintenance indefinitely, so they wouldn't alert. SpinupTUI still closes the window as soon as the reboot is done. Windows already left behind by earlier versions have to be deleted in Kuma (Maintenance page).

### Notes
- **Upgrading from a 1.3.0 alpha:** nothing to migrate. The modules keep their config and `~/SpinupTUI/`; installs from `@next` can move to `@latest` (`bun add -g spinuptui@latest --no-cache`) or Homebrew.
- Stations are macOS-only for now: Scheduler and Beacon's listener install LaunchAgents, and team boards rely on the Basecamp CLI's Keychain login. Over SSH, log the Basecamp CLI in on the Mac itself; see [docs/sentinel.md](docs/sentinel.md#who-reports-post-as).

## [1.2.2] - 2026-11-06

### Fixed
- **Uptime Kuma connects through proxies that block WebSockets, and says why when it can't.** SpinupTUI only ever tried a WebSocket, so a reverse proxy or CDN in front of Kuma that doesn't pass WebSocket upgrades failed the connection, even though Kuma also answers over HTTP long-polling. It now tries polling when the WebSocket fails. When both fail, the error gives each one's real reason (e.g. `Expected 101 status code (WebSocket); HTTP 404 (polling)`) instead of a bare `websocket error`.
- **`pull db` rewrites a `www.` site's URLs.** The rewrite started from the SpinupWP domain, so a site whose domain is `example.com` but whose WordPress home is `https://www.example.com` kept every `www.` URL pointing at production, while every step reported success. The pull now reads production's home URL over the same SSH connection as the export and rewrites it as well as the domain. A post-import hook's `SYNC_REMOTE_HOST` is now the home URL's host, and the new `SYNC_REMOTE_HOSTS` lists every host that was rewritten.
- **`pull db` rewrites URLs in plugin tables too.** wp-cli's `search-replace` only covers WordPress's core tables unless told otherwise, so Yoast's indexables (the local canonical and schema URLs), cache and log tables, and form entries kept production URLs. The rewrite now covers every table with the site's prefix.
- **The production media fallback (`m`) works when production runs a different stack.** It built production image URLs from the local copy's uploads path, so a Standard WP site converted to Bedrock locally pointed every missing image at `/app/uploads` on production, which 404s there, while the dialog reported it as on. The plugin (now v3) maps the local uploads path to production's, worked out from production's stack. The dialog shows the mapping when they differ, and its source line now names production's stack rather than the local one. Press `u` to update an installed plugin.

## [1.2.1] - 2026-10-27

### Fixed
- **WordPress versions no longer go stale.** The version shown for a site was read once, when the site was first identified, and never again, so sites updated outside SpinupTUI (auto-updates, wp-admin, deploys) kept showing the old version, and `r` didn't help. Versions older than a day are now re-checked in the background when the site list loads, one site at a time per server, stopping at a server's first failure so unattended SSH can't trip fail2ban. A reading that couldn't be refreshed shows its age in the Stacks list, and the Details pane always says when it was taken.
- **`w` opens the site or server you picked, not the SpinupWP dashboard.** Deep links need the account slug, which SpinupWP's API doesn't provide and first-run setup never asked for, so unless you had added `accountSlug` to `config.json` by hand, `w` quietly fell back to the dashboard. Now `w` asks for the slug the first time it needs it (pasting any dashboard URL works), saves it to the current account and opens the right page. First-run setup also asks for it, as an optional step after the token.

## [1.2.0] - 2026-10-21

### Added
- **Take a server's sites offline, and bring them back.** For a vulnerability you can't patch yet: `spinuptui offline <server>… --yes` (or **Take all sites offline** in the `a` menu) disables every site on the server through SpinupWP, so nginx stops answering for them and no request reaches PHP. Files, databases and certificates are untouched. `spinuptui online <server>… --yes` re-enables exactly the sites it took down, never one disabled for another reason, and a re-run finishes anything that failed. Without `--yes` both print the plan. One site at a time works too: `O` on a site, or `--site <domain>` on either command; the confirmation says how many other sites on its server stay up, since PHP is shared. Uptime Kuma monitors for those sites sit in a maintenance window until they're back, and offline servers are flagged `⏻ off` in the Servers list and on the Overview. See [docs/taking-sites-offline.md](docs/taking-sites-offline.md).

## [1.2.0-alpha.1] - 2026-10-17

A pre-release, published on npm's `next` tag (`bun add -g spinuptui@next --no-cache`). `@latest` and Homebrew stay on 1.1.2. The modules' stable release is 1.3.0, which will roll these notes up with the next modules; 1.2.0 shipped without them.

### Added
- **Beacon: `spinuptui beacon send` pages you on Telegram.** One command any script, cron job or agent can use instead of its own `curl` to the Telegram API. Messages go out as plain text with link previews off; anything over Telegram's 4096-character limit is split into numbered parts instead of being rejected; sends are retried (honoring Telegram's rate-limit hints) and logged. Exit codes tell a caller what happened: `0` delivered, `1` not configured (nothing attempted), `2` delivery failed. No Telegram bot yet? `spinuptui beacon setup` walks you through making one with @BotFather, checks the token, and finds your chat by itself once you message the bot. No digging for a chat ID. It saves nothing until a test message has arrived. Scripts can use `spinuptui beacon add telegram <name> --env-file <path>` instead. `beacon test`, `beacon status` and `beacon remove` round it out. See [docs/beacon.md](docs/beacon.md).
- **A Modules tab (`6`).** Everything SpinupTUI can keep doing after you close it, with its status on this machine and set up from the same place: select Beacon and press `⏎` for the guided Telegram setup, or `t` for a test page. Modules still on the way (Scheduler, Sentinel, Samurai) are listed as coming soon.
- **`spinuptui modules`** lists SpinupTUI's modules (the features that keep working after the TUI is closed) and their status. Beacon is the first; the module contract is in [docs/2026-10-16_beacon-and-module-contract-spec.md](docs/2026-10-16_beacon-and-module-contract-spec.md).

### Fixed
- **The update hint understands pre-releases.** Someone running a pre-release (say `1.2.0-alpha.1`) is now told when the matching stable release ships; before, the two counted as the same version.

## [1.1.2] - 2026-10-15

### Fixed
- **`spinuptui ssh-exec` no longer refuses a quoted `wp` command that ends in a flag.** `bash -c 'wp --info'` was denied because the closing quote landed on the flag and looked like an unfinished value.
- **Uptime Kuma connection errors now show the actual reason.** A long instance URL pushed the cause (TLS, DNS, proxy…) past the edge of the connect form, leaving just `Couldn't reach Uptime Kuma at https://…:`. The connect form's and the Alerts panel's error lines now wrap.

## [1.1.1] - 2026-10-01

### Changed
- **`spinuptui ssh-exec` allows `wp user list`, `wp user get` and `wp user list-caps`.** The read-only guard used to refuse everything under `wp user`, reads included, which got in the way of checking when an account was registered. Creating, deleting and changing users is still denied.

### Fixed
- **`spinuptui ssh-exec` no longer lets Redis writes through.** The read-only guard had no patterns for Redis, so `redis-cli CONFIG SET …`, `FLUSHALL`, `FLUSHDB`, `BGSAVE` and plain `SET`/`DEL` all ran as if they were diagnostics. `redis-cli` is now allowed only with a known read — `ping`, `info`, `dbsize`, `lastsave`, `config get`, `memory doctor|stats|usage`, `latency latest|history`, `slowlog get|len`, `client list|info` and a few key-inspection reads — and anything else is denied, including unrecognised options and a bare `redis-cli` fed from stdin. The denial message names the verb or option that was refused.
- **`spinuptui ssh-exec` no longer lets unlisted WP-CLI writes through.** The guard denied a dozen named WP-CLI writes and allowed every other command, so `wp transient delete`, `wp search-replace`, `wp eval`, `wp plugin uninstall`, `wp cron event run` and more ran as diagnostics. `wp` is now allowed only with a known read (`plugin list`, `option get`, `core version`, `cache type`, `cron event list`, `db size` and the like), and the `--exec`, `--require`, `--ssh` and `--http` flags are refused on any command. Two reads that used to pass are now denied: `wp config get` and `wp config list`, because they print the database password into the audit log.
- **The update command now actually updates.** The About panel (`?`) now suggests `bun add -g spinuptui@latest --no-cache`. Without `--no-cache`, Bun can answer `@latest` from its cached copy of npm's package list, which right after a release can still name the previous version, so the command reported success and left you where you were.

## [1.1.0] - 2026-09-30

### Added
- **Clones match the source's SpinupWP settings.** Creating a site through SpinupWP's API only switches page caching on or off, so a clone used to come out with SpinupWP's defaults for everything else. The wizard now matches the source's page cache duration and exclusions, the security toggles (PHP in uploads, `xmlrpc.php`, multisite subdirectory rewrites), its path redirects, and the WP cron interval (read from the site's crontab, since the API doesn't report it). Only what differs is changed, so a retry changes nothing, and nothing the clone already has is removed. The verify pane (`v`) lists what it matched, and anything that didn't take, with `w` to open the new site in SpinupWP.
- **Clones point out basic auth.** SpinupWP never reveals a site's basic-auth password, so a password-protected source can't be copied as-is. The verify pane says so and `w` opens the new site to set it.
- **`spinuptui siblings <domain>` — who else is on this server.** Prints every site sharing a server with the one you name, as JSON, along with the server's own IP, SSH port, size and Ubuntu version. Each site says whether it's the server's vanity host, whether it's WordPress, what PHP it runs, whether page cache is on, and whether SpinupTUI set Uptime Kuma monitors up for it. This is for the case where a symptom belongs to the whole box rather than to one site: a vanity host's `?healthz` trips on whatever load the busiest co-tenant is making, and site isolation means the vanity site's own user can't see any of it — so the first question is always "who else lives here". `--probe` also SSHes into each site user and reports which ones this device's key is accepted for, which is the same question as "whose logs can I read". A site that comes back `permission_denied` is one key grant (`K` in the Browser view) away from being readable.

### Changed
- **Clones put the deploy script back themselves.** SpinupWP clears a deploy script set when a site is created, and until now you had to paste it back into the new site's Git settings. SpinupWP's API can now update a site's Git settings, so the clone wizard sets the source's script again once the site is done, and fixes push-to-deploy the same way if it came out different. The verify pane (`v`) says when it did. The `g` copy-and-open fallback only appears if the script still doesn't stick. A clone that finishes within about two minutes of creating the site waits out the rest first, since an earlier write would be cleared along with the original.

### Fixed
- **`spinuptui ssh` reports a hung connection as `connection_failed`.** When the connectivity probe ran past its 15-second limit, it came back as an unexplained `ssh_error` with the kill signal's exit code. It now says the connection didn't finish in time.

### Notes
- **Backups don't carry over to a clone yet.** SpinupWP stores backups per domain, so a clone backing up before DNS moves would write into the production site's folder. Switch backups on for the new site after cutover; having the wizard do it at the cutover step is planned.

## [1.0.0] - 2026-09-24

### Added
- **Install with Homebrew.** `brew install mwender/tap/spinuptui` installs SpinupTUI along with Bun, and `brew upgrade spinuptui` updates it. The About panel (`?`) recognizes a Homebrew install and shows `brew upgrade spinuptui` as its update command instead of the Bun one.
- **API headroom in the header.** The top bar now shows how many SpinupWP API requests are left in the current minute (`API 52/60`). It stays dim while there's plenty, turns amber once three-quarters of the minute's budget is spent, and red when SpinupTUI starts spacing out requests to avoid hitting the limit, so a slow moment has a visible reason. It refills on its own when the minute rolls over.
- **Clone Radicle sites.** The clone wizard now clones git-deployed Radicle sites properly. Uploads come across from `content/uploads`, and after the database import the site's own deploy script runs on the new server, so the front-end is built (`npm ci`, `npm run build`, Acorn caches) the way a normal deploy would. Before creating anything, the wizard stops if the Radicle site has no deploy script, or if its script needs Node and the destination server doesn't have it. SpinupWP servers don't come with Node, so install it on the destination first.
- **Clones keep your cron jobs.** Lines you added to a site's crontab (a feed import, a report, an Acorn or Laravel command) are copied to the clone under a `# Carried over from …` comment. Lines you commented out are copied as they are, SpinupWP's own WordPress cron entry is left to SpinupWP, and a retry never adds a line twice. The verify pane (`v`) says how many lines came across.

### Changed
- **Clones match the source's page cache and push-to-deploy** instead of using fixed defaults, and send the source's own deploy script.

### Fixed
- **Plugins & themes (`e`) no longer shows an empty list on sites with noisy plugins.** Some plugins print PHP notices into wp-cli's output, sometimes on the same line as the plugin list, and the view read that as "no plugins installed". The list is now found wherever it sits in the output, and if wp-cli returns no list at all the view says so, with the first line of what it printed, instead of showing zero plugins. The WordPress core update check uses the same parsing.

### Notes
- **SpinupWP clears a deploy script set through its API** a minute or two after the site is created, and there's no API call to set it afterwards. After a clone, the wizard checks the new site; if the script is gone, the roster marks the site and the verify pane offers `g`, which copies the source's script and opens the new site's Git settings so you can paste it back. The same check flags a push-to-deploy setting that didn't carry over.

## [0.28.0] - 2026-09-23

### Added
- **Multiple SpinupWP accounts.** Press `A` from anywhere to open **Accounts**: add another account (its token is checked with SpinupWP before it's saved), switch between accounts, rename them, or remove one. You work in one account at a time, never a merged fleet, so an action can't land on the wrong client's server, and the header always shows `Account: …`. Switching reloads the app on the new account, and it waits until running changes (PHP upgrades, DNS edits, clones, WordPress updates…) finish. Each account keeps its own token, DNS provider connections, local-copy links, sudo users and saved Keychain passwords, monitors, and cached probes. Machine-level settings (terminal app, local scan roots, the Uptime Kuma login) are shared by all of them. Your existing setup becomes the first account automatically; nothing moves on disk. Removing an account also deletes its Keychain passwords and caches, but never files in your local working copies. For commands, `SPINUPTUI_ACCOUNT=<id>` picks an account for one run, and `spinuptui where` lists the account ids.
- **Vanity Site in Stacks.** Non-WP now has a **Vanity Site** row for each server's own-hostname site, the same rule the vanity features use, so these show up without an SSH probe instead of sitting under Unknown or unprobed. Their rows read `Vanity Site` in place of `Unknown`.

### Notes
- **Config migration.** The first time this version saves a setting, `config.json` is rewritten in the new accounts shape. A version before 0.28.0 can't read the token from it and would run first-time setup, so back up `~/.config/spinupwp-tui/config.json` if you might downgrade. Accounts are stored per machine; add them on each machine where you use SpinupTUI.

## [0.27.0] - 2026-09-23

### Added
- **Update WordPress core from `u`.** `u` is now **Update**, a menu with two choices: PHP version, the flow you already know, and WordPress core. The WordPress option checks the site over SSH with wp-cli and lists the available versions, with minor (security) releases picked first. After you confirm, it runs `wp core update` and then the database upgrade. The update keeps running if you close the overlay, and a toast reports when it's done. Bedrock and Radicle sites are included; for those, the confirm screen names the version `composer.lock` pins, and warns that the next `composer install` will put that version back until you run `composer update`.
- **Stacks groups WordPress sites by core version.** Under Standard WP, Bedrock and Radicle, one indented row per WordPress version, newest first, shows how many sites run it (for example `└ WP 7.0.2  51`). The newest version in the fleet is highlighted green. Select a row to list its sites, which makes it easy to find the ones still waiting for a security release. `D` on a version row re-probes just those sites. Sites with no known version are grouped under `no version`, and the left pane now scrolls when the list is taller than the terminal.
- **Update WordPress on a whole version group.** In Stacks, `u` on a version row (`└ WP 7.0.2`) checks every site in that group live over SSH, then shows a plan you can edit. The default target is the newest release in each site's own line (the security hotfix), and `m` switches to the newest release overall. `space` leaves a site out, and Bedrock and Radicle sites are marked `⚙` because of the `composer.lock` caveat. After you confirm, a canary site updates alone first, and if it fails nothing else is touched. The rest follow up to 4 at a time, one per server, stopping after 3 failures; `x` stops starting new sites. It keeps running if you close the overlay, and a single toast reports the result.
- **Update progress shows on the site's row.** While a WordPress core update runs, the Stacks row replaces the version with a spinner and the target version (`⠹ → WP 7.1.2`). Servers and Search show a compact `WP` marker. If the update fails, the row keeps a `⬆!` marker until you open the result, and the toast that reports the failure is red instead of green.

### Fixed
- **The WordPress version on a site's row now follows the Update check.** Stacks and Servers show the version from the last `d` probe, so it went stale as soon as core changed. Opening **Update → WordPress core** reads the live version over SSH, and that value, along with the result of any update, now replaces the stored one.
- **SpinupWP API errors now say why.** A rejected write used to show only "SpinupWP API error (HTTP 400)." The message now includes the reason from the API's response, such as which field it rejected.

## [0.26.1] - 2026-09-18

### Fixed
- **`pull db` (and every other local command) now works when spinuptui is launched from inside a site's checkout.** Bun auto-loads the current directory's `.env`, and child processes inherited it, so a Bedrock site's own `DB_*` values reached `wp` as environment variables. Bedrock then read blank database credentials, and the pre-import backup failed with `Access denied for user '<you>'@'localhost' (using password: NO)`. Keys from that `.env` are now dropped at startup, except the ones spinuptui reads itself (its token and Uptime Kuma settings; provider credentials are covered below).
- **`pull db`'s "Access denied" hint now points Bedrock and Radicle sites at their `.env`.** It used to blame `wp-config.php` for every site, but those stacks keep their database credentials in `.env`. The hint also mentions that a `DB_*` variable exported in the shell can override that file.
- **A site's `.env` can no longer supply spinuptui's DNS provider credentials.** Launched from inside a site checkout, spinuptui read that site's `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` (which Bedrock sites commonly use for S3 media) as its own Route 53 credentials, silently overriding the ones in config. Provider keys (`AWS_*`, `CLOUDFLARE_API_TOKEN`, `GODADDY_API_*`) from a `.env` are now honored only in spinuptui's own project directory; keys exported in the shell work from anywhere, as before.

## [0.26.0] - 2026-08-26

### Added
- **Clone a site's full local working copy from production** — `L` on a site
  with no local copy yet now opens a choose screen: `e` is the existing manual
  "enter a path" form, and the new `c` runs a guided clone. It pulls the code
  down (a `git clone` for git-deployed sites, an `rsync` over SSH for everything
  else), runs `composer install` when the checkout turns out to be
  Bedrock/Radicle, links the result exactly as the manual form would, and then
  hands off to the existing DB sync (`p`) and production-media (`m`) flows
  unchanged — three already-reviewed screens chained by keypresses rather than
  one new mega-flow. The local database and webserver config are never touched.
  - The rsync pull always takes the site's whole files root (so a `public/`-style
    layout brings `wp-config.php` down from one level above the webroot), and the
    real webroot is **detected** on the server rather than trusting
    `public_folder`.
  - `wp-content/uploads` is excluded — production media is served through the
    media-fallback mu-plugin (`m`) instead of copied.
  - `object-cache.php` and `advanced-cache.php` are excluded outright: SpinupWP's
    Redis drop-in doesn't no-op when Redis is unreachable, it 500s on a cache
    miss, so copying them down fatals the local site.
  - The done screen flags that the copied `wp-config.php` is **production's**,
    credentials included, on the file-pull path. Nothing local can reach the
    production database through them (its `DB_HOST` is localhost), but local
    wp-cli authenticates as the production DB user, so the DB pull offered on
    the same screen is denied until they're pointed at a local database. A
    Bedrock/Radicle clone gets the mirror-image note: `.env` holds its database
    credentials and isn't in the repo, so a fresh checkout has none.
- **`spinuptui pull files` and `spinuptui pull db`** — the local-working-copy
  setup and DB sync, driven non-interactively from the command line, on the
  same engines the TUI's guided flow uses. `pull files <domain> [path]` clones a
  site's code down and links it; `pull db <domain> --yes` imports production's
  database into that copy. Built for an agentic workflow ("pull site X down for
  local dev") as much as for a person: progress goes to stderr, and stdout
  carries the machine contract — with `--json`, a single result object, exit
  code mirroring `ok`, and failures carrying both a stable `reason` code and a
  `remedy` naming the exact command that fixes it.
  - **`pull db` is gated twice**, since it overwrites the local database:
    `"localSync": true` in the config (the same opt-in the TUI enforces) *and*
    `--yes` on the invocation. Both are checked before any network call, so a
    typo'd domain in a script bounces off the gate rather than off a lookup.
  - **`pull files` never re-syncs over an existing copy** — a site that's
    already linked is refused with its current path, rather than clobbering
    local work.
  - **`pull files` warns that the copied `wp-config.php` is production's**, and
    a `pull db` that's denied by local MySQL says why. The rsync path brings
    down the site's real `wp-config.php`, credentials and all — harmless (their
    `DB_HOST` is localhost, so nothing local can reach production's database
    through them) but it means local wp-cli authenticates as the *production*
    DB user, and `pull db` fails on its very first step until they're pointed
    at a local database.
  - **`--server <name>` picks one site when a domain exists on more than one
    server**, and the ambiguity itself now lists what matched (in both output
    modes) instead of only saying there was more than one.
  - **A Bedrock/Radicle clone is flagged for its missing `.env`** — that's where
    its database credentials live and it's deliberately not in the repo, so
    `pull db` would otherwise die on `mysqldump: unknown variable 'pass='`.
    It's now caught up front, by name.
  - The path argument is optional only when exactly one `localRoots` entry is
    configured. With several, it's required: which root a site belongs in isn't
    knowable from here, and guessing would file a standard-WP site under
    Bedrock.
- **`--server <name>` on `ssh` and `ssh-exec` too**, not just the `pull`
  commands. A domain that exists on more than one server — a clone-wizard
  destination, a staging twin — could previously be reported as ambiguous by
  these commands but never resolved, leaving it simply unreachable from the
  CLI. The ambiguity now also lists the candidates and names the flag that
  picks one, everywhere it's raised.

### Changed
- **Search now shows a full-width Site/Server Control drawer**, matching the
  Servers tab, instead of swapping the right-hand panel between Details and
  Actions. The Details pane stays put while you browse, and the drawer below
  always reflects the currently selected result — reusing the exact same
  control-list component the Servers tab uses, so the two views can't drift
  out of sync again.

### Fixed
- **`K` (Grant SSH key) and `V` (create/resume vanity site) now work on server
  results in Search**, not just site results. Both were already advertised in
  the legend but silently did nothing on a server before this — `K` falls back
  to the server's first key-eligible site as the anchor, matching the Servers
  tab's behavior.
- **A failed local-database backup no longer leaves a fake backup behind.** The
  DB pull (`p`, and the same engine everywhere else) starts by dumping the
  local database as a safety net; `wp db export` creates its output file before
  it knows the dump will succeed, and the follow-up `gzip` never runs when it
  doesn't — leaving a bare `.sql` in `sql/`, named exactly like a real backup.
  Empty when the failure is instant (bad credentials), **partial** when the
  dump dies midway, which is the case that matters: it reads as a safety net
  and isn't one. Nothing was lost by removing it — the pull aborts at that step,
  before the local database is touched at all.

## [0.25.0] - 2026-08-12

### Added
- **Server actions now surfaces a pending SpinupWP platform upgrade**, not just
  a silent badge. The overlay (`a`) shows a banner explaining the API only
  exposes it as a flag with no actionable detail, and `w` jumps straight to the
  server's page in the SpinupWP web app to run it.
- **App version on the splash screen**, shown below the tagline while the first
  batch of data loads.

### Fixed
- **The reboot-pending detail line now shows the real reason when the SSH probe
  fails**, instead of a generic "couldn't read detail over SSH" message — e.g.
  an SSH auth failure now shows the actual error. Both this and the new upgrade
  banner wrap across lines instead of overflowing the panel on longer text.

## [0.24.4] - 2026-08-06

### Fixed
- **The `Unknown component type: toaster` startup crash is now actually
  fixed for real installs**, not just local project installs. `0.24.3`'s
  `package.json` `overrides` only take effect when this repo's own
  `package.json` is the root of the install — they're silently ignored when
  spinuptui is installed as a dependency of something else, which is exactly
  what a global `bun add -g` / `npm install -g` does, so the crash persisted
  for every real user. Root cause traces back to the toast library
  (`@opentui-ui/toast`) itself: it's stuck on a peer-dependency range from
  opentui's `0.1.x` days, and no version pin on our side can bind how a
  downstream install resolves *its* transitive dependencies. Every call site
  in this app only ever fires a single-line success message, so it's
  replaced with a small first-party toast implementation (`src/ui/toast.ts`
  + `src/ui/ToastStack.tsx`) built directly on the `@opentui/core`/
  `@opentui/react` we already depend on — no external package, no peer-
  dependency surface for a future version bump to break again.

## [0.24.3] - 2026-08-06

### Fixed
- **Crash on startup: `Unknown component type: toaster`.** The `0.24.2` pin
  fixed the toast-dismissal crash but exposed a second issue: the toast
  library declares an ancient peer-dependency range on `@opentui/core`/
  `@opentui/react` (`^0.1.63`, predating their current `0.4.x` releases)
  that our pinned version doesn't satisfy. Because that range goes
  unsatisfied, the package manager installed a second, independent nested
  copy of `@opentui/react` under the toast library instead of reusing ours
  — and since the toast library registers its custom `<toaster>` component
  on that nested copy's module-local registry, our app's copy never saw it
  and crashed the first time it tried to render one. Added `overrides` in
  `package.json` to force every dependency in the tree onto the same single
  `@opentui/core`/`@opentui/react` install, closing the gap.

## [0.24.2] - 2026-08-06

### Fixed
- **Crash on toast dismissal: `remove expects a renderable child object`.**
  `@opentui/core` changed the signature of its internal `remove()` method
  starting at `0.4.3` (it now requires the renderable object itself, not an
  id string), and the toast library we depend on hasn't published a release
  that matches. Our own dependency range (`^0.4.1`) let a fresh install with
  no lockfile — e.g. a global `bun add -g` on a machine that had never
  installed spinuptui before — resolve to a broken later patch and crash the
  first time a toast (PHP upgrade, reboot, cache purge, etc.) tried to
  dismiss itself. `@opentui/core` and `@opentui/react` are now pinned to the
  exact last known-good patch (`0.4.2`) until the toast library ships a fix.

## [0.24.1] - 2026-08-06

### Fixed
- **`bun update -g spinuptui` no longer silently fails to update.** While
  spinuptui is pre-1.0, a package-manager global install records a caret
  version range (e.g. `^0.22.2`) that, under semver, only matches patch
  releases — every later minor release fell outside it, so `update -g`
  reported success without actually updating anything. The documented and
  in-app update command (Help/About panel, README) is now
  `bun add -g spinuptui@latest`, which always pulls the true latest version.

## [0.24.0] - 2026-07-15

### Added
- **`p` (Pull prod. DB) is now discoverable even when `localSync` is off.**
  Previously the Site Control legend hid the entry entirely until `localSync`
  was enabled in config — the only one of `p`'s three preconditions
  (WordPress, linked copy, localSync) that hid the entry instead of flashing
  a message on press. Now `p` always shows for WordPress sites; pressing it
  with `localSync` off opens an in-app "Enable local sync?" confirm instead.
  Confirming just saves the setting — you press `p` again afterward to
  actually pull, so the destructive action itself stays behind two
  deliberate presses, same as before.

## [0.23.0] - 2026-07-15

### Added
- **Radicle sites are now detected and labeled as their own stack**, instead of
  being misclassified as Bedrock. Radicle (Roots' Bedrock+Sage+Acorn+Trellis
  starter) shares Bedrock's `roots/bedrock-autoloader` dependency, which was
  tripping a naive `roots/bedrock` string match; detection now keys off
  `roots/acorn` instead — the package that actually makes a site Radicle.
  Radicle only surfaces via the on-demand SSH probe (`f` in the Servers/Search
  tabs, `d`/`D` in Stacks) — its `/public/` webroot alone is indistinguishable
  from a hardened Standard-WP `/public/` layout. DB backup/sync, plugin/theme
  inventory, and local working-copy linking already worked on Radicle sites
  (their path detection was already stack-agnostic); this release just adds
  the missing name. Clone-wizard support for Radicle is a separate, not-yet-
  built follow-up.

### Fixed
- A few README/docs mentions of `p` (plugins & themes) and `m` (monitoring)
  that slipped through the previous release's key-unification work —
  corrected to `e` and `M`, and scope notes broadened from "Search tab" to
  "Servers / Search tabs" where applicable.

## [0.22.3] - 2026-07-15

### Fixed
- **Site Control keys now behave the same in the Servers tab and Search.** The
  shared Site Control legend was written against Search's bindings, but the
  Servers tab silently diverged on several of them:
  - `p` pulls the production DB in both views (Servers tab had it opening the
    plugins/themes inventory instead, despite the legend saying "Pull prod.
    DB"); plugins/themes moves to `e` in both.
  - `d` runs a DB backup in both views (Servers tab had it running the Tier-2
    stack-identify probe instead); that probe moves to `f`, added to Search
    too (previously Servers-tab-only and not listed anywhere).
  - `m` runs the production media-fallback action in both views (Servers tab
    had no such binding at all; `m` aliased to Monitoring there instead).
  - `a` (reboot/restart) now works with a site focused in the Servers tab, not
    just the top-level server list — it was a silent no-op in that context.
  - `K` (grant SSH key) is now wired up in Search — it was in the legend but
    had no handler there at all.

## [0.22.2] - 2026-07-13

### Fixed
- **A failed "Remember in macOS Keychain" save no longer fails silently.** If the
  Keychain write fails (e.g. a locked login keychain — the underlying `security`
  command needs it unlocked first), the sudo connection itself still succeeds,
  but the "Sudo connected" panel now shows the real reason as a warning instead
  of silently reverting to "kept in memory only, never saved."

## [0.22.1] - 2026-07-13

### Fixed
- **`K` (grant/revoke SSH key) is discoverable again.** The v0.22.0 Control-strip
  rebuild dropped it from both Site Control and Server Control's action lists —
  the keybinding itself kept working, but you had to already know it existed.
  It's back in Site Control's Remote group and Server Control's Access group,
  and now also works from the Servers pane (falling back to the server's first
  key-eligible site), matching how `S`/`h` already work from either pane.

## [0.22.0] - 2026-07-13

### Added
- **`spinuptui ssh-exec <domain> -- <command>`** — resolves the domain's SSH
  target (same as `spinuptui ssh`) and runs `<command>` on it, but only if
  it's read-only: anything matching a write/restart/destructive pattern
  (plugin/theme changes, DB writes, service restarts, redirecting output to
  a real file, package installs, etc.) is denied before it ever reaches the
  server. Built for external tooling that needs to run diagnostic commands
  unattended — any agent configured to touch a server only through this
  command inherits the read-only guarantee without building its own guard.
  Prints structured JSON (`stdout`/`stderr`/`exitCode` on success,
  `reason:"command_denied"` on refusal) and logs every attempt — allowed,
  denied, or unresolved — to `<config dir>/logs/ssh-exec-audit.jsonl`.
- **Refreshing a vanity page's HTML is now discoverable from where you'd look
  for it.** A shared, grouped, key-chipped action list (`siteGroups()`) now
  shows every per-site action — including `R` (refresh vanity page) for the
  one site per server whose domain is the server's own hostname — in Search's
  Actions pane and, on the Servers tab, in the bottom **Control strip**
  (below). Previously `R` only lived inside the `m` monitoring overlay.
- **The Servers tab's bottom "Local" drawer is now a full-width Control
  strip.** With a site selected it shows Site Control (Open/Remote/Local/
  Vanity/Server); with a server selected (no site drilled into) it now shows
  real **Server Control** (Clone/Access/Manage/Open) instead of a generic
  placeholder. Each group's items flow and wrap across the full terminal
  width instead of stacking one per line, so even a long group like Remote
  fits in 1 line — each group's label sits in its own left column (pinned to
  the top if its items wrap), and item labels are terser now that they don't
  need to repeat their group's name (e.g. "In browser" under OPEN, not "Open
  site in browser"). The Sites list also dropped its per-row status badges
  (linked/keys/HTTPS/cache/backup/updates) — that info is already shown in
  the Details pane for the selected site — to give the domain name more room;
  Servers/Sites/Details are back to a simple 3-pane row.

### Changed
- **Servers and Search footers no longer duplicate the action list.** Both
  views' key hints for a selected site are now nav-only (`select` / `back`);
  the full, always-in-sync action list lives in the Control strip (or
  Search's Actions pane). Also fixed a stale Search hint (`⏎ open site`) that was
  shown even for a selected server row, where Enter is a no-op.

## [0.21.2] - 2026-07-10

### Fixed
- **Onboarding's API token link was a 404.** `https://spinupwp.app/account/api/`
  no longer resolves, and the correct URL is account-specific (a company slug
  we can't know before the user has a token) — replaced with generic
  "Settings → API Tokens" navigation instructions in onboarding and the README.
- **Bedrock detection now works at any nesting depth, everywhere it matters.**
  A Bedrock install whose project root isn't directly under the site's files
  root (e.g. moved into its own subdirectory) could go undetected — the
  plugins/themes view (`p`) reported "no WordPress core found" even though the
  site worked fine and SpinupWP itself knew it was WordPress. Detection now
  anchors on the site's configured Public Folder (falling back to a bounded
  search only when that's unset) instead of a fixed, shallow search depth:
  - `p` (plugins/themes) finds core correctly.
  - `d` (identify app) correctly labels it "Bedrock" again, not just generic
    WordPress.
  - The clone wizard's Bedrock pull no longer hardcodes `web/`. It detects the
    real project root independently on both source and destination — they're
    not assumed to match, since the destination's layout comes from the git
    repo's own committed content, not the source's on-disk state. A cheap
    pre-flight check also catches a source whose files don't match its own
    configured Public Folder *before* a destination site gets created for a
    clone that can't succeed; the pull chain's own detection step is the
    real, authoritative check either way.
  - The Stacks tab's default (pre-probe) "Bedrock" label also recognizes a
    webroot like `site/web`, not just an exact `web`.
- **A first-time local Bedrock pull now explains itself.** "Pull production →
  local" (`p` in Search) backs up the local database before overwriting it —
  on a fresh Bedrock checkout with no `vendor/` yet, that step failed with
  wp-cli's generic "not a WordPress install" error. The message now adds
  "Run `composer install` in your local checkout first" when that's the
  likely cause.
- **Clone-wizard error messages no longer get cut off at a fixed, often-too-
  short length.** The site roster, Git-access deploy-key list, and DNS
  cutover roster all truncated error text to a small fixed character count
  regardless of how much space was actually available. Errors now fill
  whatever room the row has, so a full-sentence error like the Bedrock
  layout mismatch above is far more likely to be readable inline instead of
  needing a drill-down for basic context.

### Notes
- Nested Bedrock layouts (where the project root isn't directly under the
  site's files root) are now correctly detected in the plugins/themes view,
  app identification, and the clone wizard's size estimate — all live-
  tested. A standard (non-nested) Bedrock clone through the rewritten pull
  chain was also live-tested end to end, including a real DNS cutover. The
  clone wizard's pull for a *nested* Bedrock site detects a source/repo
  mismatch and refuses cleanly before creating anything, but the success
  path — a genuinely nested repo cloning through to completion — hasn't
  been live-validated yet. If you hit this, we'd welcome a report.

## [0.21.1] - 2026-07-10

### Fixed
- **Uptime Kuma connection now falls back to HTTP long-polling.** The client
  previously connected over WebSocket only; a reverse proxy or CDN in front of
  a Kuma instance that doesn't forward the WebSocket upgrade headers made the
  connection fail outright instead of degrading gracefully. It now tries
  polling as a fallback transport.
- **Connection failures no longer swallow the real reason.** A failed connect
  could render as `Couldn't reach Uptime Kuma at https://…: ` with nothing
  after the colon — the underlying error's message was empty and got used
  as-is. The error message now falls back through the error's description and
  code before giving up, so a connection failure is actually diagnosable.

## [0.21.0] - 2026-07-09

### Added
- **`spinuptui ssh <domain>`** — non-interactive CLI subcommand for external
  tooling (e.g. an incident-diagnostics agent that's handed only a domain).
  Resolves the domain to its site/server, builds the SSH target, and runs a
  live connectivity probe, returning JSON with a classified failure reason
  (site not found, ambiguous domain match, server has no IP, key not
  granted, token rejected, etc.) when it can't connect.
- **`spinuptui incidents <domain>` / `--all`** — surfaces Uptime Kuma's
  down/up incident history as JSON, scoped to sites SpinupTUI manages
  monitoring for. `--all` sweeps every such site over a single Kuma
  connection; `--hours` sets the lookback window (default 24). Pairs with
  `spinuptui ssh` for an external agent's discover → access → report loop.
- **Server-wide PHP-fatal sentinel monitor.** Fixes a real monitoring blind
  spot: SpinupWP's page cache keeps serving `/` even while PHP is fataling on
  anything the cache doesn't already have, so the existing health/fingerprint
  monitors can sleep through a real outage (confirmed against a 2026-07-07
  incident that went undetected for 54 of its 68 minutes). A root-level cron
  (one per server, added via the monitoring overlay's repair flow once sudo
  is connected — same place the Redis sentinel is set up) tails every site's
  error/debug logs each minute for new `PHP Fatal error` lines and reports
  up/down to a single new Kuma push monitor, with the actually-affected
  site domain(s) carried in the down message. Surfaces automatically in
  `spinuptui incidents --all`.
- **Cache-bypass monitor, opt-in per site.**
  Closes the other half of the page-cache blind spot: a wedged PHP-FPM pool
  that never logs a fatal is invisible to both the plain health monitor and
  the new fatal sentinel above, since nginx serves the cache without ever
  touching PHP-FPM. This registers an ordinary Kuma HTTP monitor with a
  `Cookie: wordpress_no_cache=1` header — the same page-cache bypass
  `siteDoctor.ts` already uses — so it actually exercises PHP on every check
  (verified live: `fastcgi-cache-bypass-reason: COOKIE`). Deliberately opt-in
  (not automatic) and defaults to a 1h check window (30m/1h/2h/4h/6h
  choices), since forcing a real render costs the site something, unlike the
  cache-served health/fingerprint checks — meant for sites with an actual
  history of this failure mode, not the whole fleet.

### Changed
- **Site/server monitoring overlay rebuilt as a full-screen two-pane browser**
  (`m` in the sites pane), replacing the small centered popover. A narrow
  left list of the site's monitor kinds (with a live status dot) sits next
  to a wide detail pane showing whichever one is selected — its one-line
  definition, a longer explanation of the actual mechanism, live status, and
  how to act on it. Grew out of real confusion testing the popover version:
  six monitor kinds across two site contexts didn't fit legibly in a 68-col
  box, and a separate glossary overlay left the explanation disconnected
  from live status. Also **collapses the per-kind action keys into one `a`**
  that acts on whichever monitor is currently highlighted (front page
  selected → calibration picker; cache bypass selected → its picker;
  anything else → register/repair) — fewer keys to remember now that the
  detail pane shows which monitor you're acting on. The overlay also gained:
  a passive "Alerts: …" header line (fetched once per open, not polled) so
  notification wiring is visible without pressing `n`; `o` to deep-link
  straight to the selected monitor's own page in Uptime Kuma; and `x` to
  remove the front-page or cache-bypass monitor (confirm-gated) — scoped to
  just those two kinds, since the other four re-derive themselves
  automatically on the next repair and would silently reappear.
- **The header's fleet-wide "N monitors down" badge now names the domain(s)**
  (falling back to a bare count once there are too many to list) and points
  at the Search tab to find them, instead of an unactionable number with no
  way to tell which site it means.

## [0.20.1] - 2026-07-08

### Changed
- **README rewritten for readability.** It had grown to 857 lines of dense,
  multi-paragraph feature bullets — hard to skim for someone landing on the
  repo. Added a screenshot gallery (real Dev Mode captures of all five main
  tabs), condensed the Features list to one-liners, and moved all 13 deep-dive
  "how it works" sections into their own pages under `docs/` (linked from the
  README's short pointer paragraphs). No content was removed, only relocated;
  `RELEASING.md`'s "Keep the README current" checklist is updated to match the
  new house style.
- **Dev Mode's example fleet scaled up** from 4 servers / 6 sites to 12
  servers / ~80 sites / 19 events, generated deterministically (same fleet
  every run) with a realistic spread of EOL Ubuntu/PHP, Standard WP/Bedrock/
  non-WP sites, disabled HTTPS, and missing backups — mainly so the new
  screenshots (and any future ones) show a fleet worth looking at.

## [0.20.0] - 2026-07-08

### Added
- **The clone wizard's existing-server picker now shows each server's current
  site count.** Picking a destination previously showed only provider/region/
  IP — no sense of how busy a candidate already is. Each row now leads with
  `N site(s)`.

### Fixed
- **The clone wizard no longer routes git-deployed non-WordPress sites through
  a Bedrock pull.** `cloneStackFor` trusted `git.repo` alone as "this is
  Bedrock" — true often enough (`is_wordpress` is unreliable for git sites),
  but a git-deployed **static** site (confirmed live: a client's static site,
  repo literally named `*-static-site`) would be routed through
  `composer install`/wp-cli anyway, which it can't survive. A conclusive
  non-WordPress probe (`whmcs`/`laravel`/`static`) now overrides `git.repo`;
  a probe saying `bedrock`/`wordpress`, or no probe at all, still trusts it
  (same "probe the site (`d`) before cloning" caveat as the sibling fix
  above).
- **The clone wizard no longer silently skips the database for API-mislabeled
  WordPress sites.** Its stack picker read `is_wordpress` straight from the
  API, unlike every other view (Stacks, Browser), which corrects that flag
  against a `d` probe result. A site the API wrongly reports as non-WordPress
  (confirmed live against two real client sites) would default to a
  files-only pull — filesystem copied, database never touched, so the
  "clone" wasn't a working WordPress site. The wizard now consults the same
  probe-corrected classification: **probe the site (`d`) before cloning** so
  the wizard picks it up as WordPress.
- **wp-cli reads now use the site's own configured PHP version, not the
  server's system default.** wp-cli's installed binary shebangs
  `#!/usr/bin/env php`, which resolves through `PATH` to whichever PHP a
  server's `update-alternatives` currently calls default — independent of
  any individual site's configured version, and it can be missing extensions
  that version's CLI never got configured with. Confirmed live: a site
  configured for PHP 8.1 silently ran its wp-cli reads under the server's
  default 8.4, whose CLI was missing `mysqli` — every WordPress-content read
  (posts, pages, users, active plugins, site/home URL) failed silently,
  while file-only or native-MySQL-client commands (`core version`, `db
  export`/`import`/`check`) were unaffected. This broke the clone wizard's
  **Verify** step (`v`) and the **installed plugins & themes** view (`p`) for
  any site whose configured PHP differs from the server's system default —
  both now pin wp-cli to the site's own PHP-CLI binary, falling back to the
  system default only if that specific version isn't installed.
- **Verify now tells the difference between "the clone actually differs" and
  "wp-cli couldn't read one side's database."** If `core version` succeeds
  (a file read, no DB) but every database-backed fact comes back empty, that's
  the missing-extension failure above, not a real content difference — Verify
  now reports it plainly instead of a wall of misleading ✕ rows implying data
  loss.

## [0.19.1] - 2026-07-08

### Fixed
- **Finished the SpinupTUI rebrand in the README and cover banner/social-preview
  images.** The v0.19.0 rename swept the CLI banner, header wordmark, and app
  chrome, but missed 14 mid-sentence "Spinup" mentions scattered through the
  README's prose, and the cover banner/social-preview images still spelled out
  "SPINUP" in block-letter art. Both are fixed now; `spinup-sudo` (a Keychain
  service name) and the `spinup-tui` machine key (a literal SSH key identity)
  are unaffected — they're real persisted identifiers, not branding.

## [0.19.0] - 2026-07-08

### Changed
- **The app is now "SpinupTUI", and the command is `spinuptui`.** The rename
  distinguishes the app from the SpinupWP service it talks to (and `spinup` was
  already taken on npm). Everything else is unchanged — the config file stays at
  `~/.config/spinupwp-tui/config.json`, and no settings move. **Source-checkout
  users:** re-run `bun run link-global` to get the `spinuptui` command (and
  `bun unlink` the old `spinup` link if you had one).

### Added
- **Installable from npm.** `bun install -g spinuptui` installs the global
  `spinuptui` command; update any time with `bun update -g spinuptui`. The
  package runs from source under Bun (OpenTUI needs Bun's FFI) — running the
  bin under Node prints a friendly "install Bun" pointer instead of a crash.
  The in-app update notice is now channel-aware: a package install is shown
  the `bun update -g spinuptui` one-liner, while a git checkout keeps the
  in-place `u` (git pull) updater.

### Fixed
- **The header no longer shows a perpetual "Connecting {server}…" spinner when a
  vanity-site build is just waiting for you.** The connect flow's SSH-key step is
  manual by design (add your key, confirm in the overlay), but the resumable job
  surfaced it with the same animated spinner as active work — so a build parked
  at that step looked stuck-connecting on every launch, with no hint of what it
  wanted. That state now gets its own badge: `○ {server} needs your SSH key —
  press V`. The active "Connecting…" badge also gained the "press V" pointer the
  clone badge always had.
- **Clone wizard no longer falsely fails a site when SpinupWP is slow to run its
  add-domain event.** SpinupWP serializes events per server, so under a concurrent
  clone an additional-domain add can sit queued for minutes behind site-creates.
  The wizard's poll gave up after a flat 3 minutes and reported "failed on
  SpinupWP" — aborting the site before any files were copied — even when the event
  went on to succeed seconds later (2026-07-07 post-mortem, event 40454437). The
  poll now waits out queueing with a generous 30-minute backstop, takes one final
  look at the event before giving up, and when it does time out it says so
  honestly ("gave up waiting … retry the site to re-check") instead of blaming
  SpinupWP — a per-site retry safely resumes, since already-added domains are
  skipped.

## [0.18.0] - 2026-07-07

### Added
- **At-a-glance status column in the Servers list.** Each site row now carries a
  fixed-width capability strip — `👤🔑` granted SSH keys, `H` HTTPS, `C` page cache,
  `B` backups (lit when on, faint `·` when off), plus `◆` linked and `↑N` pending
  updates — aligned into clean columns across every row (the site stack tag is now
  fixed-width so nothing jitters). A compact key sits in the Sites panel title.
- **Installed plugins & themes (`p`).** Press `p` on a site to list its real
  `wp plugin list` / `wp theme list` over SSH: every plugin and theme with its
  status, current version, and available update (`→ 1.2.3`) — the detail the API
  only exposes as bare counts. Read-only, combined scrollable list with per-section
  update badges. Detects the WordPress directory itself, so it works on `/public/`
  and Bedrock installs alike. (See "Installed plugins & themes" in the README.)

### Fixed
- **Site stack & type now follow the `d`-identify probe, not SpinupWP's flag.**
  SpinupWP's `is_wordpress` is unreliable — false for Bedrock/git sites and for
  Standard-WP `/public/` installs it imported as "Generic" — so a real WordPress
  site could show as `app` in the Servers list, and its Details "Type" as Generic,
  even after `d` detected WordPress. The row stack tag and the Details "Stack" /
  "Type" fields now reflect the **detected** stack, and the plugins/themes view no
  longer refuses a misclassified WordPress site (it confirms WordPress core over
  SSH instead of trusting the flag).

## [0.17.0] - 2026-07-06

### Changed
- **Clone wizard: every Bedrock site now gets its own read-only deploy key.** The
  Git-access step generates a unique keypair per repo locally (held in memory only,
  redacted from job logs), puts the public half on the repo (auto via `gh`, or
  manually — `o` opens the repo's deploy-key settings, `y` copies the key), and
  sends the pair with the site create so SpinupWP installs it as the new site's
  git identity. Verified live end to end against a private repo.

### Fixed
- **Adding deploy keys for a second Bedrock repo no longer fails.** The wizard
  previously reused the destination server's single deploy key, but GitHub allows
  a deploy key on only **one** repository account-wide — the first Bedrock repo
  cloned to a server claimed it, and every later repo's add failed with
  "key is already in use". Per-site keys remove the limit entirely.

## [0.16.1] - 2026-07-05

### Fixed
- **Alert wiring (`n`) now really covers *all* of a site's monitors.** The
  toggle attached/detached providers on a hardcoded list (healthz, load push,
  front-page check) that predated the Redis sentinel, so `⏎` silently skipped
  the `{server} redis` monitor. The site's monitors are now collected by
  convention from the saved monitor refs, so the Redis sentinel — and any
  monitor kind added in the future — is wired automatically. If you toggled a
  provider on before this fix, open `n` again: it shows `◐ some monitors only`
  and one `⏎` attaches it to the rest.
- The server-create wizard's monitor step no longer drops previously saved
  Redis/front-page monitor references from the config when re-run.

## [0.16.0] - 2026-07-04

### Added
- **Front-page check (`f` in the site-monitoring overlay) — site monitoring
  Phase 1.** Catches the failure plain up/down monitors sleep through: the page
  cache serving the *wrong page* while HTTP stays 200 (two real incidents showed
  a search-results template where the home page belonged). Instead of a
  hand-picked headline keyword — which breaks the day someone edits the copy —
  Spinup reads the live front page while it's healthy and derives a
  *template-identity* fingerprint (WP's `body_class()` output: `home` /
  `page-id-N` / `front-page`, falling back to the canonical link), validates it
  against a throwaway search render to prove it actually discriminates, and
  registers an Uptime Kuma keyword monitor asserting it. Check window is
  selectable (5m default · 15m · 30m · 1h — the fetch is served straight from
  the page cache, so even 5m costs the site nothing). Re-running `f`
  recalibrates the *existing* monitor row in place (history and notification
  wiring survive a redesign). A failing check surfaces as `WRONG PAGE SERVED`
  in the site's Details pane and the overlay.
- **`M` opens site monitoring from every site view.** Search and Stacks now bind
  capital `M` (their lowercase `m` was taken by media fallback); the Servers tab
  keeps `m` and gains `M` as an alias, so one muscle-memory key works everywhere.

- **Alert wiring from inside Spinup (`n` in the site-monitoring overlay).**
  Lists the notification providers actually configured in your Uptime Kuma —
  detected by name (e.g. "Telegram Alerts"), not assumed — and shows whether
  each is attached to this site's Spinup monitors (`✓` all / `◐` some / `○`
  none). `⏎` toggles a provider across all of the site's checks at once,
  editing each monitor in place (history, tags and other notification wiring
  survive). If Kuma has no providers yet, the overlay says so and points to
  Kuma → Settings → Notifications — creating the provider itself (bot tokens
  etc.) is the one step that stays in Kuma.

- **The site doctor (`d` in the site-monitoring overlay) — site monitoring
  Phase 2.** A read-only, zero-setup diagnosis of the "200 OK but wrong page"
  failure class, built on the cache differential: the page is fetched twice —
  once normally (cache-eligible) and once with the default
  `wordpress_no_cache` bypass cookie — and WP's template identity is compared
  between the two. SpinupWP's `fastcgi-cache: HIT/BYPASS` headers prove which
  layer answered each request, so a mismatch is *proof* the page cache is
  serving a different template than PHP renders (the purge-fixable condition),
  not a guess. Verdicts: healthy · stale-cache (with a copyable runbook —
  `wp elementor flush_css` appears only when Elementor is positively detected
  in the served markup, and that one command also purges SpinupWP's caches via
  the plugin's compat hook) · recalibrate (the page changed, not the cache —
  `f` jumps straight there) · **partial-outage** · down · inconclusive. Works
  without a Kuma connection, degrades honestly when the page cache is off, and
  never writes anything — diagnosis ends at the runbook by design.
- **The doctor catches partial outages cached-page monitors sleep through.**
  Two probes, two real failure shapes: (1) cached page 200 but a **fresh render
  throws 5xx** — verified live: with SpinupWP's default object-cache drop-in a
  dead Redis is *fatal* on every page-cache miss, and a plugin/theme fatal
  looks identical, so visitors see cached pages while admins, logged-in users
  and everything uncached fails; (2) the **wp-admin door probe** — the "site
  serves fine but wp-admin shows the critical-error screen" incident shape —
  fetches the login page (never page-cached; Bedrock's relocated `/wp/` login
  handled), where a 5xx means an admin-facing fatal. Hardened sites that hide
  or protect their login answer 401/403/404 and are reported as "can't judge",
  never false-alarmed. Both produce the `partial-outage` verdict with a runbook
  pointing at the site's error logs and the server's Redis monitor.
- **Server-wide Redis sentinel — site monitoring Phase 3a.** The vanity
  heartbeat cron gains a second marker-managed line: `redis-cli ping` every
  minute, pushed to a new `{server} redis` monitor in Kuma that alerts
  independently (and rides the `r` secret rotation like everything else).
  Registered automatically by `a`/`R` on a vanity site — after probing that
  Redis actually answers on that box, so a Redis-less server never gets a
  permanently-red monitor. A red sentinel while the server beats fine surfaces
  as `REDIS DOWN` on the server's Details row. Live-verified the full cycle on
  the test box: stop redis → down beat within the minute → restart → recovery
  beat. That test also surfaced why this matters more than expected: with
  SpinupWP's default object-cache drop-in, Redis being down is **fatal (HTTP
  500) for every request that misses the page cache** — cached pages keep
  serving 200, so page-watching monitors sleep through a real partial outage
  that this sentinel catches in a minute.

### Fixed
- **The site-monitoring overlay no longer gets stuck on a finished op's
  message.** A completed action's `✓`/`✕` result used to replace the action
  menu for the rest of the session — reopening the overlay showed only the old
  message, hiding `a`/`f`/`n` (the keys still worked, invisibly). Results now
  render above the menu, and a settled result is forgotten when the overlay
  closes, so it always reopens fresh.
- **Help/Explain overlays could deadlock open over a focused input.** Opening
  `?` or `i` in the beat before a view's text input grabbed focus (easy to hit
  by typing fast right after switching to Search) left an overlay that Esc
  couldn't close — the global handler bailed on `inputMode` before reaching the
  overlay's dismiss keys. Dismissal is now checked first.

## [0.15.0] - 2026-07-04

### Added
- **Rotate monitoring secrets (`r` in the `m` overlay, vanity sites).** Made for
  screencasts: record with the push URL or metrics-JSON key on screen, then press
  `r` right after and both secrets die. A new push token is edited into the
  *existing* Kuma push monitor — same monitor row, so heartbeat history, uptime
  stats and notification wiring all survive (no delete/re-create) — the heartbeat
  cron is rewritten to the new URL over SSH, a new health key is re-seeded into
  the vanity page, and any Kuma monitor URL still carrying the old key (the
  JSON-query recipe) is re-keyed automatically. Confirm-gated; works without a
  Kuma connection too (then just the health key rotates).
- **Vanity sites stand out in the Servers tab.** The server's own vanity/health
  page is marked with a `⌂` glyph and brand-green tint in the sites list — with
  servers named like domains (the vanity convention), it otherwise hides among
  regular sites.

## [0.14.0] - 2026-07-03

### Added
- **Uptime Kuma integration — monitors register themselves.** Connect your Kuma
  instance once (`m` on any site walks you through it; creds verified by a real
  login and stored 0600, or via `SPINUP_KUMA_URL`/`_USERNAME`/`_PASSWORD`) and:
  - The **vanity wizard grows two steps**: after publishing the page it registers
    a healthz monitor + a load push monitor in Kuma, then installs a once-a-minute
    heartbeat cron in the site user's crontab. The cron sends the 1-min load as
    the push `ping`, so Kuma graphs server load — and a silent cron (server down,
    cron dead, egress broken) flips the monitor: dead-man's-switch semantics.
    Both steps auto-skip when Kuma isn't connected, and a failure there is
    skippable — the site is already live.
  - **`m` on any site** manages monitoring in place: vanity sites get the full
    treatment (incl. `R` to re-publish pages seeded before the health-endpoint
    feature existed), regular sites get a homepage monitor (up/down + cert-expiry
    alerts) — client site files are never touched. **`R` works without Kuma
    too**: unconnected, it simply pushes the current page (a vanity-page
    refresh); connected, it also registers monitors + the cron. The connect
    form is opt-in (`c`), never a gate.
  - The client speaks Kuma's socket.io API (its only management API), adopts
    same-named monitors instead of duplicating them, reuses push tokens, and
    handles both Kuma 1.x and 2.x monitor schemas.
- **Kuma metrics live inside Spinup.** With a connection configured, the store
  polls Kuma once a minute and the data surfaces where you already look:
  - **Health view** gains a "Monitor (Uptime Kuma)" panel — up/down, 24h uptime %,
    a response-time sparkline, and a server-load sparkline fed by the heartbeat
    cron (real history that survives reopening the view, which the SSH-sampled
    CPU history can't).
  - **Details pane** shows a Monitor row per site (up/down + 24h uptime, or
    "not monitored · m"); the **header** shows a "▼ N monitors down" badge —
    only bad news earns header space.
  - **Reboots never page you**: firing a reboot first wraps the server's
    monitors in a Kuma maintenance window and removes it when the reboot event
    settles. Strictly best-effort — Kuma being unreachable never blocks the
    reboot — and the confirm screen says it's happening.
  - Load pushes are sent ×100 as integers (some Kuma builds silently drop float
    pings — found the hard way); Spinup's views scale them back.
- **Vanity pages are now health endpoints any uptime monitor can watch.** The page
  the `V` wizard seeds gains two machine modes: `?healthz` returns plain
  `200 ok` / `503 unhealthy: …` (1-min load per core > 2, or disk free < 10%) so a
  plain HTTP monitor gets resource alerting for free, and `?format=json&key=…`
  returns full metrics (load, cores, uptime, disk, memory, PHP version) guarded by
  a per-site key generated at seed time (shown on the wizard's done screen, kept in
  `vanityHealthKeys` in config.json so re-seeds keep monitor URLs stable). The
  human page and its WHMCS-parseable `<load>`/`<uptime>` tags are unchanged.
  Monitoring recipes — including Uptime Kuma keyword/JSON-query/cert-expiry
  setups — live in `docs/uptime-kuma.md`.

## [0.13.0] - 2026-07-03

### Added
- **A vanity site can now be added to a server that already has sites.** `V` was
  only offered on empty servers (its original "connect a fresh box" role), so a
  busy server had no way to get its hostname page + key-holding site user. The
  gate is now "does the server have a site at its own hostname yet" — and when
  it doesn't, a `V — Vanity site at hostname` row appears under Manage in the
  server's Details panel (or "Resume vanity-site build" for an unfinished one).
- **The DNS view can now repoint a record — press `p` to choose where it points.**
  Alongside the TTL editor, the `N` view's single-record editor gains a "Point
  at…" mode: pick from a list of your SpinupWP servers (name + IP, with the
  current one tagged) — pointing a record at one of your own boxes is what this
  is for — or enter a custom IP. Same confirm-before-firing flow as every other
  live write, and the change keeps applying in the background (Route 53 polls to
  INSYNC) if you close the editor. The inventory's VALUE column shows the
  in-flight repoint (`→ new IP`) and the settled value, mirroring the TTL cell.
  Guardrails carried over from the cutover work: a CNAME row explains it follows
  its target instead of opening, a Cloudflare *proxied* record repoints its
  origin (with a note that visitors keep resolving Cloudflare's IPs), a
  multi-value record warns it'll be collapsed to the one new value, and the
  NS-mismatch pre-flight blocks edits through a stale duplicate zone.
- **The clone wizard can now go back a screen with `←` (or `h`).** The setup
  steps (Plan ↔ Destination ↔ Connect dest ↔ Git access) step back freely —
  nothing has executed yet, so re-picking sites or the destination is safe.
  Once the per-site fan-out has fired, the one back edge is **DNS cutover →
  the clone roster**, so a verify can be re-run or a failed site retried
  before flipping live traffic. Cutover state survives the round trip: rows
  already checked, flipped, or mid-flight are never reset, and a site that
  becomes done via retry gets its DNS records read on re-entry.

### Fixed
- **The DNS view's `◀ here` marker is now always relative to the server you're
  viewing.** The "points here" flag was baked into each hostname's cached
  resolution at lookup time, relative to whichever server's inventory triggered
  it — so after checking DNS on the new server post-migration, reopening the
  view on the OLD server showed records that point at the new box flagged
  `◀ here` (with the wrong "N point here" tally). The cache now stores the
  resolved IPs neutrally and computes "here" at render against the current
  server; a just-repointed record also reads correctly immediately, before any
  refresh.
- **Clone verification no longer reports a cut-off read as a mismatch.** The
  source-vs-clone facts run as one wp-cli script per side; if it was
  interrupted partway (a timeout, or a plugin stalling on an outbound call),
  the missing tail rendered as `–` mismatch rows — reading as "the clone
  differs" when nothing had been compared. Verification now runs wp-cli with
  `--skip-plugins --skip-themes` (no plugin code stalls the read, and both
  sides use identical flags so every count stays comparable), allows the
  facts read twice the time, and a read that still comes back incomplete
  fails loudly as a verify error naming the side, instead of masquerading as
  differences.

## [0.12.0] - 2026-07-02

### Fixed
- **The clone wizard now detects each site's real webroot instead of assuming
  it.** The first clone of a long-lived production server failed every site:
  they all used a `/public/` public folder while the pull chain hardcoded
  `files/` as the webroot. And the `public_folder` *setting* alone can't be
  trusted either — SpinupWP never moves files when you configure one (its UI
  tells you to move them yourself). The Standard-WP pull now finds where
  WordPress actually lives on the source, and when a site is mid-move (core
  still at the files root, setting pointing deeper) the clone completes the
  move on the destination — placing `wp-config.php` one directory **above**
  the webroot, the long-standing config-outside-the-docroot hardening Spinup
  is deliberately opinionated about. Root-webroot sites keep the stock layout
  untouched; subdirectory installs clone as-is; anything unrecognizable
  refuses with a clear message instead of a mystery failure.
- **Sites SpinupWP marks as not-WordPress (redirect shells, static/PHP
  sites) now clone as "files only"** — opt-in in the Plan step (tagged, default
  off). The destination is created with no database, the whole files tree
  transfers verbatim over the same hardened transport (with byte progress),
  and verification compares file count, total size, and HTTP response instead
  of WordPress facts. Previously these sites failed mid-pull with a cryptic
  error; an interim fix merely excluded them.
- **Cloned databases keep the source's table prefix** — the destination DB
  was previously always created with `wp_`, breaking sites with custom
  prefixes.
- **Cloned sites now carry over the source's additional domains** (with their
  redirect settings). A freshly created site only answers for its primary
  domain, so `www.` and every extra hostname would have pointed at a server
  that didn't serve them after DNS cutover. The wizard now re-creates the
  full set on the destination right after the site is created — verified by
  the destination's nginx `server_name` picking up every hostname.

### Fixed (during live migration hardening)
- **Concurrent clones no longer sabotage each other's SSH.** The server-to-server
  pull authenticated every site with one shared temporary key, so with three
  sites in flight each site's setup/cleanup replaced or deleted the key the
  others were actively using — at most one site per run could survive. Each
  site now gets its own key, created and revoked independently.
- **A file changing on the live source mid-transfer no longer kills the whole
  site's clone.** tar reports "file changed as we read it" with a warning exit
  code that was being treated as fatal — and the wizard's own flags suppressed
  the message that would have explained it. Warnings are now tolerated (real
  transfer errors still fail) and logged with the exact file named.

- **Large file transfers no longer get killed by the wizard's own timeout.**
  A ~15-minute production pull was cut off at exactly 900s by two stacked
  timeouts — and the error surfaced a harmless tar warning instead of the
  real cause. The file-transfer budget is now 60 minutes, the outer session
  timeout strictly exceeds the in-script one, and an actual timeout says
  "file transfer timed out after 60 minutes" in so many words.
- **Manual DNS records in the cutover now show your access note** ("Delegate
  Access" by default, or whatever you've written for that zone) instead of
  wrongly telling you to connect an account for registrars that are managed
  by hand on purpose. API-connectable hosts (Cloudflare, Route 53) keep the
  actionable "connect an account" message.

### Changed
- **The DNS cutover screen grew real controls.** ↑↓ moves a cursor over the
  records; space includes/excludes any ready record from the batch flip
  (◉/◯, same as the Plan step); ⏎ on a record opens its zone's registrar
  web console with the zone name copied to the clipboard (the
  delegate-access flow); `c` cuts over exactly the included records; finish
  moved to `f`.
- **In-flight clone stages show a live elapsed timer** in the roster, so a
  long file pull reads as working rather than frozen.
- **File and database transfers show live byte progress** — the roster reads
  `pull · files · 1.2 GB · 18 MB/s · 4m32s` while a transfer runs. Measured
  by a read-only sidecar that stats the growing archive over its own SSH
  session every few seconds, so the progress display can never interfere
  with the transfer itself. File transfers show the Plan-measured size as a
  soft ceiling (`1.2 GB of ~2.9 GB` — approximate because the archive
  compresses in flight), and database pulls show a true percent (the dump
  is staged and gzipped on the source first, so its final size is a fact).
- **The clone wizard no longer jumps to DNS cutover on its own.** When the
  clone roster settles, the wizard now stays put so you can eyeball every
  site's final state — press `c` to continue to the cutover step (which moves
  live traffic) when you're ready.

### Added
- **Dev Mode (`SPINUP_DEV_MODE=1`).** Boots straight into the dashboard against
  a small in-memory example fleet — no API token, no network calls, nothing
  that can touch a real account. Every write action (PHP upgrade, HTTPS
  toggle, purge cache, reboot, create a server/site) behaves the same way it
  would against a real account — spinners, toasts, in-progress states — so
  it's useful for demos, screenshots, and UI work without a live account on
  hand. A purple `DEV MODE` badge in the header makes it unmistakable.
- **The API client is now rate-limit aware.** It watches
  `X-RateLimit-Remaining` on every response and paces itself as the window
  runs low, and a 429 is absorbed with a Retry-After backoff instead of
  surfacing as a failure. This matters: during a real migration, rate-limited
  polling made three *successful* operations report as failures. Event
  polling is also slower-cadence and tolerates transient API errors, and a
  genuinely failed domain-add now includes SpinupWP's own event output in the
  error.
- **Every clone job now writes a full log** to `~/.config/spinupwp-tui/logs/`
  (one JSONL file per job: every remote script, exit code, and complete
  output, with passwords redacted). Previously errors were truncated to the
  roster's width and lost when the app closed. Logs self-prune when a new
  job starts: anything older than 30 days or beyond the 20 most recent job
  logs is removed (copy a log elsewhere to keep it longer).
- **Press `⏎` on a failed site in the clone roster** to see the full
  untruncated error, the failing step, and the log path — and `r` there
  retries just that site.

## [0.11.0] - 2026-07-01

### Added
- **"What's new" release notes.** After Spinup updates to a new version, a
  one-time overlay shows what changed — sourced straight from that version's
  GitHub release (the same API the update-check hint already polls), so
  there's no separate feed to maintain. Shows once per version, dismisses with
  any key. Press `n` in `?` Help any time to replay the current version's notes.
- **Update in place with `u`.** When the gold `✦ vX.Y.Z` hint shows a newer
  release, open `?` Help and press `u` to `git pull --ff-only` right there —
  no more leaving the app to update manually. Refuses on a dirty checkout
  (never overwrites uncommitted work) or diverged history (never merges/
  rebases); since the running process can't hot-reload, it always tells you
  plainly to restart afterward, with a `bun install` nudge when dependencies
  changed. Manual `git pull` still works exactly as before.
- **Enable / disable HTTPS on a site (`H`).** The direction is auto-derived
  from the site's current state — press `H`, confirm, and it's done, tracked
  in the background the same way a PHP upgrade is. Disabling explicitly warns
  that https:// visitors will see errors until it's re-enabled.
- **Purge page + object cache (`P`).** SpinupWP has no enable/disable for
  either cache on an existing site (only at creation time) — purge is the one
  available write, so `P` fires both together under a single confirm and
  tracks them to completion. Low-risk and fully reversible by nature (both
  caches just rebuild on the next page load).

### Fixed
- **Cloudflare proxied records no longer block DNS cutover.** The clone
  wizard's cutover step used to mark every Cloudflare *proxied* (orange-cloud)
  record as "manual" — but a proxied record's TTL is what's actually
  uneditable (forced to automatic); its origin IP was always safely PATCHable
  through the same partial write already used for cutover. Proxied records now
  flow through the automatic batch flip like any other editable record; the
  TTL editor is unaffected and still correctly refuses to touch a proxied
  record's TTL.
- **Release notes overlay: text no longer overlaps on wrapped bullets.** The
  box's height was computed from logical line count, undercounting bullets
  that word-wrap into several visual rows — the box now sizes to whatever
  content actually renders instead.

## [0.10.0] - 2026-07-01

### Added
- **Servers running an end-of-life Ubuntu release are flagged.** SpinupWP's own
  web app warns when a site's Ubuntu version can no longer get new PHP installs —
  Spinup now surfaces the same signal proactively, fleet-wide. A server whose
  Ubuntu LTS release is past Canonical's published EOL date shows ` ⚠ os` in the
  Servers list, a red-flagged "Ubuntu … EOL, clone to newer (C)" line in its detail
  panel, and a "Needs attention" entry on the Dashboard pointing at the clone
  wizard (`C`). EOL dates come from the same embedded-table-plus-endoflife.date-
  refresh approach already used for PHP EOL, so it stays current without a
  Spinup release (`src/lib/ubuntuEol.ts`).
- **Access notes for zones you can't reach via API — any `↗ web`-only host, not
  just GoDaddy.** DNS providers with no API (GoDaddy's is gated to large/reseller
  accounts; Namecheap, Network Solutions, and others never had one) used to show
  as an undifferentiated `↗ web` in the DNS inventory, with no way to tell "I have
  delegate access to this myself" from "a third party manages this domain." The
  inventory's NOTE column now shows a global assumed default ("Delegate Access" —
  most registrars are managed the same way) or, when set, a per-zone override in
  amber — e.g. a note pointing at the third-party IT vendor for the one client
  domain you don't manage directly. Set/clear the override from `c` "Manage
  Access" on any inventory row (widened from GoDaddy-only to any host with a web
  handoff): the previously-empty Zones pane lists every zone already known
  fleet-wide for that host (from prior DNS lookups), landing the cursor on the
  zone you opened it from; press `n` to edit its note, or `r` to resolve every
  fleet domain and fill in any gaps. Only exceptions are ever stored — the common
  case costs zero config.

## [0.9.1] - 2026-06-30

### Changed
- **The "update available" hint is easier to spot.** The `✦ vX.Y.Z` nudge in the
  header (and the `?` About panel) is now **bright gold** and bold, instead of the
  same green as the wordmark — so a newer release stands out at a glance.

## [0.9.0] - 2026-06-30

### Added
- **Completion toasts for background writes.** When a **PHP upgrade** or a **server
  reboot / service restart** finishes, a non-focus-stealing toast slides in at the
  top-right — `web3.example.com upgraded to PHP 8.3`, `web1.example.com rebooted`,
  `Nginx restarted on web1.example.com`. These operations keep tracking in the
  background after you close their overlay, so the toast is the "it's done" signal you
  would otherwise have to go looking for; it auto-dismisses (~4s) and never takes
  keyboard focus. Built on `@opentui-ui/toast`.
- **Privileged writes over SSH: connect sudo (`S`) + grant Spinup's SSH key (`K`).**
  The first things Spinup writes that the SpinupWP API simply can't do (it has no
  SSH-key or sudo-user surface). Press **`S`** on a server to **connect sudo** for the
  session: enter the SpinupWP sudo user + its sudo password once, Spinup validates
  them against the live server, and then holds them **in memory for the session
  only** (the username persists to config; the **password is never written to
  disk**). A connected server shows a green **● sudo** on its row; press `S` again to
  disconnect. With sudo connected, press **`K`** on a site to drop Spinup's
  **dedicated machine key**
  into that site user's `authorized_keys` over sudo — an ed25519 identity generated
  once into the config dir (`keys/spinup-tui`), commented `spinup-tui@<your-host>`,
  and deliberately **never added to your SpinupWP account** so SpinupWP's
  `authorized_keys` reconciliation leaves it untouched. The remote script is
  **idempotent** (`grep -qxF` — re-running never duplicates the line), and a confirm
  overlay shows the exact remote command before anything fires. **`K` shows a key
  picker:** choose any of **your personal keys** (discovered from `~/.ssh/*.pub` and
  the ssh-agent — so you can SSH/SFTP as yourself) and/or the **machine key**, deploy
  several at once, and your selection is remembered for next time. **Choose the scope**
  too: just this site, or **every site on the server** in one pass (the same idempotent
  append runs on each, with a per-site progress readout and a retry for any that fail).
  And when you **connect a new server (vanity flow)**, you can connect sudo right from
  the flow (`S`, same as on a server); with sudo connected, the SSH-key step grants your
  saved keys there (`g`) and publishes — no more manual "add your key in SpinupWP"
  round-trip. The site list shows which keys are on a site at a glance — **👤 your key**
  and/or **🔑 the spinup-tui machine key** — and the Details panel spells it out
  (`Granted   your key + spinup-tui`). The same `K` overlay can **remove** keys too
  (`a`/`r` to toggle grant/remove) — the reverse of grant, leaving every other key (incl.
  SpinupWP-managed ones) untouched. See `docs/2026-06-26_sudo-ssh-key-provisioning-spec.md`.
- **Save your sudo password to the macOS Keychain (opt-in).** Connecting sudo (`S`)
  now offers a **"Remember in macOS Keychain"** toggle. Tick it and the next time you
  open `S` on that server, sudo **auto-unlocks** — no re-typing the password. The
  password lives **only** in your login Keychain (service `spinup-sudo`, one item per
  server) and the in-memory session; **`config.json` never holds it** — only the
  username and a `keychain: true` marker. Manage it from the connected panel: **`f`**
  forgets the saved password (the live session stays connected), and disconnecting
  (**`x`**) a saved server shows a **no-password reconnect** panel (`⏎` to reconnect,
  `f` to forget) instead of the credential form — you never re-enter a password
  Spinup already holds. The first auto-unlock may surface macOS's own "allow access"
  prompt; choose **Always Allow** and it stays silent after. Off macOS this is absent
  and sudo stays in-memory per session, exactly as before. Uses the built-in
  `security` CLI — no new dependencies.
- **Create a new server (`c`).** Press `c` on a server in the Servers tab to
  provision a new one, pre-filled to **match** the selected server's provider,
  region, and size. The form prices the build from the provider's catalog
  (DigitalOcean / Vultr / Linode / Hetzner) so you see a monthly cost before
  confirming, suggests a hostname from your fleet's naming convention (e.g. the
  next `webN.example.com`), and lets you switch provider (`p`), region (`g`), or
  size (`e`) and toggle backups. The
  build fires `POST /servers` and tracks the ~10-minute provisioning in the
  background, so closing the overlay doesn't abandon it. Because the SpinupWP API
  can't list your configured server providers, the first time you create on a
  provider the overlay asks for its SpinupWP provider id (from Account Settings →
  Server Providers) and saves it for you — once per provider, no hand-editing
  config. First step of the clone-to-new-server workflow (see
  `docs/2026-06-24_clone-to-server-spec.md`).
- **Clone a whole server to a new one (`C`).** Press `C` on a server to open the
  clone wizard — a guided, two-pane journey that lifts one or more of a server's
  sites onto a fresh (or existing) destination, **without touching DNS until you
  say so**, so you can stage and verify a migration before cutting over. The steps:
  **Plan** — pick which of the source's sites to clone (all selected by default;
  `space` toggles), and Spinup sizes each one live (`du` + `wp db size`) into a
  payload total so you know what you're moving; a concurrency throttle protects the
  source. **Destination** — provision a new server pre-matched to the source, or
  `d` to pick an existing server as the target. **Connect** — connect sudo on
  **both** ends (the clone is a server-to-server **pull**: the destination pulls
  from the source over SSH using a granted key + agent forwarding, and the source
  key is revoked when it's done). **Clone sites** — a live roster runs the sites
  concurrently, each advancing `create → pull → config → verify → done`. Both
  stacks are handled: **Standard WP** (files via tar-over-ssh, DB via cat-over-ssh,
  wp-config re-stamped for the dest) and **Bedrock** (git-native — create from the
  repo, `composer install` over SSH, pull `uploads` + `auth.json`, re-stamp `.env`
  keeping custom vars). **Verify** — a source-vs-clone drill-down (wp-cli value
  diff + a `--resolve` HTTP check that hits the new server while DNS still points at
  the old one). **DNS cutover** — when you're satisfied, repoint **every** A record
  across each site's domains (apex + additional) to the new server in one batched,
  partial-aware pass; www-style CNAMEs that follow the apex are skipped, not
  clobbered. The clone runs in the **background** — `esc` doesn't abandon it; a
  header badge (`⠹ Cloning <server> — press C`) surfaces the in-flight job and `C`
  on the source reopens the live roster. See
  `docs/2026-06-24_clone-to-server-spec.md`.
- **Connect a new server with a vanity site (`V`).** A freshly-created server has
  no site, so there's nothing to attach an SSH key to and no way for Spinup to
  reach it. Press `V` on a server with no sites to build a small placeholder site
  at the server's own hostname: Spinup writes the DNS A record (Route 53), waits
  for it to resolve, creates the site, enables HTTPS (a free Let's Encrypt
  certificate), hands you off to add your SSH key (the site's **SFTP & SSH → Site
  User**), then publishes a minimal, brand-neutral status page. Press `o` on the
  success screen to open the live site. The whole build runs in the background and
  survives closing the overlay — reopen it with `V`, and a header badge tracks it.
- **Background jobs survive a restart.** Long-running work — a server provision, a
  PHP upgrade, a vanity-site build — is now persisted, so quitting and relaunching
  Spinup reconnects to it instead of forgetting it. SSH-based jobs that can't be
  reconnected (a production DB backup/sync) are clearly flagged as **interrupted**
  on restart rather than silently lost.

### Changed
- **New-server progress shows a live elapsed timer**, and a header badge surfaces
  an in-flight provision (or vanity-site build) from any tab.
- **Servers with no sites are flagged in amber** in the Servers list — an empty
  server is a dead end until it has a site (press `V` to create one).
- **The vanity build's "Wait for DNS to propagate" step now shows a timer.** A
  live count-down (`m:ss left`) ticks through the ~2-minute window; if it lapses you
  can **keep waiting** (`w`) and the timer flips to a count-up (`m:ss elapsed`) from
  that same point so you can see exactly how long it's been — without being prompted
  again. From there, **`c` continues now** (create the site and move on) or **`s`
  skips SSL** (publish over HTTP and add the certificate later).
- **DNS connection resolution re-checks itself instead of trusting a stale cache.**
  Writing the vanity A record (and, later, the clone DNS cutover) used a cached list
  of which zones each connected account serves; a zone you registered *today* wasn't
  in it, so the build failed with a misleading "no editable DNS connection serves
  this zone." Now, when no account matches but one *is* connected for that provider,
  Spinup re-verifies that provider's accounts and retries before giving up — so a
  freshly-registered zone just works, no manual refresh. The cache also expires
  entries after 24h so they refresh on their own. The error messages now distinguish
  "no account connected" from "connected but it doesn't serve this zone."

## [0.8.0] - 2026-06-23

### Added
- **Production media fallback (`m`).** After a `p` DB pull, your local site shows
  broken images because the media library isn't synced. Press `m` on a linked
  WordPress site to drop a small, self-contained mu-plugin that serves any
  **missing-locally** upload straight from production — so images resolve without
  copying a single file. It runs in WordPress (pure PHP), so it works the same on
  any local stack (Valet / Herd / LocalWP / DDEV / MAMP) with no web-server config.
  It decides "missing" from the real document root and redirects to the **same
  path** on production, so it covers page-builder URLs (Elementor inline CSS &
  gallery data), **legacy `/wp-content/uploads` paths** left from a Bedrock
  conversion, and CDN/S3 redirects (production's own routing resolves them).
  Local-only and read-only on production; self-disables on the production domain
  so it's inert if ever deployed. The plugin's presence is its on/off state (no
  config); `m` toggles it and the overlay offers an in-place update when a newer
  version ships. (See "Production media fallback" in the README.)
- **App version, About, and update check.** The header now shows the running
  version next to the wordmark (`◆ Spinup vX.Y.Z`). The `?` help overlay is
  redesigned into a responsive multi-column layout with an **About** column
  (version, how to update, repo). On launch the app checks the latest GitHub
  release (cached on disk for 6h — no background polling) and, when a newer
  release exists, shows a `✦ vX.Y.Z` hint in the header and the About panel.

### Changed
- **The app is now called "Spinup".** Renamed the app's own branding — the
  header wordmark, the help/About panel, and the CLI banner — to **Spinup**, since
  it's a control center for your *SpinupWP account*. References to the SpinupWP
  *service* (the web app via `w`, the API, deep links) are unchanged.

## [0.7.1] - 2026-06-23

### Added
- **Scaffold a post-import hook from the sync screen.** When you press `p` on a
  linked site that has no `bin/sync.d/post-import.sh`, the confirm screen now
  explains what the hook is (it runs after the import + URL rewrite) and offers
  `s` to write an **inert** sample for you — a documented `post-import.sh` with
  the `WEB_DIR` / `SYNC_REMOTE_HOST` / `SYNC_LOCAL_HOST` env contract and common
  examples (Elementor URL swaps, plugin toggles), all commented out so nothing
  runs until you uncomment it. It never overwrites an existing hook.

### Changed
- **Backup (`d`) and sync (`p`) now show progress as a building checklist.** Each
  step (back up local, export, download, import, rewrite URLs, run hook) is listed
  in one bordered panel and gets a `✓` as it finishes, the running step spins, and
  the final result (saved paths, size) appears below the completed stack — so the
  whole operation, including the "done" summary, reads in a single frame. A
  failure marks the exact step that broke with `✕` and shows the error inline.

## [0.7.0] - 2026-06-22

### Added
- **Edit DNS record TTLs — the first DNS write.** From the DNS view, press `⏎` on a
  site's hosting record to open a focused editor and change its TTL (a preset or a
  custom value). This is the prep step for a low-risk server migration: lower the TTL
  before you cut over, then restore it after. Writes go to **AWS Route 53** or
  **Cloudflare** through your connected account, behind a confirm step. An edit-time
  safety check re-reads the live nameservers and **blocks the write** if the account's
  zone isn't the one actually serving the domain — so you can't edit a stale or
  duplicate copy. Route 53 changes are followed to completion; the record shows an
  "updating" status that keeps ticking even if you leave the view.
- **Open the DNS view scoped to one site.** Press `n` on a site (Servers or Search)
  to open the inventory for just that site's domains and records — the view you want
  when migrating a single site. Press `a` inside to expand to the whole server.
- **Download a production database backup.** On a linked WordPress site, press
  `d` in Search to export the production database with `wp-cli` (into a stage file
  *outside* the public webroot), gzip it, download it into the linked copy's
  `sql/` folder, and remove the remote copy. **Read-only on production** and needs
  no local WP-CLI — the export runs on the server. The remote document root and
  SSH target are derived from the API; SSH/scp run non-interactively. A spinner on
  the site's row tracks an in-flight download even after the overlay is closed.
  (See "Database backup & sync" in the README.)
- **Pull production → local DB sync (opt-in).** Press `p` on a linked WordPress
  site to refresh your **local** database from production: it backs up the local
  DB first, exports + downloads production, imports it locally, rewrites
  production URLs → your local URL (`wp search-replace`), and runs an optional
  `bin/sync.d/post-import.sh` hook if the project has one. Works with Standard WP
  and Bedrock, detecting the local WordPress root, local URL (link or `.env`
  `WP_HOME`), and table prefix automatically — no per-site config. **It overwrites
  your local database, so it's off by default**; enable it with `localSync` (a
  `config.json` field, preferred, or the `SPINUPWP_LOCAL_SYNC` env var). Read-only
  on production.
- **Site Control panel.** The Search result's action menu is now grouped
  (Open / Remote / Local / Server) so the growing set of per-site actions stays
  scannable.

### Changed
- **The DNS view is now a migration lens, organized by site.** It shows only the
  records that "count" when you move a site — each **site** on its own line (labeled
  by the site's own domain, even when it's a subdomain), its hosting record's
  type / TTL / value, a `◀ here` flag when the record points at this server, and a
  `+www` tag when `www` simply follows the apex. A site's additional domains nest
  beneath it, so a domain portfolio reads as one site, not many. TTLs are shown in
  **seconds** (e.g. `3600`), and editing happens in place — there's no full-zone
  record list to get lost in.

### Notes
- Only the **TTL** is editable so far (repointing a record's target is a later step).
  Cloudflare **proxied** records are read-only (their TTL is managed by Cloudflare).
  By design the DNS view only ever touches a site's own hosting records — your MX,
  TXT, and other zone records are never shown or modified, so moving a site can't
  take down its email.
- Editing a Cloudflare record needs a token scoped to `Zone.DNS:Edit` (the read-only
  `Zone:Read` token from the host inventory isn't enough).
- The DB backup/sync actions only appear for **WordPress** sites (they use
  `wp-cli`), and only when the site is **linked** to a local copy (the backup's
  destination). The destructive sync additionally requires the `localSync` opt-in.

## [0.6.0] - 2026-06-20

### Added
- **DNS host inventory.** A new read-only DNS module that answers "where is each
  domain's DNS hosted?" — the inventory you'd otherwise build by hand to migrate
  or clone a site. Press `n` on a site to look up its domains' hosts; press `N`
  on a server for a full, zone-keyed inventory of every domain on it. The unit is
  the **zone**: `www` and the apex collapse together, and a separate-TLD redirect
  (e.g. an alternate domain) surfaces as its own zone with its own host, so a full
  portfolio move doesn't miss anything. Hosts are detected from a live nameserver
  lookup (no `dig` dependency) and labeled (Cloudflare, AWS Route 53, GoDaddy,
  …), falling back to the nameserver domain for anything unrecognized. Results
  are cached with a visible age; `r` refreshes.
- **DNS access detection.** Each zone also shows whether you can **edit** it:
  `✓` editable · `↗` web only · `○` needs key · `·` unknown. A zone is `✓` only
  when a connected account of the provider that actually serves it (its live
  nameservers) holds it — so a stale or duplicate zone in another account doesn't
  give a false green. With more than one account connected, an **ACCOUNT** column
  names the owning account.
- **Connect DNS providers.** Press `c` on a zone to manage credentials for its
  provider — **AWS Route 53** (an access key for an IAM user scoped to Route 53
  reads), **Cloudflare** (a `Zone:Read` scoped token), or **GoDaddy** (a
  Production API key). Multiple accounts per provider are supported, with a
  two-pane drill-down into each account's zones. Credentials are verified on the
  spot (only stored if they work) and kept in `config.json` (chmod 600); standard
  environment variables (`CLOUDFLARE_API_TOKEN`, `AWS_ACCESS_KEY_ID` /
  `AWS_SECRET_ACCESS_KEY`, `GODADDY_API_KEY` / `GODADDY_API_SECRET`) are honored too.
- **GoDaddy web fallback.** GoDaddy's API is only available to larger accounts, so
  a GoDaddy zone shows `↗` and `w` (from the inventory or the connect overlay)
  opens your GoDaddy **Clients hub** and copies the domain to your clipboard —
  with an in-context note on the assumed Delegate-Access workflow.
- **Masked secret entry.** Tokens and secret keys are masked as you type, in both
  the DNS provider forms and the first-run **API-token onboarding** screen.

### Notes
- The DNS module is **entirely read-only** — it lists hosts and verifies access;
  it does not change any DNS records (editing is a later phase). Provider
  credentials are optional: without them you still get the full host inventory,
  just without the editable/account columns.

## [0.5.0] - 2026-06-19

### Added
- **Link local working copies.** Press `L` on a site (Servers / Stacks / Search)
  to link it to its local checkout — a path plus the local URL where you serve it.
  The site's details gain a "Local" field, and you can open the copy with `t` (a
  terminal at the path) or `v` (its local URL in your browser).
- **Auto-discover local copies.** Press `S` in the Stacks tab to scan one or more
  folders and match their subdirectories to sites — by git remote, Bedrock
  `WP_HOME`, or folder name — then batch-link the matches. Add scan folders inline
  (comma-separated) the first time.
- **"Needs a local copy" report.** Press `f` in the Stacks tab for the managed
  sites you have no usable local copy for (never linked, or a missing path),
  alphabetical and filterable by stack with `←/→`; `a` trims to the ones needing
  attention (pending updates).
- **Local drift at a glance.** A linked, on-disk site shows `⇡N unpushed` /
  `● uncommitted` in the context strip (read from the local repo; no network).
- **SSH into a site.** Press `s` on a site to open a new terminal already running
  `ssh` into it (`{site_user}@{server_ip}`).
- **Glanceable row markers.** `◆` marks sites with a linked local copy and `↑N`
  shows pending WordPress updates, across the Servers / Stacks / Search lists.
- **"Explain this screen."** Press `i` on any view for a plain-language guide to
  what each pane is and what every key does there.
- **Per-view subtitles** under the tab bar describing each screen and its key actions.

### Changed
- **Outcome-oriented key labels:** "detect" → "identify app", "scan local" →
  "find local copies", "upgrade PHP" → "change PHP".
- **Terminal actions open *your* terminal**, detected from `$TERM_PROGRAM` (e.g.
  iTerm), not a hardcoded Terminal.app; override with a `terminalApp` config/env value.
- **New config keys:** `localRoots` (folders to scan) and `localSites` (per-site
  link: path + local URL). The local URL is tool-agnostic (Valet, Cove, LocalWP,
  Herd, DDEV, …); an older `valetUrl` key is read and migrated automatically.

### Notes
- All new actions are read/local-only — no new SpinupWP API writes.
- "Open a terminal" and SSH script iTerm or Terminal on macOS; other terminals
  fall back to Terminal.app.

## [0.4.0] - 2026-06-18

### Added
- **Server actions: reboot + service restarts.** Press `a` on a server (Servers
  tab or a Search result) to reboot it (`POST /servers/{id}/reboot`) or restart a
  service — Nginx / PHP-FPM / MySQL / Redis (`POST /servers/{id}/services/{svc}/restart`).
  Pick → confirm → the event is tracked to completion in the store, so closing the
  overlay leaves it running and the server's row keeps a spinner (same model as PHP
  upgrades). Reboot's confirmation calls out whole-server downtime for all sites on
  it; a service restart is a brief blip. Needs a Read/Write token.
- **Reboot visibility + "why".** Servers needing a reboot show a `↻rbt` badge in the
  Servers list (the Dashboard already listed them). Because the API only exposes a
  `reboot_required` boolean with no reason, the actions overlay reads Ubuntu's
  `/var/run/reboot-required` + `.pkgs` over SSH (read-only, reusing the health
  connection) and shows the pending packages — typically a kernel/security update —
  labeled as OS-level context, not SpinupWP's internal logic. ServerDetail's
  "Reboot" field shows the same summary once probed.

## [0.3.0] - 2026-06-18

### Added
- **Upgrade a site's PHP version — the first write action.** Press `u` on a site
  (Servers / Stacks / Search) to pick a PHP version and apply it
  (`PUT /sites/{id}/php`); the resulting upgrade event is polled to completion.
  The picker is built dynamically from the (network-refreshed)
  [endoflife.date](https://endoflife.date) schedule — so new releases appear on
  their own — with the current version marked and EOL versions flagged; it is
  **not** filtered to versions already installed, since SpinupWP installs one on
  demand. Tracking lives in the app store, so closing the modal leaves the
  upgrade running: the site's row shows a spinner and target version (`→8.3`)
  until it settles (or flags `⬆!` on failure), and the detail panel mirrors the
  in-progress state. A site whose server has a pending platform upgrade is
  blocked with a pointer to the `w` web deep link.
- **Search actions mode.** In the Search tab, press `Tab` (or `→`) to hand focus
  from the search box to the selected result's action menu — `o` open, `w`
  SpinupWP, `u` PHP upgrade, `h` health — and `←` / `Esc` to return to typing.
- **Server upgrade visibility + SpinupWP deep links.** Servers with a pending
  SpinupWP platform upgrade show an `⬆upg` badge in the Servers list and a
  "SpinupWP upgrade" field in the detail panel. Press `w` to open the selected
  server (or site) directly in the SpinupWP web app — useful for actions the API
  can't perform, like running the upgrade. Requires `accountSlug` in config
  (`SPINUPWP_ACCOUNT_SLUG`); falls back to the dashboard root if unset.

### Changed
- **PHP EOL flagging is now date-driven, not a hard-coded version cutoff.** A
  version is flagged once its real end-of-life date is past the current date, so
  it self-corrects as the calendar advances (e.g. 8.2 flips on 2027-01-01 with
  no code change). Dates come from an embedded php.net table (offline default)
  refreshed from [endoflife.date](https://endoflife.date) and cached to
  `~/.config/spinupwp-tui/php-eol.json`; unknown versions are never guessed.

### Fixed
- The `upgrade_required` server field was mislabeled "OS upgrade"; it's a
  SpinupWP **platform** upgrade (not Ubuntu), now labeled accordingly.

### Notes
- The PHP upgrade is the first **write** feature and needs a SpinupWP
  **Read/Write** token. With a Read Only token the action returns a clear "token
  is read-only" message and nothing changes; the entire read path keeps working.

## [0.2.0] - 2026-06-18

### Added
- **Site stack detection + Stacks tab (Tier 1).** Classifies every site as
  Standard WP, Bedrock, or Non-WP from data already fetched (no SSH): non-WP →
  Non-WP, WP with a `/web/` webroot → Bedrock, any other WP → Standard WP. Adds
  a color-coded stack tag to the Servers and Search site lists, a "Stack" field
  in the site detail panel, and a new **Stacks** tab (key `3`) showing fleet
  composition (counts + bars), drill-down into the sites of a selected stack,
  and the fleet-wide PHP version distribution with end-of-life versions flagged.
- **Tier-2 stack probe (`d` / `D`).** On-demand, read-only SSH probe that
  inspects a site's filesystem to name what the API can't: WordPress (with
  version), Bedrock, WHMCS, Laravel, and Static HTML. `d` probes the selected
  site (in the Stacks and Servers tabs); `D` probes the entire selected stack,
  in list order, with bounded SSH concurrency. Detected results show in the
  Stacks list, the Non-WP breakdown, and the site detail panel.
- **Probe-aware composition.** A conclusive probe overrides the API's
  classification, so sites the API mislabels (e.g. WordPress installed outside
  SpinupWP's installer reports `is_wordpress=false`) move into their true
  bucket; counts shift toward reality as you probe. The Non-WP bucket expands
  into named sub-rows (WHMCS / Laravel / Static HTML / Unknown / unprobed).
- **Probe cache.** Results are cached to disk
  (`~/.config/spinupwp-tui/stack-cache.json`), hydrated at startup and written
  through (serialized) per probe, so detections survive restarts without
  re-running SSH.

### Changed
- Tab keys shifted to make room for Stacks: Search is now `4`, Events is `5`.

### Fixed
- Capital-letter shortcuts (`D`, and the previously-dead `G` jump-to-bottom) now
  register correctly — OpenTUI delivers letters lowercased with a shift flag, so
  key matching is normalized accordingly.

## [0.1.0] - 2026-06-18

Initial tagged release.

### Added
- Fleet dashboard: connection status, disk-usage bars, pending reboots/OS
  upgrades, WordPress update counts, and a recent activity feed.
- Server & site browser: three-pane navigator with full site details (PHP
  version, HTTPS, page cache, backups, Git deployment, WP updates).
- Global fuzzy search across every server and site by name, domain, or IP.
- Events feed with per-event detail and output.
- Live server health view (press `h`): CPU aggregate/per-core/sparkline, load,
  memory/swap, disk mounts, and top processes over SSH.
- Open-in-browser for sites (press `o`).
- Global `spinup` command with `login`, `where`, `help`, and `version`
  subcommands, plus first-run onboarding that validates and saves a token.

### Notes
- Read-only release: works with a SpinupWP **Read Only** API token.

[Unreleased]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.6...HEAD
[1.4.0-alpha.6]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.5...v1.4.0-alpha.6
[1.4.0-alpha.5]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.4...v1.4.0-alpha.5
[1.4.0-alpha.4]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.3...v1.4.0-alpha.4
[1.4.0-alpha.3]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.2...v1.4.0-alpha.3
[1.4.0-alpha.2]: https://github.com/mwender/spinupwp-tui/compare/v1.4.0-alpha.1...v1.4.0-alpha.2
[1.4.0-alpha.1]: https://github.com/mwender/spinupwp-tui/compare/v1.3.0...v1.4.0-alpha.1
[1.3.0]: https://github.com/mwender/spinupwp-tui/compare/v1.2.2...v1.3.0
[1.2.2]: https://github.com/mwender/spinupwp-tui/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/mwender/spinupwp-tui/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/mwender/spinupwp-tui/compare/v1.1.2...v1.2.0
[1.2.0-alpha.1]: https://github.com/mwender/spinupwp-tui/compare/v1.1.2...v1.2.0-alpha.1
[1.1.2]: https://github.com/mwender/spinupwp-tui/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/mwender/spinupwp-tui/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/mwender/spinupwp-tui/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/mwender/spinupwp-tui/compare/v0.28.0...v1.0.0
[0.28.0]: https://github.com/mwender/spinupwp-tui/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/mwender/spinupwp-tui/compare/v0.26.1...v0.27.0
[0.26.1]: https://github.com/mwender/spinupwp-tui/compare/v0.26.0...v0.26.1
[0.26.0]: https://github.com/mwender/spinupwp-tui/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/mwender/spinupwp-tui/compare/v0.24.4...v0.25.0
[0.24.4]: https://github.com/mwender/spinupwp-tui/compare/v0.24.3...v0.24.4
[0.24.3]: https://github.com/mwender/spinupwp-tui/compare/v0.24.2...v0.24.3
[0.24.2]: https://github.com/mwender/spinupwp-tui/compare/v0.24.1...v0.24.2
[0.24.1]: https://github.com/mwender/spinupwp-tui/compare/v0.24.0...v0.24.1
[0.24.0]: https://github.com/mwender/spinupwp-tui/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/mwender/spinupwp-tui/compare/v0.22.3...v0.23.0
[0.22.3]: https://github.com/mwender/spinupwp-tui/compare/v0.22.2...v0.22.3
[0.22.2]: https://github.com/mwender/spinupwp-tui/compare/v0.22.1...v0.22.2
[0.22.1]: https://github.com/mwender/spinupwp-tui/compare/v0.22.0...v0.22.1
[0.22.0]: https://github.com/mwender/spinupwp-tui/compare/v0.21.2...v0.22.0
[0.21.2]: https://github.com/mwender/spinupwp-tui/compare/v0.21.1...v0.21.2
[0.21.1]: https://github.com/mwender/spinupwp-tui/compare/v0.21.0...v0.21.1
[0.21.0]: https://github.com/mwender/spinupwp-tui/compare/v0.20.1...v0.21.0
[0.20.1]: https://github.com/mwender/spinupwp-tui/compare/v0.20.0...v0.20.1
[0.20.0]: https://github.com/mwender/spinupwp-tui/compare/v0.19.1...v0.20.0
[0.19.1]: https://github.com/mwender/spinupwp-tui/compare/v0.19.0...v0.19.1
[0.19.0]: https://github.com/mwender/spinupwp-tui/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/mwender/spinupwp-tui/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/mwender/spinupwp-tui/compare/v0.16.1...v0.17.0
[0.16.1]: https://github.com/mwender/spinupwp-tui/compare/v0.16.0...v0.16.1
[0.16.0]: https://github.com/mwender/spinupwp-tui/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/mwender/spinupwp-tui/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/mwender/spinupwp-tui/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/mwender/spinupwp-tui/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/mwender/spinupwp-tui/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/mwender/spinupwp-tui/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/mwender/spinupwp-tui/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/mwender/spinupwp-tui/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/mwender/spinupwp-tui/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/mwender/spinupwp-tui/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/mwender/spinupwp-tui/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/mwender/spinupwp-tui/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/mwender/spinupwp-tui/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/mwender/spinupwp-tui/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mwender/spinupwp-tui/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mwender/spinupwp-tui/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mwender/spinupwp-tui/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mwender/spinupwp-tui/releases/tag/v0.1.0
