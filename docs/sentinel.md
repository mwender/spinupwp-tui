# Sentinel

Sentinel watches your fleet, works out what actually broke, and writes it up. Uptime monitoring tells you a domain is down. Sentinel tells you why, on your phone, with a report waiting when you look. It also notices what monitoring can't see: a crawler that stopped arriving, a cache that stopped hitting, a server that stopped updating.

It builds on [Beacon](beacon.md) for paging, [Scheduler](scheduler.md) for its clock, and [Uptime Kuma](uptime-kuma.md) for detection.

## Turn it on

In the app, go to the Modules tab (`6`), select Sentinel and press `⏎`. It shows what it would do, then applies when you press `y`. From a terminal:

```sh
spinuptui sentinel attach --plan    # which Kuma monitors it would adopt
spinuptui sentinel attach --apply
spinuptui sentinel setup --plan
spinuptui sentinel setup --apply
```

Setup needs a Beacon channel, Scheduler's dispatcher and a Kuma connection, and tells you which is missing. It ends with one real check of Kuma. The first check starts from now, so past events don't page you.

`attach` is read-only toward Kuma and your servers: it never creates or edits a monitor and never touches a push token. Exact name matches attach automatically. A hand-made monitor on one of your domains is listed as a likely match, and attached only with `--include-likely`.

## What happens when something goes down

1. **Every 5 minutes** Sentinel reads Kuma's events. Down events on the same server become one incident.
2. **You get a page right away.** It's silent when Kuma already paged you for those monitors, because Sentinel's job is the "why" that follows.
3. **It gathers the evidence:** the events, the server and its sites, an HTTP check of each affected domain, and a read-only look at the load.
4. **If you've set up an agent, it investigates,** read-only, through `ssh-exec`, and its report replaces the bare evidence.
5. **You get the gist,** and the report is saved under `sites/<domain>/incidents/`. With a board set up, it's posted there too. Every report opens with two plain lines, **Problem** and **Fix**, and the page leads with them, so you can stop there unless you want the detail.

Without an agent you still get the page, the evidence as a write-up, and the digest.

### Repeats get an update, not a new report

If the same domain and monitor kind went down in the last 6 hours (`sentinel.recurrenceHours`), the repeat is an **update**. The agent gets the earlier report, checks what's different this time, and says whether the earlier conclusion still holds. Its answer is added to that report under a dated `## Update` heading, so a problem that keeps coming back stays one report. On a team board it's a comment on the original post.

A second look is worth it: a problem an hour later is often still unfolding, and the second run can find what the first couldn't. The page for a repeat is silent, and the third in 24 hours makes a sound. Updates count toward the daily limit, and the digest counts them by site. This never suppresses anything Kuma sends.

### When a diagnosis can't finish

Nothing waits silently. `/incidents` on the pager, `spinuptui sentinel list --open` and the digest all show what's queued, waiting or stuck.

| What happened | What Sentinel does |
|---|---|
| The agent's login lapsed | Pages once with the fix, retries every 30 minutes, and works through the queue when it's back |
| The agent couldn't do the work | Marks it `blocked`, says what's needed, offers **Run again** |
| An update's original never got a report | Diagnoses it from scratch instead |
| It failed or timed out | Tries once more, then marks it `failed`, with **Run again** |
| The day's limit is reached (`sentinel.maxDiagnosesPerDay`, default 15) | Pages once; the rest wait |
| Kuma can't be read | Retries for two minutes, then Scheduler pages you once, and again on recovery |

A tap on the pager only queues the incident. It can't add permissions.

## What the agent can do

Claude Code is the tested agent. Codex's read-only sandbox blocks the network `ssh-exec` needs, so treat it as unproven.

The agent reads logs that strangers can write to, so its limits are enforced by what it's able to do, not by what it's told. It reads servers only through `spinuptui ssh-exec`, which refuses writes and logs every attempt. It can edit `sites/` in the workspace. It can't post anything, push, or run any other `spinuptui` command. Sentinel saves its final message as the report and does the posting itself. To allow more, set `sentinel.diagnosis.allow` in `config.json`.

## Your workspace

Write-ups live in `~/SpinupTUI/sentinel/`:

```
sites/<domain>/SITE.md
sites/<domain>/incidents/YYYY-MM-DD-<slug>.md
expectations.json
trends.csv
```

If that folder is in a git repository, Sentinel commits only its own folder and pushes, after each report and each digest. Reports can quote logs, so treat them as private. Sentinel keeps a `.gitignore` there so that log excerpts the agent pulls (`sites/<domain>/logs/`) and any `.env` file stay on this machine.

**Your own playbook goes beside them.** Put an `AGENTS.md` in the folder and the agent reads it before every diagnosis, ahead of Sentinel's built-in guidance: who may be investigated, where your notes are, anything particular to your fleet. A `notes/` folder for what your fleet has learned works well, with `AGENTS.md` pointing to it.

To keep an existing playbook where it is, set `--workspace <dir>`. The agent works from there instead. A workspace elsewhere is never committed for you.

## Post reports to a team board

Press `b` in Sentinel's setup, or run:

```sh
spinuptui beacon setup basecamp
spinuptui sentinel setup --report-to board --apply
```

It finds the [Basecamp CLI](https://github.com/basecamp/basecamp-cli) and tells you how to install it if it's missing, shows who reports will post as, and lets you pick the project and who to @-mention from that project's people. It can post a test message first, which is a real post that the project's people may be notified of.

This is for your own team's record, so pick a project only your team is in: everyone in the project can read the reports. Agent output is never sent to a client. If a post fails, the page says so and the report is safe on disk; retry with `spinuptui sentinel post <incident>`. A post is never retried automatically, because Basecamp can't tell a retry from a second post.

### Who reports post as

Reports post as whichever Basecamp account the CLI is logged in to. If that's you, it works, but every report looks like you wrote it, and an @-mention may not notify its own author. Most teams use a separate Basecamp user. Posting as yourself is fine if you'd rather, and a separate user may take a seat on your plan.

To log the CLI in as a separate user, run this in a terminal on the Mac itself:

```sh
basecamp auth login --no-browser
```

1. Open the link it prints in a private window (Incognito). In a normal window, you're probably already signed in as yourself, and you'd connect your own account.
2. Sign in as the separate user. The page then says you're connected, and the terminal finishes the login.

**Not over SSH.** An SSH session can't use the Keychain, so `basecamp auth login --remote` saves its login in a plaintext file, `~/.config/basecamp/credentials.json`, and only SSH sessions read that file. The Mac's own sessions, including the one that posts the reports, don't, so reports would fail even though setup over SSH shows you as logged in. On a headless Mac, log in over Screen Sharing instead. If you've already logged in over SSH, run `basecamp auth logout` over SSH to clear the login from that file.

Setup shows the account before you choose a project, so you'll see if the wrong one connected. To change it, run `basecamp auth logout` and log in again.

### If the login can't be confirmed

Over SSH, or in an agent's shell, the login can't be confirmed even when it's fine, because those sessions can't read the Keychain. So you can still save the board by giving its project ID or any URL from the project, and the morning digest's Board line tells you whether it works.


## What the reports tell you to do

Every report ends with what to do about it, and Sentinel keeps those recommendations as a to-do list, so they don't get lost between reports. Each to-do gets an ID (`T-41`), a kind (`nginx`, `monitoring`, `plugin`, `server`, `sentinel`, `decision`, `watch`, or `note` for something the agent did itself), a scope (a site, a server, or the whole fleet), and a state: open, done, won't fix or snoozed.

- **The agent sees the list before it investigates:** the open, snoozed and recently closed items for the sites on that server, the server itself and the fleet, with your latest comment on each. It refers to an item already on record by its ID instead of writing it up again, and the report's bullets carry those IDs.
- **Your decisions stick.** Mark something won't fix, with a reason, and Sentinel stops recommending it. If the evidence later argues for it, it says so once, as a comment on that item.
- **A fix that didn't hold comes back.** If something marked done is back, the agent reopens it, and the page that announces the report says so. That's the only change the agent can make: closing, won't-fixing and snoozing are yours.
- The page for each report lists the items it created or confirmed, and the digest has a line with what's open, by kind, and what changed.

Work the list on the **Reports** tab (`7`). It shows one thing at a time: `⏎` goes in, `esc` comes back.

1. **Pick a place.** The first screen lists the sites and servers with open jobs, the worst first, with how many jobs each has, how many are urgent, and how many [Samurai](samurai.md) can fix. `/` finds a site by name.
2. **Pick a job.** They're grouped by what you'd do: urgent, what Samurai can fix, your call (a decision), and by hand.
3. **Do it.** The job's screen says what's wrong and what the fix does, with the main action already selected. The everyday actions are listed under it, and **More…** has the rest: snooze, won't fix (the reason is required, because Sentinel reads it), comment, and the job's history. The letter beside an action runs it directly.

**What doesn't need you is out of the way, at the bottom of the first screen:** Sentinel's notes (the `sentinel` and `watch` kinds: how to tune it, and what to look at if something happens again), snoozed and closed jobs, and every report, newest first. The counts leave the notes out. `o` opens a report's file.

**Urgent means waiting a day could cause real harm**, such as exposed passwords or a site losing orders. Sentinel sets it, on a new to-do or one already on record.

A site with open jobs says so in its details on the Servers tab, and `⏎` on it opens that site's jobs.

Or work it from the command line:

```
spinuptui todos list [--state open|done|wontfix|snoozed|all] [--kind <kind>] [--site <d>] [--server <host>]
spinuptui todos show T-41
spinuptui todos done T-41 "Added the monitor"
spinuptui todos wontfix T-12 "Only paying clients get monitors"
spinuptui todos snooze T-7 --until 2026-12-01
spinuptui todos comment T-41 "Waiting on the client"
spinuptui todos reopen T-41
```

### Talk a to-do over with Claude

Choose **Work on it with Claude** on a job (or press `a`), or run `spinuptui todos session T-12`, and SpinupTUI starts a Claude Code session for it on this machine, named `Samurai (T-12): <title>`. Open it from the Claude app's session list (it uses Remote Control) and carry on the conversation from any device. The session starts by reading the to-do's reports and tells you what it thinks the problem is, what it would do, and what it needs from you. It changes nothing until you say so.

- **It runs where the work is:** Sentinel's folder, with the reports, every `SITE.md` and your `AGENTS.md`. For a site's plugin or nginx to-do, it runs in the site's linked local copy instead, if SpinupTUI knows one (`L` on the site).
- **One conversation per to-do.** Press `a` again and you get the same session: the running one, or the old one resumed and told what has changed on the to-do since.
- **Idle sessions are stopped for you.** Sentinel's tick stops a session once it has been idle for 30 minutes after its to-do is closed, or for a day while the to-do is open. A session that's working is never stopped. When a session marks its to-do done, it tells you this in its reply. A stopped session's conversation is kept, and `a` brings it back.
- **Its worktree is cleaned up when its work is on main.** A session may work in a git worktree. Once the to-do is closed and the session stopped, the worktree is removed, but only when it has no uncommitted changes and every file it changed reads the same on the remote's main. Otherwise it's kept, and noted in Sentinel's `todo-sessions.log`.
- **A session that can't log in is stopped and reported.** If Claude Code on this machine has no usable login when a session starts, the session would otherwise sit idle and never reach the Claude app. SpinupTUI spots Claude Code's login error, stops the session, and tells you to check `claude auth status`; pressing `a` again then starts a fresh session. It can also happen for a moment while Claude Code renews its login, in which case trying again is enough.
- **Claude Code has to be allowed in that folder first.** The first time, SpinupTUI tells you to run `claude` there once and accept the trust prompt.
- **You choose how often it asks, with "Claude asks" under a job's More… (`p`).** At the default, "Claude asks: every step", the session asks in the Claude app before each command it runs, even a read. Press `p` for "Claude asks: before changes": the session investigates on its own, and still asks you in the conversation before it changes a server, a monitor, DNS, or a site's code or settings. That second check comes from the session's instructions, not from Claude Code, so it holds either way; with prompts off it's the only check. The setting applies to the next session you start or resume, not to one already running, and is saved as `sessionPermissionMode` under `sentinel` in `config.json` (`bypassPermissions` when prompts are off).

A Claude session working on a to-do signs its changes `--as claude` (`claude@<machine>`), so its notes are kept apart from yours: Sentinel reads them as another agent's findings, and only you can mark something won't fix or snooze it.

**Where it's kept:** `~/SpinupTUI/sentinel/todos.jsonl`, wherever your workspace is, so it's backed up with your SpinupTUI folder. It's a log that's only ever appended to, one line per change, and a `.gitattributes` beside it lets git merge two machines' changes without a conflict. You can read it with `cat` or `jq`. Only the station creates to-dos; any machine can comment on them or change their state.

If the agent's list at the end of a report can't be read, the report is still saved, with the list left in it, and the page tells you. Fix the list in the report by hand and run `spinuptui todos import <report>`.

## The daily digest

At 08:00 Sentinel sends one message: station health, the last 24 hours, and your checks. It's silent unless something needs you. A flag appears under **New** on the day it trips and under **Ongoing**, with its age, after that. If you've decided a flag is fine, `spinuptui sentinel expect ack <id>` turns it into a count. Preview it any time with `t` on the Modules tab or `spinuptui sentinel digest --dry-run`.

Server updates are checked automatically: one site per server, one attempt per day.

## Expectations

Checks for failures uptime monitoring never sees. They run with the digest and report on the previous full day.

```sh
spinuptui sentinel expect add crawler --type log-count --domain example.com \
  --match "SomeCrawler/1.1" --min 6000 --label "SomeCrawler" --note "baseline ~11,000/day"
spinuptui sentinel expect check crawler
```

| Type | Options | Flags when |
|---|---|---|
| `log-count` | `--match`, `--min`, `--trend` | yesterday's count is below `--min`. `--trend` adds to `trends.csv` |
| `load-shape` | `--threshold` | load stayed over the threshold for 30 minutes or more |
| `cache-hit` | `--host`, `--paths /,/?one=param` | a path's second request isn't a cache HIT |
| `warmer` | `--log-glob` | the newest warmer log queued nothing |
| `status` | `--url`, `--expect 410` | the URL returns anything else |

`--expires YYYY-MM-DD` retires a check that exists because of one fix. A check that can't run reads "unverified", never a pass.

## Pausing

`p` on the Modules tab pauses for 2 hours, or use `spinuptui sentinel pause --for 4h`, up to `7d`. A pause always ends by itself. Events during it are noted and not acted on. Taking a site offline through SpinupTUI needs no pause: it already opens a Kuma maintenance window.

## One account at a time

Sentinel watches the active account. `status` warns if another account on the machine has monitors it isn't covering.

## Moving from your own watcher

Shadow mode runs the real logic and writes what it would have done to `shadow.log` in Sentinel's state folder, with no pages, agent runs or posts. Run it beside your old setup for a few days, then stop the old watcher and hand over at the exact point it stopped:

```sh
spinuptui sentinel setup --shadow --apply
# later, with the old watcher stopped:
spinuptui sentinel go-live --since "2026-10-30 13:34:05"
```

Events before that UTC time were the old watcher's, and events after it are Sentinel's.

## Commands

```
spinuptui sentinel status | list [--open] | show <incident>
spinuptui sentinel diagnose <incident> | post <incident>
spinuptui sentinel tick [--dry-run] | digest [--dry-run]
spinuptui sentinel pause --for <time> | resume
spinuptui sentinel expect list | add | check <id> | remove <id> | ack <id>
spinuptui todos list | show | done | wontfix | snooze | comment | reopen | import
```
