#!/usr/bin/env node
'use strict';
/*
 * SYNTH.TASKER BRIDGE — bridge between Android/Tasker and the SYNTH services (standalone).
 * Uses src/synth-kit.js. Pure Node, no node_modules.
 *
 * Function:
 *  - Sends Android broadcasts via argv spawn: `am broadcast -a <action> [--es <k> <v> ...]`.
 *    The action MUST match a configurable allowlist prefix (default "de.synth.claude.").
 *    Non-allowed actions → 400. Ring buffer of the most recently sent signals.
 *  - Inbox: lists (read-only) files in the configurable import folder (Tasker folder).
 *  - Config: GET/POST /api/v1/config for { importDir, allowedPrefixes }.
 *
 * SECURITY: No shell, argv only. Action allowlist-checked. Inbox is read-only
 *  (no file is opened/moved/deleted — only metadata is listed).
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const kit = require('./synth-kit');

const app = kit.create({ slug: 'tasker-bridge', name: 'SYNTH.TASKER BRIDGE', version: '0.1.0', defaultPort: 4913, webDir: path.join(__dirname, '..', 'web') });

const DEFAULT_IMPORT_DIR = '/sdcard/Download/SynthOS (Claude Code)/';
const DEFAULT_PREFIXES = ['de.synth.claude.'];
const RING_MAX = 100;

function cfg() {
  const c = app.loadConfig() || {};
  const prefixes = Array.isArray(c.allowedPrefixes) && c.allowedPrefixes.length ? c.allowedPrefixes.filter(p => typeof p === 'string' && p.length) : DEFAULT_PREFIXES.slice();
  return {
    importDir: typeof c.importDir === 'string' && c.importDir.length ? c.importDir : DEFAULT_IMPORT_DIR,
    allowedPrefixes: prefixes
  };
}

// ---- Ring buffer of most recently sent signals ----
const signals = [];
function pushSignal(rec) { signals.push(rec); if (signals.length > RING_MAX) signals.splice(0, signals.length - RING_MAX); }
function recentSignals() { return signals.slice().reverse(); } // newest first

// ---- Validation ----
function actionAllowed(action, prefixes) { return prefixes.some(p => action.startsWith(p)); }
function validAction(a) { return typeof a === 'string' && a.length > 0 && a.length <= 200 && /^[A-Za-z0-9._]+$/.test(a); }
// Sanitize extras: string keys [A-Za-z0-9_] only, values as string (max. length), no null bytes.
function cleanExtras(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const k of Object.keys(raw)) {
      if (!/^[A-Za-z0-9_]{1,64}$/.test(k)) continue;
      let v = raw[k];
      if (v == null) continue;
      v = String(v);
      if (v.includes('\0') || v.length > 2000) continue;
      out[k] = v;
    }
  }
  return out;
}

// ---- Broadcast via argv spawn (no shell) ----
function sendSignal(action, extras) {
  return new Promise(resolve => {
    const args = ['broadcast', '-a', action];
    for (const k of Object.keys(extras)) { args.push('--es', k, extras[k]); }
    const ts = new Date().toISOString();
    let out = '', done = false;
    const finish = (exitCode, error) => {
      if (done) return; done = true;
      const rec = { action, extras, ts, exitCode, output: out.trim().slice(0, 500) };
      if (error) rec.error = error;
      pushSignal(rec);
      resolve(rec);
    };
    let ch;
    try { ch = spawn('am', args, { stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { return finish(-1, e.message); }
    ch.stdout.on('data', d => { if (out.length < 4000) out += d.toString(); });
    ch.stderr.on('data', d => { if (out.length < 4000) out += d.toString(); });
    ch.on('error', e => finish(-1, e.message));
    ch.on('close', code => finish(code == null ? -1 : code));
  });
}

// ---- Inbox: read-only listing of the import folder ----
function listInbox() {
  const dir = cfg().importDir;
  const result = { importDir: dir, exists: false, files: [] };
  try {
    const st = fs.statSync(dir);
    if (!st.isDirectory()) { result.note = 'Path is not a directory.'; return result; }
    result.exists = true;
    for (const name of fs.readdirSync(dir)) {
      try {
        const full = path.join(dir, name);
        const s = fs.statSync(full);
        if (!s.isFile()) continue;
        result.files.push({ name, size: s.size, mtime: s.mtime.toISOString() });
      } catch (e) { /* skip individual file */ }
    }
    result.files.sort((a, b) => b.mtime.localeCompare(a.mtime));
  } catch (e) { result.note = 'Import folder not reachable (missing or no access).'; }
  return result;
}

const APP_DEF = {
  onSetup(body) {
    return {
      importDir: typeof body.importDir === 'string' && body.importDir.length ? body.importDir : DEFAULT_IMPORT_DIR,
      allowedPrefixes: Array.isArray(body.allowedPrefixes) && body.allowedPrefixes.length
        ? body.allowedPrefixes.filter(p => typeof p === 'string' && p.length) : DEFAULT_PREFIXES.slice()
    };
  },
  async status() {
    const c = cfg();
    const inbox = listInbox();
    const last = signals.length ? signals[signals.length - 1] : null;
    return {
      config: c,
      signals: { count: signals.length, last: last },
      inbox: { importDir: inbox.importDir, exists: inbox.exists, count: inbox.files.length }
    };
  },
  async routes(ctx) {
    const { req, res, method, pathname, json, readBody } = ctx;

    // --- read (open) ---
    if (method === 'GET' && pathname === '/api/v1/signals') { json(res, 200, { ok: true, signals: recentSignals() }); return true; }
    if (method === 'GET' && pathname === '/api/v1/inbox') { json(res, 200, Object.assign({ ok: true }, listInbox())); return true; }
    if (method === 'GET' && pathname === '/api/v1/config') { json(res, 200, { ok: true, config: cfg() }); return true; }

    // --- mutating (token + origin already checked by the kit) ---
    if (method === 'POST' && pathname === '/api/v1/config') {
      const d = await readBody(req) || {};
      const merged = Object.assign({}, app.loadConfig(), this.onSetup(d));
      app.saveConfig(merged);
      json(res, 200, { ok: true, config: cfg() });
      return true;
    }
    if (method === 'POST' && pathname === '/api/v1/signal') {
      const d = await readBody(req);
      if (!d) { json(res, 400, { ok: false, message: 'Invalid body.' }); return true; }
      const action = d.action;
      if (!validAction(action)) { json(res, 400, { ok: false, message: 'Invalid action (allowed: A-Z a-z 0-9 . _ , max 200).' }); return true; }
      const c = cfg();
      if (!actionAllowed(action, c.allowedPrefixes)) {
        json(res, 400, { ok: false, message: 'Action not in allowlist: ' + c.allowedPrefixes.join(', ') });
        return true;
      }
      const extras = cleanExtras(d.extras);
      const rec = await sendSignal(action, extras);
      json(res, 200, { ok: rec.exitCode === 0, signal: rec });
      return true;
    }
    return false;
  }
};

if (require.main === module) app.serve(APP_DEF);
module.exports = { APP_DEF, listInbox, actionAllowed, validAction, cleanExtras };
