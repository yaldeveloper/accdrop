// The home hero: one slide per category, each with a few products in stock. Made on the server from the live catalogue.
import type { Product, Selection } from "./catalog";
import { choicesOf, nameOf, useOf } from "./cards";
import { logoOf } from "./logos";
import { SHELVES, shelfOf, type Shelf } from "./shelves";
import { cardPrice, cheapest, entryVariant } from "./versions";
import { productHref } from "./content";

export type HeroItem = Selection & { name: string; label: string; use: string; logo: string; price: number; from: boolean; href: string };
export type HeroSlide = { key: Shelf; title: string; short: string; items: HeroItem[] };

const SHORT: Partial<Record<Shelf, string>> = { ai: "هوش مصنوعی", design: "طراحی", music: "موسیقی", learn: "آموزش", soft: "نرم‌افزار", social: "شبکه‌ها" };
const SHOWN = 3;

/** Different brands first. A category with one brand in stock shows that brand's versions or durations instead. */
function itemsOf(products: Product[]): HeroItem[] {
  const brands = products.filter((p, i) => logoOf(p) && products.findIndex((x) => logoOf(x) === logoOf(p)) === i);
  const only = brands.length === 1 ? choicesOf(brands[0]) : [];
  if (only.length > 1) {
    const p = brands[0], name = nameOf(p);
    return only.slice(0, SHOWN).map((c) => ({ id: c.id, plan: c.plan, type: c.type, name: `${name} ${c.label}`, label: c.label, use: useOf(p), logo: logoOf(p)!, price: c.price, from: false, href: c.href }));
  }
  return brands.slice(0, SHOWN).map((p) => {
    const v = entryVariant(p), s = cheapest(v), { price, from } = cardPrice(p), name = nameOf(p);
    return { ...s, name, label: name, use: useOf(p), logo: logoOf(p)!, price, from, href: productHref(v) };
  });
}

export function heroSlides(products: Product[]): HeroSlide[] {
  return (Object.keys(SHORT) as Shelf[])
    .map((key) => ({ key, title: SHELVES[key], short: SHORT[key]!, items: itemsOf(products.filter((p) => shelfOf(p) === key)) }))
    .filter((s) => s.items.length > 0);
}
