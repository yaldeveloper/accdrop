"use client";

import Link from "next/link";
import { cardHref, nameOf, useOf } from "@/lib/cards";
import { deliveryTypes, familySoldOut, isOut, planKeys, type Product } from "@/lib/catalog";
import { termRange, wayOf, waysOf, WAYS } from "@/lib/terms";
import { cardPrice, onlyOpen } from "@/lib/versions";
import { itemOf, track } from "@/lib/analytics";
import { Price, ProductLogo } from "./ui";
import { Icon } from "./brand";

/** One product (or one family) in a listing. The whole card is the link. */
export function ProductCard({ p, list, index }: { p: Product; list: string; index?: number }) {
  const out = familySoldOut(p);
  const { price, from } = cardPrice(p);
  const only = onlyOpen(p);
  const ways = only ? [...new Set(deliveryTypes(only).filter((t) => planKeys(only).some((m) => only.plans[m]?.[t] && !isOut(only, m, t))).map((t) => wayOf(only, t)))] : waysOf(p);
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
