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
