# AccDrop storefront audit (before v2 redesign)

Audited 23 Dec 2026 against `main` at `44fcb83`, the live site (accdrop.ir) at 390×844 and 1440×900, and a local
build with an empty database. Priorities: **P0** blocks purchasing or misstates a transaction, **P1** critical usability
and conversion, **P2** visual consistency, **P3** enhancements.

## What already works (kept as is)
- Prices are recomputed on the server when an order is placed (`lib/server/orders.ts` → `linePrice`, `sellable`), so
  a stale price in the browser cannot be charged. Out-of-stock options (`out`, `stockOut`) are refused there too.
- Card-to-card flow with receipt upload, shrink-before-upload, admin review, unpaid-order expiry.
- Supplier sync runs on the server (`/api/cron/sync` from systemd timers), not on Vercel; pages never call suppliers.
- Mobile + password accounts; checkout asks for sign-in only at the payment step and keeps the cart.
- Search already normalises Arabic/Persian letters, digits, ZWNJ and has Persian aliases.

## P0
| # | Problem | Where | Fix in v2 |
|---|---|---|---|
| 0.1 | Product JSON-LD marks every offer `InStock`, including options that show «ناموجود» on the page. Structured data must match what is visible. | `app/[slug]/page.tsx` | Availability per offer from `isOut`; `AggregateOffer` only over open offers. |
| 0.2 | Footer lists «USDT · BTC · TRX» as payment methods on every page, but crypto only exists when NOWPayments keys are set (they are not in production). A non-working payment method is advertised. | `components/sections.tsx` Footer | Payment methods come from the server's real configuration. |
| 0.3 | Delivered secrets (account passwords, codes) are printed in clear on the order page as soon as it opens, also on a shared or projected screen. | `components/orders.tsx` | Hidden by default, revealed per line, copy button. |
| 0.4 | Dead purchase path: `completeOrder()` creates a random fake order code (`AD-4xxxx`) and the «product» drawer can add items without the product page's stock check. Not reachable today, but a trap. | `components/store.tsx`, `components/sheet.tsx` | Removed. |
| 0.5 | The «email and password» a customer gives for account activation was lower-cased and saved as their profile email, so a password with a capital letter reached the team wrong. | `components/account.tsx`, `lib/server/orders.ts` | Two fields; stored exactly as typed; never kept as the profile email or in the browser. |
| 0.6 | A price that moved between opening checkout and ordering was charged without telling the customer. | `/api/orders` | The browser sends the price it showed; a difference stops the order and asks for confirmation. |
| 0.7 | A double tap or a retry on a slow connection placed two orders. | `/api/orders` | An identical unpaid order from the last two minutes is reopened. |
| 0.8 | The terms page claimed payment through a bank gateway, which does not exist, and still held placeholder text. | `app/terms` | Rewritten to what the shop does. |
| 0.9 | `/login?next=` accepted other sites (open redirect). | `app/(user)/login` | Internal paths only. |

## P1
| # | Problem | Fix |
|---|---|---|
| 1.1 | Mobile hero fills the first screen (headline, paragraph, search, two buttons, category tiles, marquee); the first price appears after ~1,900px. | Compact hero (≈220px); real product cards with prices inside the first 844px. |
| 1.2 | Sections use `.reveal` and stay invisible until JavaScript and an IntersectionObserver run: blank areas in full-page captures, for crawlers and on slow phones. | No hide-until-JS content. |
| 1.3 | Three search inputs on the home page (hero search, catalog search, header palette) and the categories appear three times (hero tiles, rail, rows). | One search (header/bottom bar dialog + catalog page), one category navigation. |
| 1.4 | Floating chat button sits over the bottom bar and the purchase controls on phones. | No floating button on phones; support in the header, product page and account. Desktop button hidden on purchase pages. |
| 1.5 | Product page: the 6 ChatGPT and 8 Gemini variants are separate pages with names like «Plus گارانتی کامل», «Pro لینک»; the version list doesn't say what differs (delivery, warranty, time). | Configurator derived from the catalog: version → type → duration → delivery method, with what changes for each choice, plus a comparison table. |
| 1.6 | Mobile purchase button sits below the version list, facts and notes. | Price + button right after the choice; sticky bar with price and button. |
| 1.7 | Category «کار، طراحی و یادگیری» holds 19 unrelated items (VPNs, iTunes cards, Windows keys, Telegram Premium, Coursera). | Display categories derived from each product (AI, design, learning, software, VPN, music, social, gift cards, other); old `?c=` links still work. |
| 1.8 | Catalog cannot filter by availability, price or delivery, and filters are not in the URL except category and query. | Filter sheet with availability, price range, delivery, sort; all in the URL. |
| 1.9 | Cards don't show duration or a clear action; sold-out cards mix with available ones on the home rails. | New card: logo, name, use, duration, delivery, price, action; sold-out last and greyed with «ناموجود». |
| 1.10 | A 7-day plan counted as 210 days in the customer's account, and products imported from a supplier showed «یک ماهه» although nobody stated a duration. | `lib/terms.ts`: duration comes from the plan's label; without one, none is shown. |
| 1.11 | «تحویل خودکار / فوری» slogans contradicted the delivery times beside them. | Delivery time comes from the product's own data only. |

## P2
- Dark marketing look with light «sheets» sliding over it; 20 stacked CSS layers (`v3`…`v20`) in a 197 KB `globals.css` with conflicting rules.
- 11–13px grey text on dark backgrounds (contrast below 4.5:1 in places), 2px button radius next to 24px cards.
- Monogram squares («GA», «MS», «CO») next to real logos; logos drawn in one colour without a consistent container.
- Orbit animation, marquee, «ACCESS PASS» card and product «scenes» are decoration with no purchase function.
- Copy uses informal or slogan lines («یک آدم جواب می‌دهد»، «تحویلی کار نکرد؟»).

## P3
- No analytics event layer.
- Popular products are hand-picked but labelled «پرفروش‌ها» in the footer without sales data.
- Club tiers («اینسایدر»، «پرایم») promise perks (۵٪ renewal discount, personal agent) that nothing implements; the components are unused.

## Backend / operations notes (reported, not changed)
- The KP wallet was empty at the last check: automatic code deliveries wait until it is topped up; the sync retries them.
  The «items closed when the supplier wallet can't pay» rule is in PR #56.
- Telegram alert bot not configured (`ALERT_TELEGRAM_*`), so failed deliveries are only visible in /admin.
- No online gateway and no eNamad; the redesign shows only card-to-card (and crypto when its keys exist).
