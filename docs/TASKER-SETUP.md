# Setting up Tasker for SYNTH.TASKER BRIDGE

SYNTH.TASKER BRIDGE connects the SYNTH services to **Tasker**, the Android
automation app. **Tasker is required** — it is a separate, paid third‑party app
(Google Play). Without it this bridge has nothing to talk to.

The bridge does two things:

1. **Universe → Tasker (broadcasts).** It fires Android broadcasts with
   `am broadcast -a <action>`. The action must start with an allowed prefix
   (default `de.synth.claude.`). Your Tasker profiles react to those broadcasts.
2. **Tasker → Universe (import folder).** The bridge lists — **read‑only** — the
   files in an import folder (default `/sdcard/Download/SynthOS (Claude Code)/`).
   Tasker (or you) can drop files there; the bridge only shows name, size and
   time. It never opens, moves or deletes anything.

---

## 0. Prerequisites

- **Tasker** installed from Google Play and opened at least once.
- Let Tasker run in the background: in Android **Settings → Apps → Tasker**,
  allow autostart / disable battery optimisation, so it keeps receiving events.
- So the bridge can read the import folder, give **Termux** storage access once:
  ```bash
  termux-setup-storage
  ```
  Then `/sdcard/...` is readable from Termux.

---

## 1. Universe → Tasker: react to a signal (the "done" voice example)

This is the mechanism behind the spoken "done" confirmation.

1. Open Tasker → tab **PROFILES** → **+** → **Event** → **System** →
   **Intent Received**.
2. In **Action**, type the exact broadcast action, e.g.:
   ```
   de.synth.claude.DONE
   ```
   Leave the other fields empty. Tap back (✓).
3. Tasker asks for a task → **New Task** → give it a name (e.g. `Say Done`).
4. Add an action, e.g. **Alert → Say**, text:
   ```
   I'm done, boss.
   ```
   (Or **Alert → Flash** for a quick on‑screen toast while testing.)
5. Back out to save. The profile is now armed.

**Test it** from Termux (or from the bridge dashboard):
```bash
am broadcast -a de.synth.claude.DONE
```
Tasker should speak / flash immediately.

### Passing data (extras)

The bridge can attach string extras: `am broadcast -a <action> --es <key> <value>`.
In the triggered Tasker task these arrive as local variables named after the key
— e.g. a `--es msg "Backup ok"` extra is available as `%msg`. Behaviour can vary
by Tasker/Android version, so confirm with a simple **Flash `%msg`** first.

### One profile for many signals

Instead of one profile per action you can match a whole family: set the Intent
Received **Action** to `de.synth.claude.*` (wildcard) and branch inside the task
on the built‑in `%aaction` variable (the received action). Keep every action you
use under the allowed prefix (`de.synth.claude.`) — the bridge refuses anything
outside the allowlist with HTTP 400.

Signals used elsewhere in the universe you may want to handle:

| Action                      | Sent by        | Suggested reaction        |
|-----------------------------|----------------|---------------------------|
| `de.synth.claude.DONE`      | task finished  | Say / notify "done"       |
| `de.synth.claude.WATCHDOG`  | SYNTH.HEALTH   | notify: a service is down |
| `de.synth.claude.WA_ERROR`  | WhatsApp watch | notify: watcher failed    |

---

## 2. Tasker → Universe: the import folder

The bridge shows what is in `/sdcard/Download/SynthOS (Claude Code)/` on the
dashboard (**Inbox**). To hand a file to the universe, have Tasker write it there:

1. New Task → **File → Write File**.
2. **File**: `/sdcard/Download/SynthOS (Claude Code)/note.txt`
   (create the folder once if it does not exist — e.g. with **File → Create Dir**).
3. **Text**: whatever you want to pass; enable **Append** if collecting.

The file then appears in the bridge Inbox (newest first). Remember: the bridge
only **lists** these files — any tool that consumes them does so separately.

---

## 3. Optional (advanced): Tasker calls the bridge over HTTP

You can also let Tasker trigger a broadcast *through* the bridge (e.g. to reuse
the allowlist and the signal history). This is a mutating call, so it needs the
bridge **token** and a matching **Origin** header.

- Tasker action **Net → HTTP Request**
  - **Method**: `POST`
  - **URL**: `http://127.0.0.1:4913/api/v1/signal`
  - **Headers**:
    ```
    X-Synth-Token: <your bridge token>
    Origin: http://127.0.0.1:4913
    Content-Type: application/json
    ```
  - **Body**:
    ```json
    {"action":"de.synth.claude.DONE","extras":{"msg":"from Tasker"}}
    ```

Keep the token private (it is stored locally in the bridge's `config.json`,
mode `0600`, and is never committed). For most setups Section 1 is enough and
simpler.

---

## Troubleshooting

- **Nothing happens on a broadcast** → confirm the Tasker profile is enabled
  (green), the **Action** string matches exactly (case‑sensitive), and Tasker is
  allowed to run in the background.
- **HTTP 400 "not in allowlist"** → the action does not start with an allowed
  prefix; add the prefix in the bridge setup or use `de.synth.claude.…`.
- **Inbox says the folder is unreachable** → run `termux-setup-storage`, and
  check the path in the bridge **Settings** matches where Tasker writes.
