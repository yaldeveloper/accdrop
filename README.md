# AccDrop — اک‌دراپ

Website for **accdrop.ir**: a curated, premium store for AI subscriptions and professional software.

## Stack
- Next.js (App Router) + React + TypeScript
- Plain CSS design system: tokens and shared components in `app/ui.css`, shop pages in `app/shop.css`, checkout, orders and
  account in `app/flow.css`. `app/admin.css` is for the admin panel only (scoped to `.adm-root`, in a lower cascade layer)
- Self-hosted fonts via Fontsource (Estedad), so the site does not depend on Google Fonts from Iran

## Run
```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Test
`npm run lint` checks types. `tests/journeys.mjs` drives the whole shop in a real browser (search, cart, checkout, receipt,
delivery, renewal, tickets, admin). It creates accounts and orders, so it only runs against localhost: use a local database
and no supplier keys. It needs Playwright, which is not a dependency of the site (`npm i --no-save playwright`).

## Structure
- `app/` — pages (RTL) and API routes; `proxy.ts` blocks cross-site writes; `next.config.ts` sets security headers
- `lib/catalog/` — the catalogue: `types.ts`, `pricing.ts` (USDT → Toman) and one file per supplier in `products/`
  (`insight`, `cryptorefills`, `quickdigi`, `canboso`, `direct` for what the admin delivers). Prices are in USDT and follow
  the live Tether rate; admin edits from the panel are layered on top.
- `lib/shelves.ts`, `lib/versions.ts`, `lib/terms.ts` — what customers see (categories, versions, duration, delivery), derived
  from the catalogue. New products need no extra work here.
- `lib/server/` — Postgres (`db.ts`, tables created on first request), accounts (`auth.ts`), rate limits (`limit.ts`),
  card-to-card (`card.ts`), crypto + live Tether rate (`crypto.ts`), orders and fulfilment (`orders.ts`), suppliers.
- `/admin` — orders (card-to-card review first), code stock, products, suppliers, users, discounts.
  Flash deals (/admin/deals, table `flash_deals`): a percent off one product or one of its options until an end time. While a
  deal runs the catalogue itself carries the deal price (`Product.deal`, applied in `lib/catalog-sync.ts`), so the home page
  countdown, product page, cart, checkout, the bot and the order all charge the same; it ends on the second. Discount codes
  and the reseller rate apply only to lines that are not on a deal. Admins are the mobiles
  in `ADMIN_MOBILES` and sign in with `ADMIN_PASSWORD_HASH` (`npm run hash-password`).

## Payments and accounts
- **Card-to-card**: the customer transfers the exact amount to the shop's card (`lib/server/card.ts`, or `CARD_NUMBER`), then enters the last 4 digits of their card
  and the tracking number. The order waits in «در انتظار تأیید پرداخت» until an admin confirms the money arrived; only then
  is it marked paid and delivered (automatically for supplier products).
- **Crypto** (optional): NOWPayments, shown only when its keys are set.
- **Accounts**: mobile + password (scrypt). No SMS. A customer who forgets their password gets a temporary one from
  support (admin › users › «رمز موقت») and changes it in their profile.
- **Prices**: the Tether rate comes live from Wallex or Nobitex and is saved in the database. When they can't be reached,
  the newest of the last live rate and the manual rate on /admin/supplier is used. Checkout never closes.
- **Supplier stock**: an option the supplier no longer has (out of stock, removed from its list, or a price jump held for
  review) shows «ناموجود» and can't be bought, unless the admin has own codes for it in stock. Options that run on the
  customer's own email are not synced and stay on sale. A supplier that can't be reached keeps its last known state.

## Before going live
Set every value in `.env.example`'s "Required" and "Admin" sections. There is no demo mode: without `AUTH_SECRET` the
server refuses to start, and without `ADMIN_PASSWORD_HASH` nobody can open /admin to confirm transfers.

## Server automation (HostVDS)
`deploy/install-automation.sh` (run once as root on the server) installs three systemd timers:
- **accdrop-sync**, every 5 minutes: `deploy/sync-tick.sh` calls `/api/cron/sync` (supplier prices and stock, Tether rate),
  logs one line, and alerts on Telegram (`ALERT_TELEGRAM_TOKEN` / `ALERT_TELEGRAM_CHAT`) when the site or a supplier keeps failing.
- **accdrop-deploy**, every 2 minutes: `deploy/deploy.sh` deploys a new commit of `main` by itself. It builds into the idle slot
  (`.next` / `.next-b`, chosen by the `.dist` file) while the site keeps serving, restarts, checks the site answers and goes back
  to the previous build if not. A commit that fails to build is not retried.
- **accdrop-backup**, every night at 03:30 Tehran time: `deploy/backup.sh` dumps the database to `/var/backups/accdrop` and keeps
  14 days. With `BACKUP_PASSPHRASE` each dump is encrypted; with `BACKUP_TO_TELEGRAM=1` (and a passphrase) a copy is also sent to the
  alert chat, so it lives off the server. Restore: see the top of `deploy/backup.sh`.

Order alerts on Telegram (same bot): a card-to-card receipt waiting for review, an automatic supplier purchase that failed, and a
paid line still undelivered 15 minutes after payment. The sync tick also retries paid lines still waiting for a supplier, so
orders go out by themselves once a wallet is topped up.

## Telegram shop bot
`lib/server/bot/` sells the same catalogue in Telegram with the site's own prices, stock, discount codes and orders: pick a product, share the
phone number (the account), pay card to card, send the receipt photo. The admin approves it in /admin as usual and the customer is told in
the bot (`notify.ts`). Turn it on once with `bash deploy/telegram-bot.sh` on the server; `off` removes it. The admin sets premium emoji by
sending `/emoji` or `/emojipack NAME` to the bot, the logos beside products are in `logos.ts` (`/emojilogos` adds the ones the chosen pack lacks); they need Telegram Premium on the account that owns the bot, else plain emoji show.

The store is also the bot's **Mini App**: «فروشگاه» beside the chat's text box (and «باز کردن فروشگاه» in the bot) opens accdrop.ir
inside Telegram. The site sets that menu button by itself on the bot's first update after a restart (`lib/server/bot/webapp.ts`).
A customer whose Telegram account already shared its number with the bot is signed in from Telegram's signed launch data
(`/api/auth/telegram`); others tap «ورود با شماره تلگرام» on the sign-in page. `components/telegram.tsx` talks to Telegram
without telegram.org's script. Telegram's web client shows the store in an iframe, so pages allow `frame-ancestors
https://web.telegram.org` (the admin panel still allows no frame).

Logs: `journalctl -u accdrop-sync -u accdrop-deploy -u accdrop-backup -f`. Pages never fetch suppliers or exchange rates themselves (that breaks
Next.js static rebuilds); `/api/cron/sync` does.
