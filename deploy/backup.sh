#!/usr/bin/env bash
# Daily database backup, run by accdrop-backup.timer (see install-automation.sh).
# Dumps the whole database (orders, delivered codes, customers) to /var/backups/accdrop, keeps the last BACKUP_KEEP_DAYS
# days (default 14) and alerts on Telegram when it fails.
# Optional, in .env.local:
#   BACKUP_PASSPHRASE    encrypts each dump (openssl AES-256, PBKDF2). Restore:
#                        openssl enc -d -aes-256-cbc -pbkdf2 -in FILE.sql.gz.enc -pass pass:... | gunzip | psql "$DATABASE_URL"
#   BACKUP_TO_TELEGRAM   1 = also send each dump to ALERT_TELEGRAM_CHAT, so a copy lives off the server. Only encrypted dumps
#                        are sent: it needs BACKUP_PASSPHRASE. Telegram takes files up to 50 MB.
# Restore an unencrypted dump:  gunzip -c FILE.sql.gz | psql "$DATABASE_URL"
set -uo pipefail
APP=${APP:-/opt/accdrop}
. "$APP/deploy/lib.sh"
DIR=/var/backups/accdrop
mkdir -p "$DIR" && chmod 700 "$DIR"
url=$(envget DATABASE_URL); [ -n "$url" ] || url=$(envget POSTGRES_URL)
[ -n "$url" ] || { alert "backup failed: DATABASE_URL is missing in $APP/.env.local"; exit 1; }
keep=$(envget BACKUP_KEEP_DAYS); keep=${keep:-14}
pass=$(envget BACKUP_PASSPHRASE)
file="$DIR/accdrop-$(date -u +%Y%m%d-%H%M).sql.gz"
umask 077
if ! pg_dump --no-owner --no-privileges "$url" | gzip -9 > "$file.part"; then
  rm -f "$file.part"; alert "database backup failed (pg_dump)"; exit 1
fi
# A dump of a database that exists is never this small: treat it as a failure.
if [ "$(stat -c %s "$file.part")" -lt 1000 ]; then rm -f "$file.part"; alert "database backup failed (empty dump)"; exit 1; fi
if [ -n "$pass" ]; then
  if ! PASS="$pass" openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:PASS -in "$file.part" -out "$file.enc"; then
    rm -f "$file.part" "$file.enc"; alert "database backup failed (encryption)"; exit 1
  fi
  rm -f "$file.part"; file="$file.enc"
else
  mv "$file.part" "$file"
fi
log "backup: $file ($(du -h "$file" | cut -f1))"
find "$DIR" -name 'accdrop-*.sql.gz*' -mtime +"$keep" -delete

if [ "$(envget BACKUP_TO_TELEGRAM)" = "1" ]; then
  tok=$(envget ALERT_TELEGRAM_TOKEN); chat=$(envget ALERT_TELEGRAM_CHAT); api=$(envget ALERT_TELEGRAM_API)
  if [ -z "$pass" ]; then alert "backup made, but not sent to Telegram: set BACKUP_PASSPHRASE first"
  elif [ -z "$tok" ] || [ -z "$chat" ]; then log "backup: Telegram copy skipped, no bot set up"
  elif [ "$(stat -c %s "$file")" -gt 50000000 ]; then alert "backup is over 50 MB, too big for Telegram; it is only on the server"
  elif ! curl -fsS -m 120 "${api:-https://api.telegram.org}/bot$tok/sendDocument" -F "chat_id=$chat" -F "document=@$file" \
      -F "caption=AccDrop backup $(basename "$file")" >/dev/null 2>&1; then
    alert "backup made, but sending it to Telegram failed"
  fi
fi
