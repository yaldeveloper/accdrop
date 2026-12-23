# Analytics events

`lib/analytics.ts` raises the shop's events. **Nothing leaves the browser today**: no provider is connected. Each event is

- pushed to `window.dataLayer` as `{ event, ...params, device }` (Google Tag Manager's own format),
- dispatched on `window` as `accdrop:track` with `detail: { name, params }`,
- passed to every sink added with `addSink((name, params) => …)`.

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
