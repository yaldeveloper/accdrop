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
- **Card-to-card**: the customer transfers the exact amount to `CARD_NUMBER`, then enters the last 4 digits of their card
  and the tracking number. The order waits in «در انتظار تأیید پرداخت» until an admin confirms the money arrived; only then
  is it marked paid and delivered (automatically for supplier products).
- **Crypto** (optional): NOWPayments, shown only when its keys are set.
- **Accounts**: mobile + password (scrypt). No SMS. A customer who forgets their password gets a temporary one from
  support (admin › users › «رمز موقت») and changes it in their profile.
- **Prices**: the Tether rate comes live from Wallex or Nobitex and is saved in the database. With no rate from the last
  6 hours, checkout is closed rather than selling at a wrong price, so host where those APIs are reachable.

## Before going live
Set every value in `.env.example`'s "Required" and "Admin" sections plus `CARD_NUMBER`. There is no demo mode: without a
valid card number card payments are off, and without `AUTH_SECRET` the server refuses to start.
