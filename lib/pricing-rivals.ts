// Rival shops for smart pricing (lib/pricing-engine.ts, lib/server/pricing.ts) and the products of theirs that match ours.
//
// AUTO: WooCommerce variations read once a day from the shop's public Store API (/wp-json/wc/store/v1/products/<id>).
// Only shops that answer our server are listed here: the others block visitors from outside Iran, so their prices are typed
// into the panel by hand (each one keeps its date, and an old one stops counting after RIVAL_MAX_DAYS).
//
// SNAPSHOT: the cheapest price at the shops we checked by hand on 28 December 2026, so the first suggestions are not blind.
// It stops counting after SNAPSHOT_MAX_DAYS, like a hand-typed price.

export type Shop = { name: string; base: string };
export const SHOPS = {
  a4a: { name: "اکانت‌فورآل", base: "https://account4all.ir" },
} satisfies Record<string, Shop>;
export type ShopId = keyof typeof SHOPS;

/** Option key «productId|plan|type» → the rival products that sell the same thing. */
export const RIVALS: Record<string, { shop: ShopId; id: number }[]> = {
  "spotify|1|own": [{ shop: "a4a", id: 88290 }],
  "spotify|3|own": [{ shop: "a4a", id: 88289 }],
  "tgpremium|3|username": [{ shop: "a4a", id: 45021 }],
  "tgpremium|6|username": [{ shop: "a4a", id: 45022 }],
  "tgpremium|12|username": [{ shop: "a4a", id: 45023 }],
  "tgstars|50|username": [{ shop: "a4a", id: 110091 }],
  "tgstars|100|username": [{ shop: "a4a", id: 110083 }],
  "tgstars|250|username": [{ shop: "a4a", id: 110088 }],
  "tgstars|500|username": [{ shop: "a4a", id: 110092 }],
  "tgstars|1000|username": [{ shop: "a4a", id: 110084 }],
  "windows-pro|1|code": [{ shop: "a4a", id: 82760 }],
};

export const RIVAL_MAX_DAYS = 10;
export const SNAPSHOT_MAX_DAYS = 14;
export const SNAPSHOT_AT = "2026-12-28";
/** Cheapest comparable price (Toman) at the other shops on SNAPSHOT_AT, with the shop. */
export const SNAPSHOT: Record<string, { price: number; shop: string }> = {
  "chatgpt|1|code": { price: 3_930_000, shop: "آی‌آر پریمیوم" },
  "chatgpt-plus-renew|1|code": { price: 4_879_000, shop: "اومو" },
  "chatgpt-go|1|code": { price: 2_249_000, shop: "اومو" },
  "chatgpt-business|1|own": { price: 3_450_000, shop: "پریمیوم۲۴" },
  "tgpremium|3|username": { price: 4_117_000, shop: "پریمیوم۲۴" },
  "tgpremium|6|username": { price: 5_736_000, shop: "پریمیوم۲۴" },
  "tgpremium|12|username": { price: 9_600_000, shop: "آی‌آر پریمیوم" },
  "tgstars|50|username": { price: 299_900, shop: "اومو" },
  "tgstars|100|username": { price: 599_900, shop: "اومو" },
  "tgstars|250|username": { price: 1_499_000, shop: "اومو" },
  "tgstars|500|username": { price: 2_999_000, shop: "اومو" },
  "tgstars|1000|username": { price: 5_989_000, shop: "اومو" },
  "spotify|1|own": { price: 699_000, shop: "دیجیتال‌رو" },
  "spotify|3|own": { price: 2_330_000, shop: "آی‌آر پریمیوم" },
  "capcut|1|code": { price: 999_000, shop: "دیجیتال‌رو" },
  "duolingo|12|own": { price: 3_410_000, shop: "آی‌آر پریمیوم" },
};

/** Minimum profit for whole products, where the general default (lib/pricing-engine.ts) doesn't fit: a share of the
 *  cost and a floor in Toman. The admin can still set any single option in the panel. */
export const PRODUCT_RULES: Record<string, { margin: number; min: number }> = {
  // Danial, 29 Dec: much smaller profit on Stars.
  tgstars: { margin: 0.08, min: 20_000 },
  // Gift cards sell on thin margins.
  "itunes-us": { margin: 0.05, min: 20_000 },
  "itunes-uk": { margin: 0.05, min: 20_000 },
  "itunes-tr": { margin: 0.05, min: 20_000 },
  "itunes-ca": { margin: 0.05, min: 20_000 },
  "google-play-us": { margin: 0.05, min: 20_000 },
};
/** Minimum profit (Toman) for single options. */
export const OPTION_RULES: Record<string, number> = {
  // Danial, 29 Dec: 500,000 Toman is a sensible profit on a ready ChatGPT Plus account.
  "chatgpt|1|code": 500_000,
};
