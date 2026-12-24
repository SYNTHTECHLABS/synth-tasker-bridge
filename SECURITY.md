# SECURITY — SYNTH.TASKER BRIDGE

**Status: ALPHA — testing open.**

## Threat model
The app can trigger Android broadcasts — an outward-acting action. It is therefore narrowly scoped
and gated by default.

## Measures
1. **Bind `127.0.0.1`** (never reachable externally).
2. **Mutating routes** (`POST /api/v1/signal`, `POST /api/v1/config`) require a **token**
   (`X-Synth-Token`, compared timing-safe) **and** an origin check (loopback:port only). Enforced
   by the kit before every non-GET request.
3. **Broadcast allowlist-based, safe-by-default:** only actions with an allowed prefix
   (`de.synth.claude.`) are sent; otherwise `400`. Prefix list is configurable.
4. **No shell call:** `am` is started as an argv list via `spawn`. There is no free-form
   command field; action and extra values land as separate argv elements (no shell injection).
5. **Input validation:** action `^[A-Za-z0-9._]+$` (≤200); extra keys `^[A-Za-z0-9_]{1,64}$`,
   values string ≤2000 characters, null bytes rejected. Body limit via the kit.
6. **Inbox is read-only:** only metadata (name, size, mtime) is listed; no file is
   opened, moved or deleted.
7. **Secrets:** the token lives in `~/.config/synth/tasker-bridge/config.json` (0600), outside the
   web root, never in logs/URLs/repo. `.gitignore` covers `config.json`, `*.token`, `*.log`, `runtime.json`, `.env*`.
8. **Targeted PID stop** via the CLI (`server.pid`), never `pkill -f`.

## Residual risks / notes
- Whoever holds the local token can send any allowlist-conforming signal. Keep prefixes narrow.
- A too-broad prefix (e.g. empty or `de.`) would defeat the protection — set it deliberately.
- No full device test with real Tasker yet (hence ALPHA).

Reporting security issues: internally within the SYNTH.UNIVERSE context.
