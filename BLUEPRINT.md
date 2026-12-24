# BLUEPRINT — SYNTH.TASKER BRIDGE

**Status: ALPHA — testing open.** Smoke-tested on Termux (fake `am`); an end-to-end test with real
Tasker on the device is still pending.

## Purpose
Bridge between Android/Tasker and the SYNTH services. The universe signals Tasker via
`am broadcast -a de.synth.claude.DONE` (Tasker reads e.g. "fertig" aloud via TTS). This app exposes
that sending in a controlled way through a local API/web interface and lists the shared
import folder `/sdcard/Download/SynthOS (Claude Code)/`.

## Architecture
- Built on `src/synth-kit.js` (paths, config, token+origin auth, HTTP, health/status/setup/static).
- Pure Node, no `node_modules`. Binds `127.0.0.1:4913`.
- Broadcast exclusively as an argv list via `child_process.spawn('am', [...])` — no shell,
  no free-form command field.

## API
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET  | `/api/v1/health`  | open | Kit: `{ok,app,version,setup}` |
| GET  | `/api/v1/status`  | open (read) | Counters + config summary + inbox state |
| GET  | `/api/v1/signals` | open (read) | Ring buffer (newest first) |
| GET  | `/api/v1/inbox`   | open (read) | Import-folder listing (name,size,mtime) |
| GET  | `/api/v1/config`  | open (read) | `{ importDir, allowedPrefixes }` |
| POST | `/api/v1/signal`  | Token+Origin | `{action, extras?}`, allowlist-checked → `am broadcast` |
| POST | `/api/v1/config`  | Token+Origin | sets `importDir` / `allowedPrefixes` |
| POST | `/api/v1/setup`   | setup mode only | creates config+token |

## Allowlist model
- `allowedPrefixes` (default `["de.synth.claude."]`). Only actions that begin with a prefix
  are sent; anything else → `400`.
- Action format additionally validated: `^[A-Za-z0-9._]+$`, max. 200 characters.
- Extras are sanitized: keys `^[A-Za-z0-9_]{1,64}$`, values as string (max. 2000 characters,
  no null bytes), passed via `--es`.

## Web UI
Dashboard (signal form, history, inbox, config editor) + setup wizard. Mobile-first, dark.
Token in `localStorage['synth_tasker-bridge_token']`.

## Limits / open
- `am` is Android-specific; without an Android/Termux environment the broadcast fails (exitCode ≠ 0,
  is logged). The smoke test uses a fake `am`.
- Only `--es` (string extras) are supported — no typed extras (`--ei`, `--ez`, …).
- Inbox only lists; no files are opened, moved or deleted.
- Ring buffer is in memory only (max. 100), not persistent.
