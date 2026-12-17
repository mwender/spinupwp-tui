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
