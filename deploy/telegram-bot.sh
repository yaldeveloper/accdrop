#!/usr/bin/env bash
# Turns on the shop bot (lib/server/bot): points Telegram's webhook at this site and sets the bot's command menu.
# Run once as root on the server after the code is deployed, and again if SITE_URL or the token changes:
#   bash /opt/accdrop/deploy/telegram-bot.sh          (turn on)
#   bash /opt/accdrop/deploy/telegram-bot.sh off      (turn off: removes the webhook; the admin alerts keep working)
# Reads TELEGRAM_BOT_TOKEN (or ALERT_TELEGRAM_TOKEN), SITE_URL and ALERT_TELEGRAM_API from .env.local. Creates
# TELEGRAM_WEBHOOK_SECRET there when it is missing and restarts the site so it is loaded.
# Once the webhook is set, getUpdates no longer works for this bot (Telegram allows one way of receiving updates).
# No pipefail: envget on a key that is not in .env.local is an empty value, not a failure.
set -eu
. "$(dirname "$0")/lib.sh"
tok=$(envget TELEGRAM_BOT_TOKEN); [ -n "$tok" ] || tok=$(envget ALERT_TELEGRAM_TOKEN)
api=$(envget ALERT_TELEGRAM_API); api=${api:-https://api.telegram.org}
site=$(envget SITE_URL)
[ -n "$tok" ] || { echo "Set TELEGRAM_BOT_TOKEN or ALERT_TELEGRAM_TOKEN in $APP/.env.local first"; exit 1; }
tg() { curl -fsS -m 30 "$api/bot$tok/$1" -H 'content-type: application/json' -d "$2"; echo; }

if [ "${1:-}" = "off" ]; then tg deleteWebhook '{}'; tg setChatMenuButton '{"menu_button":{"type":"commands"}}'; exit 0; fi
[[ "$site" == https://* ]] || { echo "SITE_URL must be the https address of the site (e.g. https://accdrop.ir)"; exit 1; }

secret=$(envget TELEGRAM_WEBHOOK_SECRET)
if [ ${#secret} -lt 16 ]; then
  secret=$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 40)
  # An empty or short value already in the file would win over the new one (the first match is read).
  sed -i '/^TELEGRAM_WEBHOOK_SECRET=/d' "$APP/.env.local"
  printf '\nTELEGRAM_WEBHOOK_SECRET=%s\n' "$secret" >> "$APP/.env.local"
  systemctl restart accdrop
  log "TELEGRAM_WEBHOOK_SECRET added; site restarted"
  sleep 8
fi

tg setWebhook "{\"url\":\"${site%/}/api/telegram\",\"secret_token\":\"$secret\",\"allowed_updates\":[\"message\",\"callback_query\"],\"max_connections\":10}"
tg setMyCommands '{"commands":[{"command":"start","description":"منوی اصلی"},{"command":"shop","description":"فروشگاه"},{"command":"orders","description":"سفارش‌های من"},{"command":"help","description":"پشتیبانی"}]}'
tg setMyDescription '{"description":"اشتراک ChatGPT، Claude، Gemini و سرویس‌های پرمیوم با قیمت و گارانتی اک‌دراپ. سفارش، پرداخت و تحویل همین‌جا."}'
tg setMyShortDescription '{"short_description":"خرید اشتراک هوش مصنوعی و سرویس‌های پرمیوم | accdrop.ir"}'
# «فروشگاه» beside the text box opens the store as a Mini App (lib/server/bot/webapp.ts; the site also sets it by itself).
tg setChatMenuButton "{\"menu_button\":{\"type\":\"web_app\",\"text\":\"فروشگاه\",\"web_app\":{\"url\":\"${site%/}/\"}}}"
tg getWebhookInfo '{}'
