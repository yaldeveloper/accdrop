// Every plan in stock with its price, one row per option, for the price board on the home page.
import { brandOf, deliveryTypes, isOut, kindOf, planKeys, variantsOf, type Product, type Selection } from "./catalog";
import { productHref } from "./content";
import { SHELVES, shelfOf, type Shelf } from "./shelves";
import { termOf, untimed, wayOf, WAYS } from "./terms";

export type PriceRow = Selection & { shelf: Shelf; brand: string; name: string; term: string; way: string; price: number; href: string };

/** Listings in the order given, cheapest option of each family first. Gift cards have their own picker with dozens of amounts,
 *  and products still under a supplier's own title have no stated duration, so both are left out. */
export function priceList(products: Product[]): PriceRow[] {
  const order = Object.keys(SHELVES);
  return products.filter((p) => kindOf(p) !== "gift").flatMap((p) => variantsOf(p).flatMap((v) => planKeys(v).filter((plan) => !untimed(v, plan)).flatMap((plan) =>
    deliveryTypes(v).filter((t) => v.plans[plan]?.[t] && !isOut(v, plan, t)).map((type): PriceRow =>
      ({ id: v.id, plan, type, shelf: shelfOf(v), brand: brandOf(v), name: v.name, term: termOf(v, plan), way: WAYS[wayOf(v, type)].title, price: v.plans[plan]![type]!, href: `${productHref(v)}?plan=${plan}&type=${type}` }))))
    .sort((a, b) => a.price - b.price))
    .sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
}
