# Inspect a deployment

```sh
spinuptui inspect deploy example.com --after 2026-12-16T12:00:00Z
```

`inspect deploy` uses the SpinupWP API and works with a read-only token. Use
`--server <name>` to pick a server when the domain matches multiple sites. The
name can be the server's full name or its first label. The command defaults to
the last 24 hours. `--after` takes an ISO timestamp with a timezone and includes
events created strictly after that time.

The JSON object includes the site's primary `domain`, its `siteId`, and `git`
settings (`repo`, `branch`, `pushEnabled`, and `scriptState`). Repository locators
omit credentials, query strings, and fragments. A site with Git disabled has a
null repo and branch, with push-to-deploy off.

The deploy script check reports `absent` for an empty or unconfigured script,
`unbounded_composer` for direct Composer `update`, `require`, or `remove` commands,
and `no_unbounded_composer` when the supported commands contain none of those
actions. `unknown` covers an unavailable script and commands the check cannot
interpret, including shell wrappers. This is a static check. It cannot verify
that a lockfile exists or inspect code that Composer hooks run.

`deployments` lists Git fetches (`git_deploy`) and deploy script runs
(`deploy_script`), newest first. Each row has the event ID, the SpinupWP status,
UTC timestamps, and a commit hash if SpinupWP provides one. The command omits
script text, deployment webhook URLs, and event logs.

`eventState` reports the latest matching event as `pending`, `succeeded`, or
`failed`. For a site with a configured deploy script, a successful Git fetch
without a later script event reports `pending` during the first minute after
the fetch finishes and `unknown` after that. The Git fetch's own status remains
visible in `deployments`.

`historyComplete` says whether the site history covers the requested window.
The latest state can still be known when only older history is incomplete.
`missing` requires a complete window with no matching events. A gap that
could hide the latest event or an unfamiliar status returns `unknown`.

The command reads up to ten pages of the account's event feed. It drops duplicate
event IDs and can make up to nine additional reads with shifted page boundaries
to recover events with the same timestamp.

The command writes one JSON object to stdout. Exit code 0 means the observation
was returned, including a failed deployment or an incomplete history. Exit
code 1 returns `{ok:false, reason, message}` for a usage, lookup, or API error.

## Inspect a WordPress stack

```sh
spinuptui inspect stack example.com --server web1
```

`inspect stack` uses the same domain and optional server lookup as `inspect deploy`.
It requires SSH access and uses WP-CLI with the site's configured PHP version when
available. It probes for the real core directory, including a Bedrock `web/wp`
layout. A WordPress hint without readable core or an unusable WP-CLI configuration
returns `kind: "unknown"` with a `reason`. A readable site with no WordPress evidence
returns `kind: "not_wordpress"`.

Every observation includes `schemaVersion`, the primary `domain`, `siteId`,
`kind`, and `observedAt` in UTC. For `kind: "wordpress"`, `manifest` contains its
own `schemaVersion`, `wordpressVersion`, `coreUpdateState`, `coreUpdateVersion`,
and `plugins`. Plugin rows contain `slug`, `status`, `version`, `updateState`,
and `updateVersion`. Network-active
plugins report `active`. Must-use plugins and drop-ins report `must-use` and
`drop-in`. A missing installed version is `null`.

An update state of `available` includes the offered version. `none` means the
check found no usable update. `unknown` means the result could not be verified
for that installed version. A recorded core offer for the installed version
can still be `available` if a refresh fails. Older WP-CLI can report success
when a failed request leaves an earlier “latest” response in the cache. Both
`none` and `unknown` give a `null` offered version. Must-use plugins and drop-ins
report `none` because they fall outside WP-CLI's regular plugin update list.

`offersState` summarizes core and regular plugins as `known` when every item has
an answer, `partial` when some do, and `unknown` when none do. Use each item's
state to decide whether the offer is usable.

The command runs WordPress's normal update check, like SpinupTUI's Plugins &
Themes screen. It refreshes WordPress's update cache, and the changes the command
controls are limited to that refresh. WordPress loads plugins so vendor updaters
can supply offers. The command skips themes. If the plugin list fails, it retries
once without regular plugins and reports `pluginsSkipped: true`. The fallback
still reports installed versions and leaves regular plugin offers unknown.
WordPress's configuration, must-use plugins, and drop-ins can still load.

`manifestHash` is the SHA-256 of the compact UTF-8 JSON of `manifest`, with plugin
rows sorted by slug. Compare hashes before acting on an earlier observation to
detect a change in the installed versions, activation status, or update states
and offers.

The command writes one JSON object to stdout. Exit code 0 means an observation
was returned, including `unknown` and `not_wordpress`. Exit code 1 returns
`{ok:false, reason, message}` for usage, lookup, or SSH connection errors.

## Inspect recent backups

```sh
spinuptui inspect backup example.com --server web1
```

`inspect backup` reads the SpinupWP API with a read-only token. It uses the same
domain lookup and optional server selector as `inspect deploy`. The JSON object
includes the primary `domain`, `siteId`, and `backups` settings. The `database`
and `files` flags show which backups are enabled. Flags the API omits, an
unavailable `nextRunAt`, and an unavailable or disabled `retentionDays` are
returned as `null`.

`receipts` contains the latest observed completed event for each archive type,
ordered by finish time. One event can provide both receipts. Each row has an
`eventId`, UTC `finishedAt`, and `database` and `files` objects with `present`
and `sizeBytes`. A `present` archive is one SpinupWP reported making. A receipt
cannot establish whether a restore will work. Sizes come from the event's size
line and can be approximate because SpinupWP displays rounded values. The command
converts decimal units such as MB and binary units such as MiB to bytes. Missing
or unrecognized sizes are `null`. The response omits event logs and storage
locations.

`latestAttempt` reports the most recent attempt by creation time, with its
`eventId`, nullable `finishedAt`, and `state`. The state is `completed`,
`failed`, `running` (including queued work), `missing`, or `unknown`. A newer
failed or running attempt stays visible when older completed receipts exist.

`historyComplete` reports whether the feed covered the search window.
`receiptState` is `found` when there is a usable receipt, `missing` when a
complete window contains no receipt evidence, or `unknown` when there is no
usable receipt and incomplete history or unreadable evidence prevents a
conclusion. An incomplete feed can still provide a receipt. Check
`historyComplete` before assuming that every recent receipt was seen.

The command looks back eight days by event creation time. This covers a weekly
backup schedule plus a day for timing variation. The API check on a 140-site
account reached the cutoff in 12 pages. The command allows up to 16 pages of
100 events for busier periods, with up to 15 additional reads to resolve
duplicate events at same-timestamp page boundaries.

The command writes one JSON object to stdout. Exit code 0 means an observation
was returned. Exit code 1 returns `{ok:false, reason, message}` for a usage,
lookup, or API error.
