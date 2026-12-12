# Third-Party Notices — SYNTH.TASKER BRIDGE

No bundled runtime dependencies (no node_modules).

External programs (provided by the system, not bundled):
- **am** (Android `activity manager`) — used to send intents via `am broadcast` (argv only, no shell). Present in Termux. Called only for the `POST /api/v1/signal` route, and only for actions on the configured allowlist.
- **Tasker** — REQUIRED, the user's own paid third-party app. It receives the broadcasts and/or drops files into the import folder. Its own license; not part of this project and not bundled.

Node.js standard modules (MIT): http, fs, path, child_process, os, crypto.
