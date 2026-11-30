"use client";

import Link from "next/link";
import { DELIVERY, extrasLabel, isSub, optionLabel, productById, deliveryOf } from "@/lib/catalog";
import { STAGES, STATUS_TITLE, isPaid, passWindow, stageOf, type Order } from "@/lib/account";
import { fa, faDate, money } from "@/lib/format";
import { BrandLogo, Icon } from "./brand";
import { NumberBox } from "./numbers";
import { receiveOf, warrantyOf } from "@/lib/facts";
import { comboById } from "@/lib/combos";

const DAY = 86_400_000;
/** «۲۵ روز گارانتی، تا ۳۰ آبان» once delivered, so the customer knows the exact last day to report a problem. */
function WarrantyLine({ order, line }: { order: Order; line: Order["lines"][number] }) {
  const w = warrantyOf(productById(line.id), line.plan);
  const from = line.deliveredAt ?? (line.secret ? order.activatedAt ?? order.paidAt : null);
  return <small className={`od-war w-${w.level}`}>{w.label}{from && w.days ? <>، تا {faDate(from + w.days * DAY, false)}</> : null}</small>;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function StatusChip({ order, now }: { order: Order; now?: number }) {
  const cls = isPaid(order) ? `s${stageOf(order)}` : "sx";
  return <span className={`chip ${cls}`}><i />{STATUS_TITLE[order.status]}</span>;
}

/** Paid → activating → active, with times and a live countdown. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function OrderTimeline({ order, now }: { order: Order; now?: number }) {
  const s = stageOf(order);
  const eta = Math.max(...order.lines.map((l) => productById(l.id).etaMinutes));
  const items = [
    { t: STAGES[0], d: faDate(order.paidAt ?? order.createdAt) },
    { t: STAGES[1], d: s === 1 ? (eta ? <>معمولاً کمتر از <span className="num">{fa(eta)}</span> دقیقه</> : "در حال تحویل") : s > 1 ? "انجام شد" : "در صف" },
    { t: STAGES[2], d: s === 2 && order.activatedAt ? faDate(order.activatedAt) : "همین‌جا نمایش داده می‌شود" },
  ];
  return (
    <ol className="tl">
      {items.map((it, i) => (
        <li key={i} className={i < s ? "done" : i === s ? (s === 2 ? "done" : "now") : ""}>
          <span className="tl-dot" />
          <div><b>{it.t}</b><small>{it.d}</small></div>
        </li>
      ))}
    </ol>
  );
}

export function OrderRow({ order, now }: { order: Order; now: number }) {
  return (
    <Link href={`/orders/${order.code}`} className="ord-row">
      <span className="ord-logos">{order.lines.slice(0, 3).map((l, i) => <span className="mono" key={i}><BrandLogo id={l.id} size={18} /></span>)}</span>
      <span className="ord-t"><b className="en">{order.code}</b><small>{order.lines.map((l) => productById(l.id).name).join("، ")}</small></span>
      <span className="ord-d muted">{faDate(order.createdAt, false)}</span>
      <StatusChip order={order} now={now} />
      <span className="ord-p num">{money(order.total)}</span>
      <Icon id="arrow" className="arrow" />
    </Link>
  );
}

export function OrderDetail({ order, now, onPay, paying }: { order: Order; now: number; onPay?: () => void; paying?: boolean }) {
  const s = stageOf(order);
  const paid = isPaid(order);
  return (
    <div className="od">
      <div className="od-h">
        <div>
          <small className="muted">سفارش</small>
          <h1 className="en">{order.code}</h1>
          <small className="muted">{faDate(order.createdAt)}</small>
        </div>
        <StatusChip order={order} now={now} />
      </div>
      <div className="od-g">
        <div className="od-card">
          <h2>وضعیت</h2>
          {paid ? <>
            <OrderTimeline order={order} now={now} />
            {s < 2 ? <p className="muted od-tip">{order.lines.some((l) => l.number) ? "شماره را در اپ وارد کن؛ کد تأیید در همین صفحه، کنار شماره نمایش داده می‌شود." : "لازم نیست این صفحه باز بماند؛ وقتی تحویل شد همین‌جا نمایش داده می‌شود."}</p>
              : <p className="od-tip ok">همه‌چیز تحویل شد. راهنمای استفاده کنار هر مورد نوشته شده؛ مشکلی بود، تیکت بزن.</p>}
          </> : order.status === "refunded" ? <p className="muted od-tip">مبلغ این سفارش به کارتت برگشت داده شد.</p>
          : order.status === "review" ? <p className="od-tip">واریزت ثبت شد و در حال بررسی است. معمولاً کمتر از یک ساعت (در ساعت کاری پشتیبانی) طول می‌کشد؛ بعد از تأیید، سفارش خودکار تحویل می‌شود.</p> : <>
            <p className="od-tip">{order.transfer?.rejected ? <>واریز قبلی تأیید نشد: {order.transfer.rejected}. اگر واریز کرده‌ای، اطلاعاتش را دوباره و دقیق ثبت کن یا تیکت بزن.</> : order.status === "pending" ? "این سفارش هنوز پرداخت نشده." : "پرداخت انجام نشد."}</p>
            {onPay && <button className="btn btn-paper" onClick={onPay} disabled={paying}>{paying ? "صبر کن…" : <>پرداخت <span className="num">{money(order.total)}</span> تومان</>}</button>}
          </>}
        </div>
        <div className="od-card">
          <h2>اقلام سفارش</h2>
          <ul className="od-lines">
            {order.lines.map((l, i) => {
              const p = productById(l.id);
              const w = passWindow(order, l);
              return (
                <li key={i}>
                  <span className="mono"><BrandLogo id={p.id} size={22} /></span>
                  <div className="od-l">
                    <b className="en">{p.name}</b>
                    <small>{optionLabel(p, l.plan)} • {deliveryOf(p, l.type).title}</small>
                    {extrasLabel(l) && <small className="od-x">{extrasLabel(l)}</small>}
                    {l.combo && <small className="od-x">{comboById(l.combo)?.name ?? "کمبو پک"}</small>}
                    {l.type === "own" && l.email && <small className="ltr-i">فعال‌سازی روی {p.ask ? `${p.ask.short} ` : ""}<span className="en">{l.email}</span></small>}
                    {l.type === "username" && l.username && <small className="ltr-i">ارسال به <span className="en">{l.username}</span></small>}
                    {s === 2 && isSub(p) && <small className="ok">فعال تا {faDate(w.end, false)}</small>}
                    {paid && l.number && l.lineId ? <NumberBox code={order.code} lineId={l.lineId} initial={l.number} /> : <>
                    {l.secret && <small className="od-secret"><span>{l.type === "code" || l.type === "ready" ? receiveOf(p, l.type).title : l.type === "number" ? "شماره" : l.ip ? "مشخصات آی‌پی ثابت" : "اطلاعات تحویل"}</span><b className="en">{l.secret}</b></small>}
                    {l.secret && l.type === "code" && p.howTo && <small className="muted">{p.howTo}</small>}
                    {paid && <WarrantyLine order={order} line={l} />}
                    {paid && !l.secret && (l.type === "code" || l.type === "number" || l.type === "ready") && <small className="muted">به‌محض آماده شدن همین‌جا نمایش داده می‌شود.</small>}
                    </>}
                  </div>
                  <span className="num">{money(l.price)}</span>
                </li>
              );
            })}
          </ul>
          <dl className="co-totals">
            <div><dt>جمع</dt><dd className="num">{money(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="disc"><dt>تخفیف</dt><dd className="num">−{money(order.discount)}</dd></div>}
            <div className="tot"><dt>{paid ? "پرداخت شده" : "مبلغ سفارش"}</dt><dd><b className="num">{money(order.total)}</b> <small>تومان</small></dd></div>
          </dl>
        </div>
      </div>
      <div className="od-actions">
        <Link className="btn btn-paper" href="/account">رفتن به داشبورد <Icon id="arrow" className="arrow" /></Link>
        {paid && <Link className="btn btn-ghost" href={`/orders/${order.code}/invoice`}>{order.invoice ? "فاکتور رسمی" : "فاکتور"}</Link>}
        <Link className="btn btn-ghost" href={`/account/tickets/new?topic=order&order=${order.code}`}>تیکت برای این سفارش</Link>
      </div>
    </div>
  );
}
