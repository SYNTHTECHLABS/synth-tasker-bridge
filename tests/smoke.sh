#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.TASKER BRIDGE — Smoke test with fake `am` (no real Android device needed).
# Covers: setup → health → 401 without token → allowed signal (fake am, exit 0) →
#        non-allowed action → 400 → inbox listing (temp folder with dummy files).
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER="$HERE/src/server.js"
TMP="$(mktemp -d "${TMPDIR:-$HOME/.cache}/tb-smoke.XXXXXX")"
export SYNTH_TASKER_BRIDGE_CONFIG_DIR="$TMP/config"
export SYNTH_TASKER_BRIDGE_DATA_DIR="$TMP/data"
PORT=$(node -e "const n=require('net');const s=n.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>console.log(p))})"); FAIL=0
pass(){ echo "  ✓ $*"; }; fail(){ echo "  ✗ $*"; FAIL=1; }
wait_port(){ for i in $(seq 1 30); do curl -s -m1 "http://127.0.0.1:$1/api/v1/health" >/dev/null 2>&1 && return 0; node -e "setTimeout(function(){},300)" 2>/dev/null; done; return 1; }
jget(){ node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{let v=JSON.parse(s);for(const k of process.argv[1].split('.'))v=v&&v[k];console.log(v==null?'':v)}catch(e){console.log('')}})" "$1"; }

# Inbox test folder with dummy files
INBOX="$TMP/inbox"; mkdir -p "$INBOX"
echo "hello" > "$INBOX/note1.txt"
echo "second file" > "$INBOX/note2.txt"

# Fake `am` on PATH (correct interpreter path), mirrors the gemini-gateway trick.
NODE="$(command -v node)"
mkdir -p "$TMP/bin"
cat > "$TMP/bin/am" <<EOF
#!$NODE
// Fake Android 'am': expects broadcast -a <action>, prints a valid line, exit 0.
var a=process.argv.slice(2);
if(a[0]==='broadcast' && a[1]==='-a' && a[2]){ process.stdout.write('Broadcasting: Intent { act='+a[2]+' }\n'); process.stdout.write('Broadcast completed: result=0\n'); process.exit(0); }
process.stderr.write('bad args\n'); process.exit(2);
EOF
chmod +x "$TMP/bin/am"
export PATH="$TMP/bin:$PATH"

echo "== TASKER BRIDGE Smoke =="; echo "tmp: $TMP"
SYNTH_TASKER_BRIDGE_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s1.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Start"; cat "$TMP/s1.log"; kill $SRV 2>/dev/null; exit 1; }
curl -s "http://127.0.0.1:$PORT/api/v1/health" | grep -q '"setup":true' && pass "Setup mode" || fail "setup-flag"

# Setup incl. inbox folder + allowlist
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"importDir\":\"$INBOX\",\"allowedPrefixes\":[\"de.synth.claude.\"]}")
TOKEN=$(echo "$R" | jget token)
[ -n "$TOKEN" ] && pass "Setup token" || fail "no token"

kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
SYNTH_TASKER_BRIDGE_PORT=$PORT PATH="$TMP/bin:$PATH" setsid nohup node "$SERVER" >"$TMP/s2.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Restart"; cat "$TMP/s2.log"; kill $SRV 2>/dev/null; exit 1; }
curl -s "http://127.0.0.1:$PORT/api/v1/health" | grep -q '"setup":false' && pass "Normal operation" || fail "not normal"

# 401 without token
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/signal" -H 'Content-Type: application/json' -d '{"action":"de.synth.claude.DONE"}')
[ "$C" = "401" ] && pass "/api/v1/signal without token → 401" || fail "Token gate ($C)"

# Allowed signal with token → fake am → exit 0
A=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/signal" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"action":"de.synth.claude.DONE","extras":{"text":"fertig"}}')
EC=$(echo "$A" | jget signal.exitCode)
echo "$A" | grep -q '"ok":true' && [ "$EC" = "0" ] && pass "Allowed signal sent (exit 0)" || fail "Signal response: $(echo "$A" | head -c 160)"

# Recorded in ring buffer
S=$(curl -s "http://127.0.0.1:$PORT/api/v1/signals")
echo "$S" | grep -q 'de.synth.claude.DONE' && echo "$S" | grep -q '"exitCode":0' && pass "Signal in ring buffer (exitCode 0)" || fail "Ring buffer: $(echo "$S" | head -c 160)"

# Non-allowed action → 400
C2=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/signal" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"action":"com.evil.HACK"}')
[ "$C2" = "400" ] && pass "Non-allowed action → 400" || fail "Allowlist gate ($C2)"

# Inbox listing
I=$(curl -s "http://127.0.0.1:$PORT/api/v1/inbox")
echo "$I" | grep -q 'note1.txt' && echo "$I" | grep -q 'note2.txt' && pass "Inbox lists dummy files" || fail "Inbox: $(echo "$I" | head -c 160)"

kill $SRV 2>/dev/null; rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALL TESTS PASSED"; exit 0; } || { echo "FAILED"; exit 1; }
