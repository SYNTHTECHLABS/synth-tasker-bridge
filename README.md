<p align="left"><a href="https://synthtechlabs.github.io/"><img src="docs/logo.png" width="84" alt="SYNTH Tech Labs"></a></p>

# SYNTH.TASKER BRIDGE

**Project page:** [synthtechlabs.github.io/projects/tasker-bridge](https://synthtechlabs.github.io/projects/tasker-bridge/) · **All SYNTH.UNIVERSE tools:** [synthtechlabs.github.io](https://synthtechlabs.github.io/) · **Help:** [support](https://synthtechlabs.github.io/support/)
> Part of **SYNTH.UNIVERSE** · Status: **ALPHA** — installed and set up through the SYNTH.CONTROL launcher on a Galaxy Fold 7 (Termux, Node 24); config, signal log and import-folder listing work. Sending broadcasts to Tasker has been verified by the automated smoke test only. Screenshots to follow.

Local bridge between Android/Tasker and the SYNTH services. Sends targeted Android broadcasts
(`am broadcast -a <action> …`) and lists the Tasker import folder (read-only).

**Tasker is required.** [Tasker](https://tasker.joaoapps.com/) is a separate, paid third-party
Android automation app. Without Tasker installed on the device this bridge has nothing to talk to
and is useless on its own.

See [docs/TASKER-SETUP.md](docs/TASKER-SETUP.md) for how to set up Tasker.

```bash
bash install.sh && synth-tasker-bridge start   # then open http://127.0.0.1:4913/ in a browser for setup
```

## Features
- **Send signal:** `POST /api/v1/signal {action, extras?}` → `am broadcast` via argv spawn (no shell).
  The action must match an allowed prefix (default `de.synth.claude.`), otherwise `400`.
- **History:** `GET /api/v1/signals` — ring buffer of the most recently sent signals (action, extras, ts, exitCode).
- **Inbox:** `GET /api/v1/inbox` — read-only listing of the import folder (name, size, mtime).
- **Config:** `GET/POST /api/v1/config` for `{ importDir, allowedPrefixes }`.

## CLI
`synth-tasker-bridge {start|stop|restart|status|doctor|logs}`

## Test
`bash tests/smoke.sh` (uses a fake `am` on the PATH, needs no real device).

See BLUEPRINT.md, SECURITY.md. License: pending.

<!-- credits -->
## Credits

SYNTH.TASKER BRIDGE builds on the work of these projects. Thank you!

- [Tasker](https://tasker.joaoapps.com/) — João Dias (joaomgcd)
- [Termux](https://termux.dev/) — Termux contributors
- [Node.js](https://nodejs.org/) — OpenJS Foundation

All credits: [synthtechlabs.github.io/credits/](https://synthtechlabs.github.io/credits/). Names and logos belong to their owners; this project is independent and not affiliated with them.
<!-- /credits -->
