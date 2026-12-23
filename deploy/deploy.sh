#!/usr/bin/env bash
# Automatic deploy, run every 2 minutes by accdrop-deploy.timer (see install-automation.sh).
# When origin/main has a new commit: pull it, build into the idle slot (the live site keeps serving the other one), switch,
# restart, and check the site answers; if it doesn't, go back to the previous build. A commit that fails to build is
# remembered and not retried. Alerts go to Telegram when configured.
set -u
APP=${APP:-/opt/accdrop}
. "$APP/deploy/lib.sh"
exec 9>"$STATE/deploy.lock"; flock -n 9 || exit 0
as() { sudo -u accdrop -H "$@"; }
main() {
  cd "$APP" || exit 1
  as git checkout -q -- tsconfig.json next-env.d.ts 2>/dev/null   # Next.js rewrites these on every build
  as git fetch -q origin main || { log "fetch failed"; exit 1; }
  old=$(as git rev-parse HEAD); new=$(as git rev-parse FETCH_HEAD)
  [ "$old" = "$new" ] && exit 0
  [ "$(cat "$STATE/deploy-failed" 2>/dev/null)" = "$new" ] && exit 0
  log "deploying ${new:0:7} (was ${old:0:7})"
  as git merge -q --ff-only "$new" || { alert "deploy stopped: the server copy can't fast-forward to main (local changes in $APP?)"; echo "$new" > "$STATE/deploy-failed"; exit 1; }
  if ! as git diff --quiet "$old" "$new" -- package-lock.json; then as npm ci --no-audit --no-fund || { alert "deploy of ${new:0:7} failed: npm ci"; echo "$new" > "$STATE/deploy-failed"; exit 1; }; fi
  cur=$(cat "$APP/.dist" 2>/dev/null || echo .next); [ "$cur" = .next ] && next=.next-b || next=.next
  rm -rf "$APP/$next"
  if ! as env NEXT_DIST_DIR="$next" npm run build >"$STATE/build.log" 2>&1; then
    alert "deploy of ${new:0:7} FAILED to build; the site still runs the previous version. Last lines: $(tail -n 6 "$STATE/build.log" | tr '\n' ' ' | head -c 400)"
    echo "$new" > "$STATE/deploy-failed"; exit 1
  fi
  echo "$next" > "$APP/.dist"; chown accdrop:accdrop "$APP/.dist"
  systemctl restart accdrop
  for i in $(seq 1 30); do
    [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:${PORT:-3000}/")" = 200 ] && { log "deployed ${new:0:7}"; alert "deployed ${new:0:7}: $(as git log -1 --format=%s "$new" | head -c 120)"; bash "$APP/deploy/sync-tick.sh" || true; exit 0; }
    sleep 2
  done
  echo "$cur" > "$APP/.dist"; systemctl restart accdrop
  echo "$new" > "$STATE/deploy-failed"
  alert "deploy of ${new:0:7} built but the site did not answer; went back to the previous build"
  exit 1
}
main
