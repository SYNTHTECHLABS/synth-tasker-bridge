# CHANGELOG — SYNTH.TASKER BRIDGE

All notable changes. Format loosely based on Keep a Changelog.

## [0.1.1] — 2026-12-19

### Fixed
- **Finishing the setup wizard now takes effect immediately.** The shared server core read the config only once at start, so after the wizard the app stayed in setup mode (all routes answered "Setup required") until a manual restart. Config is now re-read per request (a port change still needs a restart). New regression test `tests/setup-live.sh`, run in CI.
- README status now states what was actually tested.

## [0.1.0] — 2026-12-09 — BETA (testing open)
### Added
- Server based on `synth-kit`: bind `127.0.0.1:4913`, health/status/setup/static from the kit.
- `POST /api/v1/signal` — Android broadcast via argv spawn (`am broadcast -a <action> [--es k v …]`),
  allowlist-checked (default prefix `de.synth.claude.`), action/extra validation.
- `GET /api/v1/signals` — in-memory ring buffer (max. 100) of sent signals.
- `GET /api/v1/inbox` — read-only listing of the import folder (default
  `/sdcard/Download/SynthOS (Claude Code)/`).
- `GET/POST /api/v1/config` — `{ importDir, allowedPrefixes }`.
- Dashboard (signal form, history, inbox, config editor) + setup wizard, mobile-first dark.
- Lifecycle scripts (install/update/uninstall), CLI, smoke test with fake `am`, CI.

### Known / open
- No end-to-end test with real Tasker on the device.
- String extras only (`--es`); ring buffer not persistent.
