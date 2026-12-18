# Site inspection

```sh
spinuptui inspect site --all
spinuptui inspect site example.com
```

The command reads the active SpinupWP account and its configured Uptime Kuma
connection. It prints one JSON object to stdout and makes no changes. It uses the
paginated sites and servers lists and a single Kuma connection. It needs no SSH
access. A domain can be a primary or alternate domain. Use `--all` to distinguish
sites by ID when they share a domain.

```json
{
  "ok": true,
  "schemaVersion": 1,
  "observedAt": "2026-12-16T12:02:00.000Z",
  "sources": { "sites": "complete", "servers": "complete", "kuma": "complete" },
  "sites": [
    {
      "domain": "example.com",
      "alternateDomains": ["www.example.com"],
      "siteId": 42,
      "serverId": 7,
      "serverName": "web1",
      "isWordPress": true,
      "git": { "repo": "ssh://git.example.com/team/example.git", "branch": "main", "pushEnabled": true },
      "backups": { "database": true, "files": false, "nextRunAt": "2026-12-17T02:00:00.000Z" },
      "monitoring": { "coverage": "covered", "health": "healthy", "checkedAt": "2026-12-16T12:01:30.000Z" }
    }
  ]
}
```

Sites are sorted by primary domain, then site ID. Git repository URLs omit
credentials, query strings and fragments. `nextRunAt` is the scheduled time
reported by SpinupWP and can be null.

Coverage is `covered` when an active Kuma web monitor checks a primary or
alternate hostname that identifies one site. Coverage is `missing` when the
monitor list confirms there are no matching active web checks. Coverage is
`unknown` when Kuma is unavailable or unconfigured, or when only checks for a
hostname shared by multiple sites match.

Health is `down` if any attributed monitor has a current down heartbeat.
It is `healthy` when every matching check has a current up heartbeat and no
match is ambiguous. A heartbeat is current for five minutes or twice the
monitor's configured interval or retry interval, whichever is longer. Pending,
maintenance, stale and absent heartbeats leave health `unknown` unless another
check establishes it is down. `checkedAt` is the heartbeat time used for the
result. For healthy sites it is the oldest current up heartbeat, and for down
sites it is the newest current down heartbeat. For unknown health it is the most
recent current heartbeat, if any.

The site list must be `complete` to return a snapshot. The server source can be
`partial` if a referenced server is absent, or `unavailable` if the server list
failed. In either case an unresolved `serverName` is null. Kuma is `partial` if
some requested heartbeat lists did not arrive by the deadline, `unavailable` if
it could not be read, and `unconfigured` if no connection was set up.

Exit status is 0 for a snapshot, including when an optional source is
unavailable. A failed site read or domain lookup exits 1, and invalid arguments
exit 2. Both errors return `ok: false` with a `reason` and `message`.
