// Turns a product family (ChatGPT Go, Plus, Business…) into the steps of the plan configurator. Everything here is read from
// the catalog: each offer keeps the product id, plan key and delivery type that orders and suppliers use.
import { deliveryOf, deliveryTypes, isOut, minPrice, planKeys, soldOut, variantsOf, type DeliveryType, type Product, type Selection } from "./catalog";

/** «Plus», «Go», «Ultra X5»: the maker's own name for the version, without our notes («Plus گارانتی کامل» → «Plus»). */
export const versionOf = (p: Product) => (p.tier?.match(/[A-Za-z][\w.+-]*/g) ?? []).join(" ") || p.tier || p.name;

/** One way to buy a version: a product and one of its delivery methods. */
export type Offer = { p: Product; type: DeliveryType; title: string; detail: string; price: number; out: boolean };
export type Version = { name: string; offers: Offer[]; price: number; out: boolean };

const openPrice = (p: Product, t: DeliveryType) => {
  const all = planKeys(p).filter((m) => p.plans[m]?.[t]).map((m) => ({ v: p.plans[m]![t]!, out: isOut(p, m, t) }));
  const open = all.filter((x) => !x.out);
  return { price: Math.min(...(open.length ? open : all).map((x) => x.v)), out: !open.length };
};

export function offersOf(p: Product): Offer[] {
  return deliveryTypes(p).map((type) => ({ p, type, title: deliveryOf(p, type).title, detail: deliveryOf(p, type).detail, ...openPrice(p, type) }));
}

/** The versions of a product's family, cheapest per month first; one version when it has no family. */
export function versionsOf(p: Product): Version[] {
  const by = new Map<string, Offer[]>();
  const variants = variantsOf(p);
  for (const v of variants.length ? variants : [p]) {
    const name = versionOf(v);
    by.set(name, [...(by.get(name) ?? []), ...offersOf(v)]);
  }
  return [...by].map(([name, offers]) => {
    const open = offers.filter((o) => !o.out);
    return { name, offers: [...offers].sort((a, b) => Number(a.out) - Number(b.out) || a.price - b.price), price: Math.min(...(open.length ? open : offers).map((o) => o.price)), out: !open.length };
  });
}

/** The cheapest option in stock of one product (or its cheapest at all), so a page opens on the price its card promised. */
export function cheapest(p: Product, type?: DeliveryType): Selection {
  const all = planKeys(p).flatMap((plan) => Object.entries(p.plans[plan] ?? {}).map(([t, v]) => ({ plan, type: t as DeliveryType, v: v as number, out: isOut(p, plan, t) })))
    .filter((x) => !type || x.type === type).sort((a, b) => Number(a.out) - Number(b.out) || a.v - b.v);
  const best = all[0] ?? { plan: planKeys(p)[0], type: deliveryTypes(p)[0] };
  return { id: p.id, plan: best.plan, type: best.type };
}

/** The variant a family's card stands for: the one its «از …» price belongs to. */
export function entryVariant(p: Product): Product {
  const open = variantsOf(p).filter((v) => !soldOut(v));
  return open.length ? open.reduce((a, b) => (minPrice(b) < minPrice(a) ? b : a)) : p;
}
/** When one variant of a family is all that is left, a card names it: «ChatGPT Business», not «ChatGPT» at the Business price. */
export function onlyOpen(p: Product): Product | null {
  const all = variantsOf(p), open = all.filter((v) => !soldOut(v));
  return all.length > 1 && open.length === 1 ? open[0] : null;
}
/** Price line of a card: the lowest price in stock, and whether other options cost more («از»). */
export function cardPrice(p: Product): { price: number; from: boolean } {
  const open = variantsOf(p).filter((v) => !soldOut(v));
  const prices = (open.length ? open : [p]).flatMap((v) => planKeys(v).flatMap((m) => Object.entries(v.plans[m] ?? {}).filter(([t]) => !open.length || !isOut(v, m, t)).map(([, x]) => x as number)));
  const price = Math.min(...prices);
  return { price, from: prices.some((x) => x !== price) };
}
