# Color themes

SpinupTUI has two color themes:

| Theme | Look |
| --- | --- |
| `spinup` (default) | SpinupWP green on a dark GitHub-style background. |
| `amber` | Control-room amber on warm black, with a telemetry-style Dashboard. |

## Choosing a theme

```sh
spinuptui theme              # list the themes and show which one is in use
spinuptui theme amber        # save a theme
spinuptui theme reset        # back to the default
spinuptui --theme amber      # this launch only
```

`spinuptui theme --json` prints the same list as one JSON object.

The saved choice is the `theme` key in `config.json`. It belongs to the machine, not to an account, so switching accounts with `A` keeps your theme.

When more than one is set, the first one found wins:

1. `--theme <name>` on the command line
2. the `SPINUPTUI_THEME` environment variable
3. the saved `theme` setting
4. the default, `spinup`

A misspelled name on the command line stops the launch and lists the themes. A misspelled name in the environment variable or in `config.json` is reported, and SpinupTUI moves on to the next choice in the list.

**The theme is read when the app starts.** A change made with `spinuptui theme` shows the next time you launch SpinupTUI, not in a copy that's already running.

## What `amber` changes

Every view uses the amber palette. Amber is the accent and the border color, so warnings use a brighter yellow to stay distinct from it. Healthy states are mint, and alarms are vermilion.

The Dashboard also changes layout:

- **Stat cards** have uppercase headings with a `// 01`-style index.
- **Disk load by server** shows each server's disk use as a segmented level bar with a status word: `NOMINAL` below 70%, `ALERT` from 70%, `CRITICAL` from 90% (the same thresholds as the default theme's colors). Only `ALERT` and `CRITICAL` are drawn as filled plates, so problems stand out from the healthy rows.
- **Alarms** (the "Needs attention" panel) tags each item `▲ WARN` or `■ CRIT`.
- **Event log** opens with a sparkline of events per day over the 14 days up to the newest event.

## Terminal requirements

Both themes use 24-bit color, which iTerm2, Ghostty, WezTerm, Kitty and Warp all support. In a terminal without it, colors may come out wrong, and amber's warm blacks are the first to suffer.

The level bars and sparkline use the `▰▱` and `▁▂▃▄▅▆▇█` characters, which most monospace fonts include.
