#!/usr/bin/env bash
# One supplier sync tick, run every 5 minutes by accdrop-sync.timer (see install-automation.sh).
# Calls the app's /api/cron/sync (prices, stock, Tether rate). Logs one line to the journal and sends a Telegram alert
# (if configured) when the site is down or a supplier keeps failing, and again when it recovers.
set -u
APP=${APP:-/opt/accdrop}
. "$APP/deploy/lib.sh"
secret=$(envget CRON_SECRET)
[ -n "$secret" ] || { alert "CRON_SECRET is missing in $APP/.env.local, the stock sync can't run"; exit 1; }
out=$(curl -sS -m 150 -w '\n%{http_code}' -H "Authorization: Bearer $secret" "http://127.0.0.1:${PORT:-3000}/api/cron/sync" 2>&1); rc=$?
code=${out##*$'\n'}; body=${out%$'\n'*}
problem=""
if [ $rc -ne 0 ] || [ "$code" != "200" ]; then
  problem="the site did not answer the sync (curl $rc, HTTP $code): $(echo "$body" | head -c 150)"
else
  # Prints the supplier errors of this run, if any (a skipped run, "ran": false, has none).
  errs=$(echo "$body" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const m=j.summary;console.log(m?`${m.checked} options, ${m.out} out`:"skipped");if(m&&m.errors&&m.errors.length)console.log("ERR "+m.errors.join(" | ").slice(0,300))}catch(e){console.log("ERR bad answer")}})')
  log "sync: $(echo "$errs" | head -1)"
  echo "$errs" | grep -q '^ERR' && problem="a supplier failed: $(echo "$errs" | grep '^ERR' | cut -c5-)"
fi
f=$STATE/sync-failures
if [ -n "$problem" ]; then
  n=$(( $(cat "$f" 2>/dev/null || echo 0) + 1 )); echo $n > "$f"
  log "sync problem #$n: $problem"
  # Alert after 2 failed ticks in a row (10 minutes), once.
  [ $n -eq 2 ] && alert "stock sync is failing: $problem"
  exit 1
fi
if [ "$(cat "$f" 2>/dev/null || echo 0)" -ge 2 ]; then alert "stock sync works again"; fi
echo 0 > "$f"
