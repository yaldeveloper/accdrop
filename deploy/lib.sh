# Shared by the AccDrop server scripts (sourced). Reads single keys from .env.local without executing it.
APP=${APP:-/opt/accdrop}
STATE=/var/lib/accdrop
mkdir -p "$STATE"
envget() { grep -m1 "^$1=" "$APP/.env.local" 2>/dev/null | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"; }
log() { echo "$(date -u +%FT%TZ) $*"; }
# Sends a Telegram message when ALERT_TELEGRAM_TOKEN and ALERT_TELEGRAM_CHAT are set in .env.local; always logs it.
alert() {
  log "ALERT: $1"
  local tok chat api
  tok=$(envget ALERT_TELEGRAM_TOKEN); chat=$(envget ALERT_TELEGRAM_CHAT); api=$(envget ALERT_TELEGRAM_API)
  [ -n "$tok" ] && [ -n "$chat" ] || return 0
  curl -fsS -m 20 "${api:-https://api.telegram.org}/bot$tok/sendMessage" --data-urlencode "chat_id=$chat" --data-urlencode "text=AccDrop: $1" >/dev/null 2>&1 || log "telegram alert failed"
}
