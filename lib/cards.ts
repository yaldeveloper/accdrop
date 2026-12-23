// What a product card says, shared by server and browser: a family's name, its use and the page it opens.
import { variantsOf, type Product } from "./catalog";
import { productHref } from "./content";
import { SHELF_NOUN, shelfOf } from "./shelves";
import { entryVariant, onlyOpen } from "./versions";

/** A family's shared name: «ChatGPT» for Go, Plus and Business; a single product keeps its full name. */
export function nameOf(p: Product): string {
  const only = onlyOpen(p);
  if (only) return only.name;
  const v = p.family ? [p] : variantsOf(p);
  if (v.length < 2) return p.name;
  const words = v.map((x) => x.name.split(" "));
  const same = words[0].filter((w, i) => words.every((x) => x[i] === w) && words[0].slice(0, i).every((y, j) => words.every((x) => x[j] === y)));
  return same.join(" ") || p.name;
}
/** What it is for, in a few words. */
export const useOf = (p: Product) => { const use = p.use?.trim(); return use && use !== p.name.trim() ? use : SHELF_NOUN[shelfOf(p)]; };
/** The page a card opens: the version its price belongs to, so nobody lands on a dearer plan than the card showed. */
export const cardHref = (p: Product) => productHref(entryVariant(p));
