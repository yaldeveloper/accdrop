"use client";

import { useState } from "react";
import Link from "next/link";
import { deliveryOf, extrasLabel, isSub, optionLabel, productById } from "@/lib/catalog";
import { STATUS_TITLE, cancelable, isPaid, passWindow, stageOf, type Order, type OrderLine } from "@/lib/account";
import { PAY_TITLE, type PayMethod } from "@/lib/billing";
import { fa, faDate } from "@/lib/format";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { termOf, untimed } from "@/lib/terms";
import { Icon } from "./brand";
import { renewHref } from "./dashboard";
import { OrderReviews } from "./reviews";
import { CopyButton, Price, ProductLogo } from "./ui";

const DAY = 86_400_000;

/** One plain state per order. «نیازمند بررسی»: something is wrong with it and it waits for a person (a refused receipt,
 *  or a cancellation being refunded). */
export function stateOf(o: Order): { title: string; tone: string } {
  if ((o.cancelRequestedAt && !["refunded", "canceled"].includes(o.status)) || (o.status === "pending" && o.transfer?.rejected)) return { title: "نیازمند بررسی", tone: "bad" };
  return { title: STATUS_TITLE[o.status], tone: { pending: "warn", review: "info", paid: "info", activating: "info", active: "ok", canceled: "", refunded: "" }[o.status] };
}
export function StatusChip({ order }: { order: Order }) {
  const s = stateOf(order);
  return <span className={`bdg ${s.tone}`}>{s.title}</span>;
}

/** Placed → paid → being prepared → delivered, with the times that are really known. */
function Timeline({ order }: { order: Order }) {
  const paid = isPaid(order), s = stageOf(order), sent = order.transfer?.at && !order.transfer.rejected ? Date.parse(order.transfer.at) : 0;
  const steps: { t: string; d?: string; state: "done" | "now" | "" }[] = [
    { t: "ثبت سفارش", d: faDate(order.createdAt), state: "done" },
    ...(order.status === "review" || sent ? [{ t: "ثبت رسید پرداخت", d: sent ? faDate(sent) : undefined, state: "done" as const }] : []),
    { t: "تأیید پرداخت", d: order.paidAt ? faDate(order.paidAt) : order.status === "review" ? "در حال بررسی رسید" : "در انتظار پرداخت", state: paid ? "done" : "now" },
    { t: "آماده‌سازی", d: paid && s < 2 ? "در حال انجام" : undefined, state: s === 2 ? "done" : paid ? "now" : "" },
    { t: "تحویل", d: s === 2 && order.activatedAt ? faDate(order.activatedAt) : undefined, state: s === 2 ? "done" : "" },
  ];
  return (
    <ol className="tl">
      {steps.map((x) => (
        <li key={x.t} className={x.state} aria-current={x.state === "now" ? "step" : undefined}>
          <span className="tl-d" aria-hidden="true">{x.state === "done" && <Icon id="check" />}</span>
          <div><b>{x.t}</b>{x.d && <small>{x.d}</small>}</div>
        </li>
      ))}
    </ol>
  );
}

export function OrderRow({ order }: { order: Order }) {
  const names = order.lines.map((l) => productById(l.id).name);
  return (
    <Link href={`/orders/${order.code}`} className="ord">
      <ProductLogo id={order.lines[0]?.id ?? ""} size={44} />
      <span className="ord-t"><b><bdi>{names[0]}</bdi>{names.length > 1 && ` و ${fa(names.length - 1)} مورد دیگر`}</b><small><bdi className="en">{order.code}</bdi>، {faDate(order.createdAt, false)}</small></span>
      <StatusChip order={order} />
      <Price value={order.total} />
      <Icon id="left" />
    </Link>
  );
}

/** Minutes after payment when an undelivered order counts as late: twice its slowest item's usual time, at least 30. */
export const lateAfter = (order: Order) => Math.max(30, 2 * Math.max(0, ...order.lines.map((l) => productById(l.id).etaMinutes)));

/** Cancel before delivery for a full refund (guarantee page), in two taps so it is never pressed by accident. */
function CancelBox({ order, onCancel }: { order: Order; onCancel: (reason: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return <button type="button" className="btn btn-sm btn-text od-cancel" onClick={() => setOpen(true)}>لغو سفارش و بازگشت وجه</button>;
  return (
    <div className="od-cx">
      <p><b>سفارش لغو شود؟</b> هنوز چیزی تحویل داده نشده است و کل مبلغ بازگردانده می‌شود. آماده‌سازی همین حالا متوقف می‌شود.</p>
      <div className="fld"><label htmlFor="od-why">دلیل لغو <small>اختیاری</small></label><input id="od-why" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></div>
      <div className="acts">
        <button type="button" className="btn btn-sm btn-dark" disabled={busy} data-busy={busy} onClick={async () => { setBusy(true); if (!(await onCancel(reason))) setBusy(false); }}>بله، لغو شود</button>
        <button type="button" className="btn btn-sm btn-line" onClick={() => setOpen(false)} disabled={busy}>انصراف</button>
      </div>
    </div>
  );
}

/** What was delivered (a login, a code, an IP). Covered until the customer asks to see it; copying works either way. */
function Secret({ l }: { l: OrderLine }) {
  const [show, setShow] = useState(false);
  const p = productById(l.id), secret = l.secret!, link = /^https?:\/\/\S+$/.test(secret.trim());
  return (
    <div className="sec-box">
      <div className="sec-t"><Icon id="lock" /><b>{l.type === "code" || l.type === "ready" ? receiveOf(p, l.type).title : "اطلاعات تحویل"}</b>
        <button type="button" className="btn btn-sm btn-text" onClick={() => setShow(!show)} aria-expanded={show}><Icon id={show ? "eye-off" : "eye"} />{show ? "پنهان کردن" : "نمایش"}</button></div>
      <pre className={show ? "" : "hid"} dir="auto">{show ? secret : "••••••••••••"}</pre>
      <div className="acts"><CopyButton value={secret} label="کپی اطلاعات" />{link && <a className="btn btn-sm btn-dark" href={secret.trim()} target="_blank" rel="noopener noreferrer">باز کردن لینک</a>}</div>
      {p.howTo && <p className="how"><b>راهنمای فعال‌سازی:</b> {p.howTo}</p>}
      <small>این اطلاعات فقط در حساب شما نمایش داده می‌شود. آن را در اختیار دیگران قرار ندهید.</small>
    </div>
  );
}

function Line({ order, l }: { order: Order; l: OrderLine }) {
  const p = productById(l.id), paid = isPaid(order), done = stageOf(order) === 2 || !!l.deliveredAt || !!l.secret;
  const w = passWindow(order, l), war = warrantyOf(p, l.plan), from = l.deliveredAt ?? (l.secret ? order.activatedAt ?? order.paidAt : null);
  return (
    <li>
      <div className="od-l"><ProductLogo id={p.id} size={48} />
        <div><b><bdi>{p.name}</bdi></b><small>{[isSub(p) ? termOf(p, l.plan) : optionLabel(p, l.plan), deliveryOf(p, l.type).title].filter(Boolean).join("، ")}</small>{extrasLabel(l) && <small>{extrasLabel(l)}</small>}</div>
        <Price value={l.price} /></div>
      <dl className="od-f">
        {l.type === "own" && l.email && !p.ask?.password && <div><dt>فعال‌سازی روی</dt><dd className="en">{l.email}</dd></div>}
        {l.type === "own" && l.email && p.ask?.password && <div><dt>فعال‌سازی روی</dt><dd className="en">{l.email.split(/[\s:|]+/)[0]}</dd></div>}
        {l.type === "username" && l.username && <div><dt>ارسال به</dt><dd className="en">{l.username}</dd></div>}
        {paid && !done && <div><dt>زمان معمول تحویل</dt><dd>{whenOf(p, l.type)}</dd></div>}
        {done && isSub(p) && !untimed(p, l.plan) && <div><dt>{w.exact ? "پایان اشتراک" : "پایان تقریبی"}</dt><dd>{w.end === null ? "بدون تاریخ پایان" : faDate(w.end, false)}</dd></div>}
        {paid && <div><dt>گارانتی</dt><dd>{war.label}{from && war.days ? `، تا ${faDate(from + war.days * DAY, false)}` : ""}</dd></div>}
      </dl>
      {l.secret && <Secret l={l} />}
      {done && isSub(p) && w.end !== null && !p.hidden && <Link className="btn btn-sm btn-line" href={renewHref(l)}><Icon id="refresh" />تمدید همین پلن</Link>}
    </li>
  );
}

function Status({ order, now, onPay, paying }: { order: Order; now: number; onPay?: () => void; paying?: boolean }) {
  const s = stageOf(order), paid = isPaid(order);
  const since = order.transfer?.at ? Date.parse(order.transfer.at) : order.paidAt ?? order.createdAt;
  const tickets = <Link className="link" href="/account/tickets">تیکت‌ها</Link>;
  if (order.status === "refunded") return <p className="note"><Icon id="refresh" /><span>مبلغ این سفارش بازگردانده شده است.</span></p>;
  if (order.status === "canceled") return <p className="note"><Icon id="info" /><span>این سفارش لغو شده یا مهلت پرداخت آن پایان یافته است. اگر مبلغی واریز کرده‌اید، از بخش {tickets} به ما اطلاع دهید.</span></p>;
  if (order.cancelRequestedAt) return <p className="note bad"><Icon id="info" /><span>درخواست لغو در {faDate(order.cancelRequestedAt)} ثبت و آماده‌سازی متوقف شد. بازگشت وجه در {tickets} پیگیری می‌شود.</span></p>;
  if (order.status === "pending") return (
    <div className="od-pay">
      {order.transfer?.rejected ? <p className="note bad"><Icon id="alert" /><span><b>رسید تأیید نشد:</b> {order.transfer.rejected}. لطفاً رسید درست را ثبت کنید یا به پشتیبانی پیام دهید.</span></p>
        : <p className="note warn"><Icon id="clock" /><span>این سفارش هنوز پرداخت نشده است.</span></p>}
      {onPay && <button type="button" className="btn btn-main btn-block" onClick={onPay} disabled={paying} data-busy={paying}>{order.transfer?.rejected ? "ثبت دوباره رسید" : "پرداخت سفارش"}</button>}
    </div>
  );
  if (order.status === "review") return <p className="note info"><Icon id="clock" /><span>رسید شما ثبت شد و در حال بررسی است. بررسی در ساعت کاری (۹ صبح تا ۱۲ شب) معمولاً کمتر از یک ساعت زمان می‌برد.</span></p>;
  if (paid && s < 2 && now - since > lateAfter(order) * 60_000) return <p className="note warn"><Icon id="clock" /><span>آماده‌سازی این سفارش بیش از زمان معمول طول کشیده و در حال پیگیری است. می‌توانید منتظر بمانید یا سفارش را لغو کنید و کل مبلغ را پس بگیرید.</span></p>;
  if (s < 2) return <p className="note info"><Icon id="box" /><span>پرداخت تأیید شد و سفارش در حال آماده‌سازی است. نتیجه در همین صفحه نمایش داده می‌شود و لازم نیست صفحه باز بماند.</span></p>;
  return <p className="note ok"><Icon id="check" /><span>سفارش تحویل شد. اطلاعات و راهنمای استفاده در بخش اقلام سفارش است.</span></p>;
}

export function OrderDetail({ order, now, onPay, paying, onCancel }: { order: Order; now: number; onPay?: () => void; paying?: boolean; onCancel?: (reason: string) => Promise<boolean> }) {
  const paid = isPaid(order), over = order.status === "canceled" || order.status === "refunded";
  return (
    <div className="od">
      <header className="pg-h od-h"><div><h1>سفارش <bdi className="en">{order.code}</bdi></h1><p>{faDate(order.createdAt)}</p></div><StatusChip order={order} /></header>
      <div className="od-g">
        <section className="panel od-items">
          <h2>اقلام سفارش</h2>
          <ul>{order.lines.map((l, i) => <Line key={i} order={order} l={l} />)}</ul>
          <dl className="tot">
            {(order.discount > 0 || !!order.credit) && <div><dt>جمع</dt><dd><Price value={order.subtotal} /></dd></div>}
            {order.discount > 0 && <div className="off"><dt>{order.partner ? "قیمت نمایندگی" : "تخفیف"}</dt><dd><Price value={-order.discount} /></dd></div>}
            {!!order.credit && <div className="off"><dt>{over ? "اعتبار حساب (به حساب شما برگشت)" : "اعتبار حساب"}</dt><dd><Price value={-order.credit} /></dd></div>}
            <div className="sum"><dt>{paid ? "مبلغ پرداخت‌شده" : "مبلغ سفارش"}</dt><dd><Price value={order.total} /></dd></div>
            {paid && order.payMethod && order.payMethod in PAY_TITLE && <div><dt>روش پرداخت</dt><dd>{PAY_TITLE[order.payMethod as PayMethod]}</dd></div>}
          </dl>
        </section>
        <section className="panel od-st">
          <h2>وضعیت سفارش</h2>
          <Status order={order} now={now} onPay={onPay} paying={paying} />
          {!over && <Timeline order={order} />}
          {onCancel && cancelable(order) && <CancelBox order={order} onCancel={onCancel} />}
          <div className="od-act">
            <Link className="btn btn-line btn-block" href={`/account/tickets/new?topic=order&order=${order.code}`}><Icon id="chat" />پشتیبانی این سفارش</Link>
            {paid && <Link className="btn btn-line btn-block" href={`/orders/${order.code}/invoice`}><Icon id="receipt" />{order.invoice ? "مشاهده فاکتور رسمی" : "مشاهده فاکتور"}</Link>}
          </div>
        </section>
      </div>
      <OrderReviews order={order} />
    </div>
  );
}

/**
 * On a product page: the delivered state of the real order page, for this product and way of delivery, filled with
 * made-up details, so a buyer sees what they will get before paying. Nothing in it belongs to a customer; the delivered
 * login or code stays covered, as it is until a buyer taps «نمایش». It is inert: nothing in it can be pressed.
 */
export function DeliverySample({ id, plan, type, price, at }: { id: string; plan: OrderLine["plan"]; type: OrderLine["type"]; price: number; at: number }) {
  const line: OrderLine = {
    id, plan, type, price, deliveredAt: at,
    ...(type === "own" ? { email: "you@gmail.com" } : type === "username" ? { username: "@username" } : { secret: "نمونه" }),
  };
  const order: Order = { code: "AD-000000", createdAt: at - 40 * 60_000, paidAt: at - 30 * 60_000, activatedAt: at, lines: [line], subtotal: price, discount: 0, total: price, mobile: "", status: "active" };
  return (
    <details className="dsm">
      <summary><span><b>نمونه صفحه تحویل</b><small>بعد از پرداخت، صفحه سفارش شما همین شکل را دارد</small></span><Icon id="down" /></summary>
      <div className="dsm-f">
        <span className="dsm-tag">نمونه با اطلاعات ساختگی</span>
        <div className="od-items" inert>
          <Status order={order} now={at} />
          <ul><Line order={order} l={line} /></ul>
        </div>
        <small className="muted">اطلاعات واقعی سفارش فقط در حساب کاربری خود شما نمایش داده می‌شود{type === "own" || type === "username" ? "." : " و تا روی «نمایش» نزنید پوشیده می‌ماند."}</small>
      </div>
    </details>
  );
}
