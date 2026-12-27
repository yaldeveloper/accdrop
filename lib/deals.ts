// Flash deals as listings show them (shared by server pages and client components).
import type { DeliveryType, Product } from "./catalog";

export type DealItem = { id: string; plan: string; type: DeliveryType; price: number; was: number; off: number; ends: number; href: string };

/** The cheapest option on the product's deal that is in stock: what its card on the home page shows. */
export function dealItem(p: Product, href: string): DealItem | null {
  if (!p.deal) return null;
  const all = Object.entries(p.deal.was).flatMap(([plan, o]) => Object.entries(o).map(([type, was]) => ({ plan, type: type as DeliveryType, was: was as number, price: p.plans[plan]?.[type as DeliveryType] ?? 0 })))
    .filter((x) => x.price > 0 && !p.out?.includes(`${x.plan}|${x.type}`)).sort((a, b) => a.price - b.price);
  const x = all[0];
  return x ? { id: p.id, ...x, off: p.deal.off, ends: p.deal.ends, href: `${href}?plan=${encodeURIComponent(x.plan)}&type=${x.type}` } : null;
}
