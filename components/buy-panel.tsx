"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { isOut, MAX_QTY, axisOf, deliveryTypes, bulkOff, isSub, linePrice, nounOf, optionLabel, planKeys, priceOf, variantsOf, type DeliveryType, type Months, type Product, type Selection, deliveryOf } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import { Icon } from "./brand";
import { lineKey, useStore } from "./store";
import { openChat } from "./chat";
import { VersionPicker } from "./version-picker";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";

function initial(p: Product): Selection {
  // The cheapest option in stock, so the page opens on the price the card promised («از …»). Ties keep catalog order.
  let best: Selection | null = null, bestPrice = Infinity;
  for (const plan of planKeys(p)) for (const [t, v] of Object.entries(p.plans[plan] ?? {})) {
    if (isOut(p, plan, t) || !((v as number) < bestPrice)) continue;
    best = { id: p.id, plan, type: t as DeliveryType }; bestPrice = v as number;
  }
  if (best) return best;
  const plan = planKeys(p)[0];
  return { id: p.id, plan, type: Object.keys(p.plans[plan] ?? {})[0] as DeliveryType };
}

const lowest = (p: Product, m: Months) => Math.min(...(Object.values(p.plans[m] ?? {}) as number[]));

/** The purchase card on a product page: duration, delivery method, price, one main button. */
export function BuyPanel({ product: p }: { product: Product }) {
  const { addLine, notify } = useStore();
  const router = useRouter();
  const [sel, setSel] = useState<Selection>(() => initial(p));
  const months = planKeys(p);
  const types = deliveryTypes(p);
  const offers = Object.fromEntries(Object.entries(p.plans[sel.plan] ?? {}).filter(([t]) => !isOut(p, sel.plan, t))) as Partial<Record<DeliveryType, number>>;
  const unavailable = isOut(p, sel.plan, sel.type);
  const perMonth = months.map((m) => lowest(p, m) / Number(m));
  const unit = priceOf(sel);
  const seats = sel.seats ?? 1;
  const price = linePrice(sel);
  const full = (unit.was ?? unit.price) * seats;
  const was = full > price ? full : undefined;
  const off = bulkOff(p, seats);
  const variants = variantsOf(p);
  const share = Math.round(price / seats / 1000) * 1000;
  const bulk = !!p.bulk?.length;
  /** Wholesale: units ready for instant delivery per option (null = unknown or refilled by a supplier). */
  const [stock, setStock] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (!bulk) return;
    fetch(`/api/stock?id=${p.id}`).then((r) => r.json()).then((j) => setStock(j.stock ?? null)).catch(() => {});
  }, [bulk, p.id]);
  const left = stock ? stock[sel.plan] ?? 0 : MAX_QTY;
  /** Not enough in stock right now: the order is still taken and delivered automatically once stock is uploaded. */
  const later = bulk && seats > left;

  // Renewal links from the dashboard carry ?plan=&type=.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const plan = q.get("plan") as Months | null, type = q.get("type") as DeliveryType | null;
    if (plan && type && p.plans[plan]?.[type]) setSel((s) => ({ ...s, plan, type }));
    const seats = Number(q.get("seats"));
    if (p.bulk?.length && seats > 1 && seats <= MAX_QTY) setSel((s) => ({ ...s, seats }));
  }, [p]);

  const cta = useRef<HTMLButtonElement>(null);
  const [ctaVisible, setCtaVisible] = useState(true);
  useEffect(() => {
    const el = cta.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCtaVisible(e.isIntersecting || e.boundingClientRect.top > innerHeight));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const choose = (patch: Partial<Selection>) => setSel((s) => {
    const next = { ...s, ...patch };
    const o = p.plans[next.plan] ?? {};
    if (!o[next.type] || isOut(p, next.plan, next.type)) next.type = (Object.keys(o).find((t) => !isOut(p, next.plan, t)) ?? Object.keys(o)[0]) as DeliveryType;
    return next;
  });
  const setQty = (n: number) => setSel((s) => ({ ...s, seats: Math.min(MAX_QTY, Math.max(1, Math.trunc(n) || 1)) }));
  const buy = () => { addLine(sel); router.push(`/checkout?only=${encodeURIComponent(lineKey(sel))}`); };
  const rcv = receiveOf(p, sel.type);
  const war = warrantyOf(p, sel.plan);
  const add = () => notify(addLine(sel) ? `${p.name} به سبد اضافه شد` : "این مورد از قبل در سبد هست");

  return (
    <div className="bx" id="buy">
      <h2 className="bx-t">انتخاب {nounOf(p)}</h2>

      {variants.length > 1 && <VersionPicker product={p} variants={variants} />}

      {months.length > 1 && <fieldset className="bx-g">
        <legend>{axisOf(p)}</legend>
        <div className={`bx-seg ${months.length > 3 ? "bx-seg4" : ""}`} style={{ "--n": Math.min(months.length, 4) } as CSSProperties}>
          {months.map((m, i) => {
            const save = isSub(p) && i > 0 ? Math.round((1 - perMonth[i] / perMonth[0]) * 100) : 0;
            const on = m === sel.plan;
            const open = Object.keys(p.plans[m] ?? {}).filter((x) => !isOut(p, m, x));
            const t = (open.includes(sel.type) ? sel.type : open[0] ?? Object.keys(p.plans[m] ?? {})[0]) as DeliveryType;
            const pr = priceOf({ id: p.id, plan: m, type: t }).price;
            return (
              <label key={m} className={`bx-s ${on ? "on" : ""}`}>
                <input type="radio" name="plan" checked={on} onChange={() => choose({ plan: m })} />
                {save > 0 && <span className="bx-tag">{fa(save)}٪ ارزان‌تر</span>}
                <b>{optionLabel(p, m)}</b>
                <small className="num">{open.length ? money(pr) : "ناموجود"}</small>
              </label>
            );
          })}
        </div>
      </fieldset>}

      {types.length > 1 ? <fieldset className="bx-g">
        <legend>نحوه تحویل {types.length > 1 && <a href="#delivery" className="bx-help">فرقشان چیست؟</a>}</legend>
        {types.map((t) => {
          const amount = offers[t];
          const on = t === sel.type;
          return (
            <label key={t} className={`bx-o bx-o2 ${on ? "on" : ""} ${amount ? "" : "dis"}`}>
              <input type="radio" name="type" checked={on} disabled={!amount} onChange={() => choose({ type: t })} />
              <span className="bx-r" aria-hidden="true" />
              <span className="bx-l"><b>{deliveryOf(p, t).title}</b><small>{amount ? deliveryOf(p, t).detail : p.plans[sel.plan]?.[t] ? "فعلاً ناموجود؛ به‌زودی برمی‌گردد" : "برای این گزینه موجود نیست"}</small></span>
              {types.length > 1 && amount ? <span className="bx-p num">{money(priceOf({ id: p.id, plan: sel.plan, type: t }).price)}</span> : null}
            </label>
          );
        })}
      </fieldset> : (
        months.length === 1 && variants.length <= 1 ? <p className="bx-one"><span>{optionLabel(p, sel.plan)}</span><small>{p.description}</small></p> : null
      )}

      {bulk ? (
        <fieldset className="bx-g">
          <legend>تعداد</legend>
          <div className="bx-who" role="radiogroup" aria-label="خرید تکی یا عمده">
            <button type="button" role="radio" aria-checked={seats === 1} className={seats === 1 ? "on" : ""} onClick={() => setQty(1)}>
              <b>تکی</b><small>یک {nounOf(p)}</small>
            </button>
            <button type="button" role="radio" aria-checked={seats > 1} className={seats > 1 ? "on" : ""} onClick={() => setQty(Math.max(p.bulk![0][0], seats))}>
              <b>عمده</b><small>تا {fa(p.bulk![p.bulk!.length - 1][1])}٪ ارزان‌تر هر عدد</small>
            </button>
          </div>
          {seats > 1 && (
            <div className="bx-grp">
              <div className="bx-step">
                <span>تعداد {nounOf(p)}</span>
                <div>
                  <button type="button" aria-label="یکی کمتر" disabled={seats <= 2} onClick={() => setQty(seats - 1)}>−</button>
                  <input className="bx-qty num" inputMode="numeric" aria-label="تعداد" value={fa(seats)}
                    onChange={(e) => setQty(Number(e.target.value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/\D/g, "")))} />
                  <button type="button" aria-label="یکی بیشتر" disabled={seats >= Math.min(MAX_QTY, left)} onClick={() => setQty(seats + 1)}>+</button>
                </div>
              </div>
              <ol className="bx-tiers bx-tiers-q">{p.bulk!.map(([n, o]) => (
                <li key={n} className={seats >= n ? "on" : ""}><button type="button" onClick={() => setQty(n)}><b className="num">{fa(n)}+ عدد</b><small>{fa(o)}٪ تخفیف</small></button></li>
              ))}</ol>
              <p className="bx-note">هر عدد <b className="num">{money(share)}</b> تومان{off ? `، ${fa(off)}٪ کمتر از خرید تکی` : ""}. همه اکانت‌ها با هم و خودکار تحویل می‌شوند، هر کدام در یک خط.</p>
            </div>
          )}
          {stock && <p className="bx-stock">{later ? "تحویل معمولاً چند ساعت بعد از تأیید پرداخت، در حساب کاربری." : "موجود برای تحویل فوری"}</p>}
        </fieldset>
      ) : null}

      <ul className="bx-facts" aria-label="خلاصه خرید">
        <li><Icon id="box" /><span><small>چه می‌گیری</small><b>{rcv.title}</b><em>{rcv.detail}</em></span></li>
        <li><Icon id="clock" /><span><small>تحویل</small><b>{later ? "معمولاً چند ساعت" : whenOf(p, sel.type)}</b><em>بعد از تأیید پرداخت، در صفحه سفارش</em></span></li>
        <li className={`w-${war.level}`}><Icon id="shield" /><span><small>گارانتی</small><b>{war.label}</b><em>{war.note}</em></span></li>
      </ul>

      <div className="bx-sum">
        <div className="bx-row"><span>مبلغ قابل پرداخت</span><span>{was ? <s className="num">{money(was)}</s> : null}<b className="num">{money(price)}</b> <small>تومان</small></span></div>
      </div>

      {unavailable ? <button ref={cta} className="btn btn-paper btn-block bx-cta" disabled>فعلاً ناموجود</button> : <>
      <button ref={cta} className="btn btn-paper btn-block bx-cta" onClick={buy}>خرید با <span className="num">{money(price)}</span> تومان <Icon id="arrow" className="arrow" /></button>
      <p className="bx-assure"><Icon id="shield" /> کارت به کارت یا ارز دیجیتال • گارانتی جایگزین یا بازگشت وجه</p>
      <button className="add-link" onClick={add}>افزودن به سبد خرید</button></>}

      <p className="bx-help2">قبل از خرید سؤال داری؟ <button type="button" className="link" onClick={openChat}>از پشتیبانی بپرس</button></p>

      <div className={`buybar ${ctaVisible ? "" : "on"}`} role="region" aria-label="خرید سریع">
        <div><small>{optionLabel(p, sel.plan)}{seats > 1 && bulk ? ` • ${fa(seats)} عدد` : ""}</small><b className="num">{money(price)} <small>تومان</small></b></div>
        <button className="btn btn-paper" onClick={buy} disabled={unavailable}>{unavailable ? "ناموجود" : "خرید"}</button>
      </div>
    </div>
  );
}
