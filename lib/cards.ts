// What a product card says, shared by server and browser: a family's name, its use and the page it opens.
import { deliveryTypes, isOut, planKeys, soldOut, variantsOf, type DeliveryType, type Product, type Selection } from "./catalog";
import { contentOf, productHref } from "./content";
import { SHELF_NOUN, shelfOf } from "./shelves";
import { termOf, wayOf, WAYS } from "./terms";
import { cheapest, entryVariant, onlyOpen, versionsOf } from "./versions";

/** A family's shared name: «ChatGPT» for Go, Plus and Business; a single product keeps its full name. */
export function nameOf(p: Product): string {
  const only = onlyOpen(p);
  if (only) return only.name;
  return p.family ? p.name : sharedName(p);
}
/** What every version of a family has in common in its name: «ChatGPT», also on the page of «ChatGPT Go». */
function sharedName(p: Product): string {
  const v = variantsOf(p);
  if (v.length < 2) return p.name;
  const words = v.map((x) => x.name.split(" "));
  const same = words[0].filter((w, i) => words.every((x) => x[i] === w) && words[0].slice(0, i).every((y, j) => words.every((x) => x[j] === y)));
  return same.join(" ") || p.name;
}

/**
 * The heading of a product page. A page that sells several versions is named after all of them («ChatGPT»: Go، Plus و Business),
 * whichever version it opens on, so nobody thinks one version or one way of delivery is all there is. Null for a single product.
 */
export function familyTitle(p: Product): { name: string; fa: string; versions: string[]; ways: string } | null {
  const all = variantsOf(p);
  if (all.length < 2) return null;
  const open = all.filter((v) => !soldOut(v)), sold = open.length ? open : all, name = sharedName(p);
  // The Persian name is what the versions' names share too: «چت جی پی تی» of «چت جی پی تی گو» and «اکانت آماده چت جی پی تی گو».
  const words = all.map((v) => (contentOf(v).faName || "").split(" "));
  const fa = words[0].filter((w) => w && words.every((x) => x.includes(w))).join(" ");
  const versions = versionsOf(p), shown = versions.filter((v) => !v.out);
  const ways = [...new Set(sold.flatMap((v) => deliveryTypes(v).map((t) => WAYS[wayOf(v, t)].title)))];
  return { name, fa: fa || name, versions: versions.length > 1 ? (shown.length ? shown : versions).map((v) => v.name) : [], ways: ways.length > 1 ? ways.join("، ") : "" };
}
/** What it is for, in a few words. */
export const useOf = (p: Product) => { const use = p.use?.trim(); return use && use !== p.name.trim() ? use : SHELF_NOUN[shelfOf(p)]; };
/** The page a card opens: the version its price belongs to, so nobody lands on a dearer plan than the card showed. */
export const cardHref = (p: Product) => productHref(entryVariant(p));

/** One tap-able choice of a product outside its own page: what it is called, its price and the exact option it opens. */
export type Choice = Selection & { label: string; price: number; href: string };
const choice = (p: Product, plan: string, type: DeliveryType, label: string): Choice =>
  ({ id: p.id, plan, type, label, price: p.plans[plan]![type]!, href: `${productHref(p)}?plan=${plan}&type=${type}` });

/** The choices in stock of a family (its versions) or of a single product (its durations or amounts), in catalogue order. */
export function choicesOf(p: Product): Choice[] {
  const versions = versionsOf(p).filter((v) => !v.out);
  if (versions.length > 1) return versions.map((v) => { const o = v.offers[0], s = cheapest(o.p, o.type); return choice(o.p, s.plan, s.type, v.name); });
  const one = variantsOf(p).find((v) => !soldOut(v)) ?? p;
  return planKeys(one).flatMap((plan) => {
    const types = deliveryTypes(one).filter((t) => one.plans[plan]?.[t] && !isOut(one, plan, t)).sort((a, b) => one.plans[plan]![a]! - one.plans[plan]![b]!);
    return types.length ? [choice(one, plan, types[0], termOf(one, plan))] : [];
  });
}
