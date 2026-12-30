// Reseller (نمایندگی) prices, shared by the browser and the server.
//
// An approved reseller pays our cost plus a small fixed profit in dollars, not a percentage off the site price:
//   our profit   = `low` dollars when one unit costs us under `threshold` Toman, else `high` dollars (at today's Tether rate);
//                  always `high` on an option with a guarantee that runs for a period (an account or subscription we may
//                  have to replace: one replacement costs the profit of many sales),
//                  but where that would leave the reseller less than a quarter of what the option earns at the site
//                  price (Stars 50 earns under half a dollar in all), we take half of it and the reseller the other half
//   reseller price = our cost + our profit, rounded up to 1,000 Toman, and always under the site price.
// The amounts, the threshold and whether it applies are set by the admin in /admin/resellers (lib/server/reseller.ts).
// An option whose cost we don't know gets no reseller price: it sells at the site price.
// Resellers only ever see their final price, never our cost or our profit.
import { ALL_PRODUCTS, PRODUCTS, brandOf, listed, deliveryOf, ipPrice, linePrice, optionLabel, planKeys, productById, sellable, soldOut, variantsOf, STATIC_IP, type Product, type Selection } from "@/lib/catalog";
import { SHELVES, shelfOf, type Shelf } from "@/lib/shelves";
import { versionOf } from "@/lib/versions";
import { warrantyOf } from "@/lib/facts";

export type ResellerRule = {
  /** Our profit per unit, in dollars, on options that cost us under `threshold`. */
  low: number;
  /** Our profit per unit, in dollars, on options that cost us `threshold` or more. */
  high: number;
  /** Toman. */
  threshold: number;
};
/** The rule used until the admin saves one. */
export const DEFAULT_RULE: ResellerRule = { low: 0.5, high: 1, threshold: 2_000_000 };
/** The highest profit per unit, in dollars, the panel accepts. */
export const MAX_USD = 20;

/** Option key, as in /admin/pricing: «product|plan|type». */
export const optionKey = (s: { id: string; plan: string; type: string }) => `${s.id}|${s.plan}|${s.type}`;

/** True when the option's guarantee runs for a period (we may have to replace it later), not only at delivery. */
export function guaranteedFor(productId: string, plan: string): boolean {
  const p = ALL_PRODUCTS.find((x) => x.id === productId);
  return !!p && warrantyOf(p, plan).level === "period";
}

/** Our profit per unit on an option sold to a reseller, in Toman, or null when there is none to give (cost unknown, or
 *  price at or under cost). `rate` is Toman per dollar. */
export function partnerProfit(price: number, cost: number | null, rule: ResellerRule, rate: number, guaranteed = false): number | null {
  if (cost === null || !(price > cost) || !(rate > 0)) return null;
  const usd = cost < rule.threshold && !guaranteed ? rule.low : Math.max(rule.low, rule.high);
  const total = price - cost, fixed = Math.round(usd * rate);
  return total - fixed >= total / 4 ? fixed : Math.floor(total / 2);
}

/** One unit's reseller price, or null when the option has no reseller price. */
export function partnerUnit(price: number, cost: number | null, rule: ResellerRule, rate: number, guaranteed = false): number | null {
  const profit = partnerProfit(price, cost, rule, rate, guaranteed);
  if (profit === null) return null;
  const unit = Math.ceil((cost! + profit) / 1000) * 1000;
  return unit < price ? unit : null;
}

/** A cart line at reseller prices: the reseller unit price for each unit plus add-ons, or the site price (with its own
 *  wholesale discount) when that is lower. The two discounts are not added together. */
export function partnerLinePrice(sel: Selection, unit: number | null | undefined): number {
  const site = linePrice(sel);
  if (!unit) return site;
  const p = productById(sel.id);
  const seats = Math.max(1, Math.trunc(sel.seats ?? 1));
  const ip = sel.ip && STATIC_IP.countries[sel.ip] ? ipPrice(p, sel.plan) : 0;
  return Math.min(site, unit * seats + ip);
}

export type ResellerTotals = { orders: number; spent: number; saved: number };
export type ResellerReport = {
  periods: ({ label: "month" | "last" | "all" } & ResellerTotals)[];
  /** The last six Jalali months («1405/10»), oldest first. */
  months: ({ month: string } & ResellerTotals)[];
};
/** What an approved reseller's account knows: whether reseller prices apply now, their unit price of each option (option
 *  key → Toman) and their purchase report. */
export type PartnerInfo = { on: boolean; prices: Record<string, number> | null; report: ResellerReport };

// ----- The reseller's price list, ordered like the shop (lib/shelves.ts): category → brand → version and option -----
export type PriceRow = { key: string; p: Product; sel: Selection; version: string; label: string; way: string; price: number; yours: number };
export type PriceBrand = { id: string; name: string; shelf: Shelf; rows: PriceRow[]; maxProfit: number };
export type PriceShelf = { key: Shelf; title: string; brands: PriceBrand[] };

/** A family's name without its version: «ChatGPT» for ChatGPT Plus, Go and Business. */
export const familyName = (p: Product) => (variantsOf(p).length > 1 ? p.name.replace(versionOf(p), "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim() || p.name : p.name);

/** Every option on sale that has a reseller price, grouped by category and brand, in shop order (cheapest version first,
 *  then by option). Options without a reseller price are left out: they sell at the site price. */
export function priceList(unitOf: (key: string) => number | null | undefined): PriceShelf[] {
  const brands = new Map<string, PriceBrand>();
  for (const p of PRODUCTS) {
    if (p.hidden || soldOut(p)) continue;
    const fam = brandOf(p);
    for (const plan of planKeys(p)) for (const [type, price] of Object.entries(p.plans[plan] ?? {})) {
      const sel = { id: p.id, plan, type } as Selection;
      const yours = unitOf(optionKey(sel));
      if (!price || !yours || !sellable(p, sel)) continue;
      let b = brands.get(fam);
      if (!b) { const root = productById(fam); b = { id: fam, name: familyName(root.hidden ? p : root), shelf: shelfOf(p), rows: [], maxProfit: 0 }; brands.set(fam, b); }
      b.rows.push({ key: optionKey(sel), p, sel, version: variantsOf(p).length > 1 && !optionLabel(p, plan).includes(versionOf(p)) ? versionOf(p) : "", label: optionLabel(p, plan), way: deliveryOf(p, sel.type).title === optionLabel(p, plan) ? "" : deliveryOf(p, sel.type).title, price: price as number, yours });
      b.maxProfit = Math.max(b.maxProfit, (price as number) - yours);
    }
  }
  const shop = listed().map(brandOf);
  const order = (b: PriceBrand) => { const i = shop.indexOf(b.id); return i < 0 ? 1e6 : i; };
  for (const b of brands.values()) {
    const vs = variantsOf(productById(b.id)).map((x) => x.id);
    b.rows.sort((x, y) => vs.indexOf(x.p.id) - vs.indexOf(y.p.id) || x.price - y.price);
  }
  return (Object.keys(SHELVES) as Shelf[]).map((key) => ({ key, title: SHELVES[key], brands: [...brands.values()].filter((b) => b.shelf === key).sort((a, b) => order(a) - order(b)) }))
    .filter((s) => s.brands.length);
}
