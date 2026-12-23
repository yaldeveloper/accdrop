"use client";

import Link from "next/link";
import { familySoldOut, variantsOf, type Product } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { SHELF_NOUN, shelfOf } from "@/lib/shelves";
import { termRange, waysOf, WAYS } from "@/lib/terms";
import { cardPrice, entryVariant } from "@/lib/versions";
import { itemOf, track } from "@/lib/analytics";
import { Price, ProductLogo } from "./ui";
import { Icon } from "./brand";

/** A family's shared name: «ChatGPT» for Go, Plus and Business; a single product keeps its full name. */
export function nameOf(p: Product): string {
  const v = p.family ? [p] : variantsOf(p);
  if (v.length < 2) return p.name;
  const words = v.map((x) => x.name.split(" "));
  const same = words[0].filter((w, i) => words.every((x) => x[i] === w) && words[0].slice(0, i).every((y, j) => words.every((x) => x[j] === y)));
  return same.join(" ") || p.name;
}
/** What it is for, in a few words. */
export const useOf = (p: Product) => p.use?.trim() || SHELF_NOUN[shelfOf(p)];
/** The page a card opens: the version its price belongs to, so nobody lands on a dearer plan than the card showed. */
export const cardHref = (p: Product) => productHref(entryVariant(p));

/** One product (or one family) in a listing. The whole card is the link. */
export function ProductCard({ p, list, index }: { p: Product; list: string; index?: number }) {
  const out = familySoldOut(p);
  const { price, from } = cardPrice(p);
  const ways = waysOf(p);
  const term = termRange(p);
  return (
    <Link className={`pc ${out ? "pc-out" : ""}`} href={cardHref(p)}
      onClick={() => track("select_item", { item_list_name: list, index, items: [itemOf({ id: p.id, price })] })}>
      <span className="pc-top"><ProductLogo id={p.id} size={48} />{out && <span className="bdg">ناموجود</span>}</span>
      <b className="pc-n"><bdi>{nameOf(p)}</bdi></b>
      <span className="pc-u">{useOf(p)}</span>
      <span className="pc-m">
        {term && <span><Icon id={p.kind === "gift" ? "card" : "clock"} />{term}</span>}
        <span><Icon id={ways.length > 1 ? "refresh" : ways[0] === "own" ? "user" : ways[0] === "ready" ? "key" : "receipt"} />{ways.length > 1 ? `${ways.length === 2 ? "دو" : "سه"} روش دریافت` : WAYS[ways[0]].title}</span>
      </span>
      <span className="pc-f">
        {out ? <span className="pc-na">فعلاً موجود نیست</span> : <Price value={price} from={from} />}
        <span className={`btn btn-sm ${out ? "btn-line" : "btn-dark"}`}>{out ? "مشاهده جزئیات" : from ? "مشاهده پلن‌ها" : "انتخاب و خرید"}</span>
      </span>
    </Link>
  );
}

export function ProductGrid({ items, list }: { items: Product[]; list: string }) {
  return <ul className="pg">{items.map((p, i) => <li key={p.id}><ProductCard p={p} list={list} index={i} /></li>)}</ul>;
}
