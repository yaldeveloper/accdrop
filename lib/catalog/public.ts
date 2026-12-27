// What the browser may know about a product. A list of allowed fields, so a new supplier field stays private by default.
import type { ProductContent } from "../content";
import { ALL_PRODUCTS, PRODUCTS } from "./index";
import type { Product } from "./types";

const PUBLIC_FIELDS = [
  "id", "name", "maker", "category", "kind", "axis", "labels", "monogram", "etaMinutes", "description", "use", "plans", "includes",
  "hidden", "badge", "bulk", "ip", "color", "family", "tier", "types", "deliver", "howTo", "warranty", "source", "ask", "out", "deal",
] as const satisfies readonly (keyof Product)[];

/** The finished catalogue for the browser: Toman prices and stock, and the page copy that differs from the code's. */
export type PublicCatalog = { products: Product[]; content: Record<string, ProductContent> };

/** The product without supplier ids, costs, USDT prices and supplier links. Use it for every product handed to a client component. */
export const publicProduct = (p: Product): Product =>
  Object.fromEntries(PUBLIC_FIELDS.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])) as unknown as Product;

/** A product no longer for sale is only needed to show old orders: the browser gets its name and option labels, not its sales copy. */
const STUB_FIELDS = ["id", "name", "maker", "category", "kind", "axis", "labels", "monogram", "etaMinutes", "hidden", "plans", "use", "description", "includes"] as const;
export const stubProduct = (p: Product): Product => {
  const full = publicProduct(p) as unknown as Record<string, unknown>;
  const out = Object.fromEntries(STUB_FIELDS.filter((k) => full[k] !== undefined).map((k) => [k, full[k]])) as Record<string, unknown>;
  out.description = ""; out.use = ""; out.includes = [];
  return out as unknown as Product;
};

/** Replaces the in-memory catalogue with the server's finished one. */
export function setProducts(products: Product[]) {
  ALL_PRODUCTS.splice(0, ALL_PRODUCTS.length, ...products);
  PRODUCTS.splice(0, PRODUCTS.length, ...products.filter((p) => !p.hidden));
}
