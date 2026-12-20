#!/usr/bin/env bash
# Run once on the server as root:  bash /opt/accdrop/deploy/install-automation.sh
# Installs three systemd timers (safe to run again):
#   accdrop-sync    every 5 minutes: supplier prices, stock and Tether rate (replaces the old 15-minute cron)
#   accdrop-deploy  every 2 minutes: deploys new commits of main by itself, with rollback if the site doesn't come back
#   accdrop-backup  every night at 03:30 Tehran time: database backup to /var/backups/accdrop (deploy/backup.sh)
set -euo pipefail
APP=/opt/accdrop
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
chmod +x $APP/deploy/*.sh
mkdir -p /var/lib/accdrop

# The site starts from the build slot named in $APP/.dist (default .next), so deploys can build next to the live one.
cat > /etc/systemd/system/accdrop.service <<UNIT
[Unit]
Description=AccDrop
After=network.target postgresql.service
[Service]
User=accdrop
WorkingDirectory=$APP
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=$APP/.env.local
ExecStart=/bin/sh -c 'NEXT_DIST_DIR=\$(cat $APP/.dist 2>/dev/null || echo .next) exec npm start -- -H 127.0.0.1'
Restart=always
[Install]
WantedBy=multi-user.target
UNIT

for t in sync:5min:"AccDrop supplier sync":sync-tick.sh deploy:2min:"AccDrop auto deploy":deploy.sh; do
  IFS=: read -r name every desc script <<<"$t"
  cat > /etc/systemd/system/accdrop-$name.service <<UNIT
[Unit]
Description=$desc
After=network.target
[Service]
Type=oneshot
ExecStart=$APP/deploy/$script
UNIT
  cat > /etc/systemd/system/accdrop-$name.timer <<UNIT
[Unit]
Description=$desc
[Timer]
OnBootSec=2min
OnUnitActiveSec=$every
AccuracySec=10s
[Install]
WantedBy=timers.target
UNIT
done

command -v pg_dump >/dev/null || apt-get install -y postgresql-client
cat > /etc/systemd/system/accdrop-backup.service <<UNIT
[Unit]
Description=AccDrop database backup
After=network.target postgresql.service
[Service]
Type=oneshot
ExecStart=$APP/deploy/backup.sh
UNIT
cat > /etc/systemd/system/accdrop-backup.timer <<UNIT
[Unit]
Description=AccDrop database backup
[Timer]
OnCalendar=*-*-* 00:00:00 UTC
Persistent=true
[Install]
WantedBy=timers.target
UNIT

rm -f /etc/cron.d/accdrop   # the old 15-minute sync cron; the timer replaces it
systemctl daemon-reload
systemctl enable --now accdrop-sync.timer accdrop-deploy.timer accdrop-backup.timer
systemctl restart accdrop
sleep 4
systemctl start accdrop-sync.service || true
echo
systemctl list-timers 'accdrop-*' --no-pager
echo
echo "Last sync tick:"; journalctl -u accdrop-sync.service -n 3 --no-pager
echo
systemctl start accdrop-backup.service || true
echo "First backup:"; ls -lh /var/backups/accdrop | tail -2
echo
echo "Done. Syncs run every 5 minutes, new commits on main deploy by themselves, and the database is backed up every night."
echo "Watch them:  journalctl -u accdrop-sync -u accdrop-deploy -u accdrop-backup -f"
grep -q '^ALERT_TELEGRAM_TOKEN=.' $APP/.env.local 2>/dev/null || echo "Tip: add ALERT_TELEGRAM_TOKEN and ALERT_TELEGRAM_CHAT to $APP/.env.local to get failure alerts on Telegram."
