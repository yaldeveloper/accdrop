"use client";

import Link from "next/link";
import { cardHref, nameOf, useOf } from "@/lib/cards";
import { deliveryTypes, familySoldOut, isOut, planKeys, variantsOf, type Product } from "@/lib/catalog";
import { termRange, wayOf, waysOf, WAYS } from "@/lib/terms";
import { cardPrice, onlyOpen } from "@/lib/versions";
import { itemOf, track } from "@/lib/analytics";
import { Price, ProductLogo } from "./ui";
import { Icon } from "./brand";
import { fa } from "@/lib/format";

/** One product (or one family) in a listing. The whole row or cell is the link. */
export function ProductCard({ p, list, index }: { p: Product; list: string; index?: number }) {
  const out = familySoldOut(p);
  const { price, from } = cardPrice(p);
  const only = onlyOpen(p);
  const ways = only ? [...new Set(deliveryTypes(only).filter((t) => planKeys(only).some((m) => only.plans[m]?.[t] && !isOut(only, m, t))).map((t) => wayOf(only, t)))] : waysOf(p);
  const term = termRange(p);
  const deal = variantsOf(p).map((v) => v.deal).find(Boolean) ?? p.deal;
  return (
    <Link className={`pc ${out ? "pc-out" : ""}`} href={cardHref(p)}
      onClick={() => track("select_item", { item_list_name: list, index, items: [itemOf({ id: p.id, price })] })}>
      <ProductLogo id={p.id} size={64} />
      <span className="pc-t">
        <b className="pc-n"><bdi>{nameOf(p)}</bdi></b>
        <span className="pc-u">{[useOf(p), term].filter(Boolean).join("، ")}</span>
        <span className="pc-w">{ways.length > 1 ? `${ways.length === 2 ? "دو" : "سه"} روش دریافت` : WAYS[ways[0]].title}</span>
      </span>
      <span className="pc-e">
        {!out && deal && <span className="pc-deal">٪{fa(deal.off)} تخفیف لحظه‌ای</span>}
        {out ? <span className="pc-na">ناموجود</span> : <Price value={price} from={from} />}
        <span className="pc-go" aria-hidden="true"><Icon id="left" /></span>
      </span>
    </Link>
  );
}

export function ProductGrid({ items, list }: { items: Product[]; list: string }) {
  return <ul className="pg">{items.map((p, i) => <li key={p.id}><ProductCard p={p} list={list} index={i} /></li>)}</ul>;
}
