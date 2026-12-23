"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import type { PriceRow } from "@/lib/price-list";
import { SHELVES, type Shelf } from "@/lib/shelves";
import { itemOf, track } from "@/lib/analytics";
import { fa, money } from "@/lib/format";
import { Icon } from "./brand";
import { lineKey, useStore } from "./store";
import { ProductLogo } from "./ui";

const SHOWN = 6;

/** Prices of all plans in stock, set like a departures board: choose a category, the prices flip in, one tap adds to the cart. */
export function PriceBoard({ rows }: { rows: PriceRow[] }) {
  const { cart, addLine, openCart, notify } = useStore();
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const tabs = [...new Set(rows.map((r) => r.shelf))], found = shelf ? rows.filter((r) => r.shelf === shelf) : rows;
  // Closed, «همه» shows one row per brand, so the first rows are not six plans of the same service.
  const list = all ? found : (shelf ? found : found.filter((r, i) => found.findIndex((x) => x.brand === r.brand) === i)).slice(0, SHOWN);
  const inCart = new Set(cart.map(lineKey));
  const add = (r: PriceRow) => {
    const { id, plan, type } = r;
    if (inCart.has(lineKey(r))) openCart();
    else if (addLine({ id, plan, type })) notify(`${r.name} به سبد خرید اضافه شد.`);
  };
  return (
    <section className="sec pb" aria-labelledby="pb-h">
      <div className="sec-h"><div><h2 id="pb-h">لیست قیمت</h2><p>قیمت همه پلن‌های موجود، به تومان</p></div></div>
      <div className="pb-t" role="group" aria-label="دسته لیست قیمت">
        {[null, ...tabs].map((t) => <button type="button" key={t ?? "all"} aria-pressed={t === shelf} onClick={() => { setShelf(t); setAll(false); }}>{t ? SHELVES[t] : "همه"}</button>)}
      </div>
      <ul className="pb-l" key={shelf ?? "all"}>
        {list.map((r, i) => {
          const has = inCart.has(lineKey(r)), digits = money(r.price);
          return (
            <li key={r.href} style={{ "--r": i % SHOWN } as CSSProperties}>
              <ProductLogo id={r.id} size={44} />
              <Link href={r.href} onClick={() => track("select_item", { item_list_name: "home_prices", items: [itemOf(r)] })}><b><bdi dir={/[\u0600-\u06FF]/.test(r.name) ? "rtl" : "ltr"}>{r.name}</bdi></b><span>{r.name.includes(r.way) ? r.term : `${r.term}، ${r.way}`}</span></Link>
              <span className="pb-p"><span className="sr">{digits} تومان</span><span aria-hidden="true" dir="ltr">{[...digits].map((d, k) => (/\p{Nd}/u.test(d) ? <i key={k} style={{ "--k": k } as CSSProperties}>{d}</i> : <s key={k} />))}</span></span>
              <button type="button" className={has ? "on" : ""} onClick={() => add(r)} aria-label={has ? `${r.name}، ${r.term} در سبد خرید است؛ مشاهده سبد` : `افزودن ${r.name}، ${r.term} به سبد خرید`}><Icon id={has ? "check" : "plus"} /></button>
            </li>
          );
        })}
      </ul>
      {found.length > list.length && <button type="button" className="btn btn-dark pb-m" onClick={() => setAll(true)}>نمایش همه {fa(found.length)} قیمت</button>}
    </section>
  );
}
