"use client";

import Link from "next/link";
import { deliveryOf, isSub, optionLabel, productById } from "@/lib/catalog";
import { untimed } from "@/lib/terms";
import { productHref } from "@/lib/content";
import { daysLeft, isPaid, passWindow, stageOf, type Order, type OrderLine } from "@/lib/account";
import { fa, faDate } from "@/lib/format";
import { warrantyOf } from "@/lib/facts";
import { Icon } from "./brand";
import { ProductLogo } from "./ui";

export type Held = { order: Order; line: OrderLine; delivered: boolean; end: number | null; left: number; total: number; exact: boolean };

/** Every paid subscription line, the ones that end soonest first. */
export function heldLines(orders: Order[], now: number): Held[] {
  return orders.filter(isPaid).flatMap((order) => order.lines.filter((l) => isSub(productById(l.id))).map((line) => {
    const w = passWindow(order, line);
    return { order, line, delivered: stageOf(order) === 2, end: w.end, left: w.end ? daysLeft(w.end, now) : 0, total: w.totalDays, exact: w.exact };
  })).sort((a, b) => Number(a.delivered) - Number(b.delivered) || (a.end ?? Infinity) - (b.end ?? Infinity));
}
export const isLive = (h: Held) => !h.delivered || h.end === null || h.left > 0;

/** The page that buys the same plan again. */
export const renewHref = (l: OrderLine) => `${productHref(productById(l.id))}?plan=${encodeURIComponent(l.plan)}&type=${l.type}${(l.seats ?? 1) > 1 ? `&seats=${l.seats}` : ""}&renew=1`;

/** One subscription: what it is, how long is left and the way to renew it. */
export function SubCard({ h }: { h: Held }) {
  const p = productById(h.line.id);
  const ended = h.delivered && h.end !== null && h.left === 0;
  const soon = h.delivered && h.end !== null && h.left > 0 && h.left <= 7;
  const bought = h.order.paidAt ?? h.order.createdAt;
  return (
    <article className="sub">
      <header><ProductLogo id={p.id} size={48} /><div><h3><bdi>{p.name}</bdi></h3><small>{untimed(p, h.line.plan) ? deliveryOf(p, h.line.type).title : optionLabel(p, h.line.plan)}</small></div>
        <span className={`bdg ${!h.delivered ? "info" : ended ? "" : soon ? "warn" : "ok"}`}>{!h.delivered ? "در حال آماده‌سازی" : ended ? "پایان‌یافته" : soon ? "رو به پایان" : "تحویل شده"}</span></header>
      {h.delivered && h.end !== null && !ended && (
        <div className="sub-t"><p><b className="num">{fa(h.left)}</b> روز باقی‌مانده</p><div className="bar" aria-hidden="true"><i style={{ width: `${Math.max(3, Math.min(100, (h.left / h.total) * 100))}%` }} /></div></div>
      )}
      <dl>
        <div><dt>تاریخ خرید</dt><dd>{faDate(bought, false)}</dd></div>
        {h.delivered && <div><dt>{h.exact ? "پایان اشتراک" : "پایان تقریبی"}</dt><dd>{untimed(p, h.line.plan) ? "ثبت نشده" : h.end === null ? "بدون تاریخ پایان" : faDate(h.end, false)}</dd></div>}
        <div><dt>گارانتی</dt><dd>{warrantyOf(p, h.line.plan).label}</dd></div>
      </dl>
      {h.delivered && !h.exact && h.end !== null && <small className="muted">از زمان تحویل محاسبه شده است؛ اگر کد را دیرتر فعال کرده باشید، پایان دوره هم دیرتر است.</small>}
      <footer>
        {h.delivered && h.end !== null && !p.hidden && <Link className={`btn btn-sm ${soon || ended ? "btn-main" : "btn-line"}`} href={renewHref(h.line)}><Icon id="refresh" />تمدید</Link>}
        <Link className="btn btn-sm btn-line" href={`/orders/${h.order.code}`}>{h.delivered ? "اطلاعات تحویل" : "پیگیری سفارش"}</Link>
      </footer>
    </article>
  );
}
