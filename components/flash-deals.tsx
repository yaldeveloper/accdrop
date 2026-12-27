"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { optionLabel, productById, type DeliveryType, type Product } from "@/lib/catalog";
import type { DealItem } from "@/lib/deals";
import { termOf } from "@/lib/terms";
import { itemOf, track } from "@/lib/analytics";
import { fa, money, pad2 } from "@/lib/format";
import { ProductLogo } from "./ui";

/** The clock, ticking each second once the page runs in the browser (0 before that, so the server and the first render agree). */
export function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** «۰۲:۱۴:۰۹», or «۲ روز و ۰۳:۱۴:۰۹» for a deal that runs more than a day. */
export function Countdown({ ends, now }: { ends: number; now: number }) {
  if (!now) return <span className="fd-clock" aria-hidden="true">--:--:--</span>;
  const s = Math.max(0, Math.floor((ends - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return (
    <span className="fd-clock" role="timer" aria-label={`${d ? `${fa(d)} روز و ` : ""}${fa(h)} ساعت و ${fa(m)} دقیقه مانده`}>
      {d > 0 && <small>{fa(d)} روز و </small>}<bdi>{pad2(h)}:{pad2(m)}:{pad2(s % 60)}</bdi>
    </span>
  );
}

/** Home page: products on a flash deal, each with what is left of it. A deal that ends while the page is open leaves the list. */
export function FlashDeals({ items }: { items: DealItem[] }) {
  const now = useNow();
  const open = items.filter((x) => !now || x.ends > now);
  if (!open.length) return null;
  const first = Math.min(...open.map((x) => x.ends));
  return (
    <section className="sec sec-first fd" aria-labelledby="fd-h">
      <div className="fd-head">
        <div><h2 id="fd-h">تخفیف لحظه‌ای</h2><p>فقط تا پایان زمان، با همین قیمت در پرداخت حساب می‌شود.</p></div>
        {open.length > 1 && <div className="fd-first"><small>نزدیک‌ترین پایان</small><Countdown ends={first} now={now} /></div>}
      </div>
      <ul className="fd-list">{open.map((x, i) => {
        const p = productById(x.id);
        return (
          <li key={x.id}>
            <Link className="fd-card" href={x.href} onClick={() => track("select_item", { item_list_name: "home_deals", index: i, items: [itemOf({ id: x.id, price: x.price })] })}>
              <span className="fd-off">٪{fa(x.off)} تخفیف</span>
              <ProductLogo id={x.id} size={52} />
              <b className="fd-n"><bdi>{p.name}</bdi></b>
              <span className="fd-o">{termOf(p, x.plan) || optionLabel(p, x.plan)}</span>
              <span className="fd-pr"><s>{money(x.was)}</s><span className="price"><b>{money(x.price)}</b><small>تومان</small></span></span>
              <span className="fd-t"><small>پایان تا</small><Countdown ends={x.ends} now={now} /></span>
            </Link>
          </li>
        );
      })}</ul>
    </section>
  );
}

/** Product page, beside the price: the regular price struck through and the time left, while the chosen option is on a deal. */
export function DealNote({ p, plan, type }: { p: Product; plan: string; type: DeliveryType }) {
  const now = useNow();
  const was = p.deal?.was[plan]?.[type];
  if (!p.deal || was === undefined || (now && p.deal.ends <= now)) return null;
  return (
    <div className="fd-note" role="note">
      <span><b>تخفیف لحظه‌ای ٪{fa(p.deal.off)}</b> <s>{money(was)} تومان</s></span>
      <span className="fd-t"><small>پایان تا</small><Countdown ends={p.deal.ends} now={now} /></span>
    </div>
  );
}
