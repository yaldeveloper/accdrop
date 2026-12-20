# AccDrop — اک‌دراپ

Website for **accdrop.ir**: a curated, premium store for AI subscriptions and professional software.

## Stack
- Next.js (App Router) + React + TypeScript
- Plain CSS design system in `app/globals.css` (obsidian / off-white / Signal Lime)
- Self-hosted fonts via Fontsource (Vazirmatn + Inter), so the site does not depend on Google Fonts from Iran

## Run
```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Structure
- `app/` — pages (RTL) and API routes; `proxy.ts` blocks cross-site writes; `next.config.ts` sets security headers
- `lib/catalog/` — the catalogue: `types.ts`, `pricing.ts` (USDT → Toman) and one file per supplier in `products/`
  (`insight`, `cryptorefills`, `quickdigi`, `canboso`, `direct` for what the admin delivers). Prices are in USDT and follow
  the live Tether rate; admin edits from the panel are layered on top.
- `lib/server/` — Postgres (`db.ts`, tables created on first request), accounts (`auth.ts`), rate limits (`limit.ts`),
  card-to-card (`card.ts`), crypto + live Tether rate (`crypto.ts`), orders and fulfilment (`orders.ts`), suppliers.
- `/admin` — orders (card-to-card review first), code stock, products, suppliers, users, discounts. Admins are the mobiles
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

Logs: `journalctl -u accdrop-sync -u accdrop-deploy -u accdrop-backup -f`. Pages never fetch suppliers or exchange rates themselves (that breaks
Next.js static rebuilds); `/api/cron/sync` does.
