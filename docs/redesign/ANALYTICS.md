# Analytics events

`lib/analytics.ts` raises the shop's events. No outside provider is connected. Each event is

- pushed to `window.dataLayer` as `{ event, ...params, device }` (Google Tag Manager's own format),
- dispatched on `window` as `accdrop:track` with `detail: { name, params }`,
- passed to every sink added with `addSink((name, params) => …)`,
- and, for the steps listed under «The shop's own statistics», sent to the shop's own server.

## The shop's own statistics (/admin/traffic)

`page_view`, `view_item`, `add_to_cart`, `begin_checkout`, `add_payment_info`, `payment_submitted`, `search` and
`support_opened` are queued in the browser and sent with `navigator.sendBeacon` to `/api/ev` in one request: 4 seconds
after the first event, or when the tab is hidden. `lib/server/stats.ts` stores them in `site_events` with one insert.

- **Who**: a random id kept in `localStorage` (`accdrop-vid`) and a visit id that changes after 30 minutes without
  activity (`accdrop-sid`). No IP, mobile, account, cookie, order code or form data is stored. Order pages are stored as
  `/orders/:code`; `/admin` is never stored.
- **Source**: on the first page of a visit, `?utm_source=` or the referring site's host, grouped as instagram, google,
  telegram, torob… Use `?utm_source=instagram` on the bio link so Instagram's in-app browser is counted too.
- **Bots**: user agents that look like crawlers or scripts and `navigator.webdriver` browsers are dropped. Tests set
  `localStorage["accdrop-ev-test"]` to be counted.
- **Load**: about one small insert per page. A per-IP cap in memory (120 batches a minute) protects the database.
- **Retention**: rows older than 90 days are deleted by the sync cron (`purgeEvents`).
- **Purchases and revenue** on that page come from the `orders` table (status paid, activating or active), never from the
  browser, so an order is counted once whatever happens on the device.

To connect a provider, add one sink in `lib/analytics.ts` (and its host to the CSP in `next.config.ts`). Update
`app/privacy` first: it tells customers what is collected.

| Event | When |
|---|---|
| `view_item_list`, `select_item` | a product list is seen / a card is opened |
| `search` | one second after typing stops, with the number of results |
| `view_item`, `select_plan` | a product page opens / a version, delivery or duration is chosen |
| `add_to_cart`, `remove_from_cart` | the cart changes |
| `begin_checkout`, `login_completed`, `add_payment_info` | checkout opens / sign-in succeeds / a payment method is used for an order |
| `payment_submitted` | a receipt or reference number was accepted by the server |
| `purchase` | the customer opens an order whose payment the shop has **confirmed**; once per order and device |
| `order_delivered`, `renewal_completed` | the same page shows the order delivered; once per order and device |
| `renewal_started`, `support_opened` | the renew link / support chat is opened |

`purchase` depends on the customer coming back to the order page, so it undercounts. The admin panel stays the source of truth for sales.

**Never send** emails, mobiles, usernames, passwords, receipts, card numbers or delivered codes. `itemOf()` only takes catalogue
facts, and `track()` drops any text that looks like an email, a mobile or a card number.
