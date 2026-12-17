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
