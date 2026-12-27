"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { axisOf, bulkOff, deliveryOf, isOut, isSub, kindOf, linePrice, MAX_QTY, optionLabel, planKeys, productById, sellable, type Product, type Selection } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { fa, money } from "@/lib/format";
import { termOf, untimed } from "@/lib/terms";
import { cheapest, versionsOf, type Offer, type Version } from "@/lib/versions";
import { itemOf, track } from "@/lib/analytics";
import { Icon } from "./brand";
import { openChat } from "./chat";
import { Price } from "./ui";
import { DealNote } from "./flash-deals";
import { lineKey, useStore } from "./store";

/** The choice carried to a sibling version's page, so opening it doesn't reset what was picked. */
let carry: Selection | null = null;
const take = (p: Product) => { const c = carry?.id === p.id ? carry : null; carry = null; return c; };

const plansFor = (p: Product, type: Selection["type"]) => planKeys(p).filter((m) => p.plans[m]?.[type]);
const openPlan = (p: Product, type: Selection["type"], want: string) => (p.plans[want]?.[type] && !isOut(p, want, type) ? want : cheapest(p, type).plan);

/** Guides the customer to one exact option: version → how they receive it → duration. Steps with a single answer are left
 *  out. Every choice is a real option of the catalog, under the ids that orders and suppliers use. */
export function Configurator({ product }: { product: Product }) {
  const router = useRouter();
  const { addLine, notify, openCart } = useStore();
  const [sel, setSel] = useState<Selection>(() => take(product) ?? cheapest(product));
  const [going, setGoing] = useState(false);
  const p = productById(sel.id);
  const versions = versionsOf(product);
  const version = versions.find((v) => v.offers.some((o) => o.p.id === sel.id && o.type === sel.type)) ?? versions[0];
  const plans = plansFor(p, sel.type);
  const out = !sellable(p, sel);
  const price = linePrice(sel);
  const seats = sel.seats ?? 1;
  const receive = receiveOf(p, sel.type), warranty = warrantyOf(p, sel.plan);
  const ask = sel.type === "own" ? (p.ask ? p.ask.short : `ایمیل حساب ${p.maker}`) : sel.type === "username" ? "نام کاربری تلگرام" : null;
  const elsewhere = out ? versions.flatMap((v) => v.offers).filter((o) => !o.out).sort((a, b) => a.price - b.price)[0] : undefined;

  // Renewal and comparison links carry the option: ?plan=12&type=own&seats=2
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const type = q.get("type") as Selection["type"] | null, plan = q.get("plan");
    const n = Math.trunc(Number(q.get("seats")));
    if (type && product.plans[plan ?? ""]?.[type]) setSel({ id: product.id, plan: plan!, type, ...(product.bulk?.length && n > 1 && n <= MAX_QTY ? { seats: n } : {}) });
    else if (type && plansFor(product, type).length) setSel({ id: product.id, type, plan: cheapest(product, type).plan });
    if (q.get("renew") === "1") track("renewal_started", { items: [itemOf({ id: product.id })] });
  }, [product]);
  useEffect(() => { const first = cheapest(product); track("view_item", { currency: "IRT", items: [itemOf({ ...first, price: linePrice(first) })] }); }, [product]);

  const change = (next: Selection) => {
    setSel(next);
    track("select_plan", { currency: "IRT", value: linePrice(next), items: [itemOf({ ...next, price: linePrice(next) })] });
    if (next.id !== product.id) { carry = next; router.replace(productHref(productById(next.id)), { scroll: false }); }
  };
  const pickOffer = (o: Offer) => change({ id: o.p.id, type: o.type, plan: openPlan(o.p, o.type, sel.plan) });
  const pickVersion = (v: Version) => pickOffer(v.offers[0]); // in stock and cheapest first

  const buy = () => { setGoing(true); addLine(sel); router.push(`/checkout?only=${encodeURIComponent(lineKey(sel))}`); };
  const add = () => { if (addLine(sel)) openCart(); else notify("این پلن از قبل در سبد خرید شما هست."); };

  // The bar under the thumb is for when the real button is off screen; both at once would be one button too many.
  const cta = useRef<HTMLDivElement>(null);
  const [ctaSeen, setCtaSeen] = useState(false);
  useEffect(() => {
    if (!cta.current) return;
    const io = new IntersectionObserver(([e]) => setCtaSeen(e.isIntersecting), { rootMargin: "0px 0px -8px" });
    io.observe(cta.current);
    return () => io.disconnect();
  }, []);

  const showVersions = versions.length > 1, showOffers = version.offers.length > 1, showPlans = plans.length > 1;
  let step = 0;
  const legend = (t: string) => <legend>{showVersions || showOffers ? <span className="cf-n">{fa(++step)}</span> : null}{t}</legend>;

  return (
    <div className="cf" id="buy">
      <form className="cf-steps" onSubmit={(e) => { e.preventDefault(); if (!out) buy(); }}>
        {showVersions && (
          <fieldset>{legend("انتخاب نسخه")}
            <div className="cf-v">{versions.map((v) => (
              <label key={v.name} className={`optn ${v === version ? "on" : ""} ${v.out ? "off" : ""}`}>
                <input type="radio" name="version" checked={v === version} onChange={() => pickVersion(v)} />
                <span className="tx"><b className="en">{v.name}</b><small>{v.out ? "ناموجود" : <>از <span className="num">{money(v.price)}</span></>}</small></span>
              </label>
            ))}</div>
          </fieldset>
        )}

        {showOffers && (
          <fieldset>{legend("نحوه دریافت")}
            <div className="cf-o">{version.offers.map((o) => {
              const on = o.p.id === sel.id && o.type === sel.type, w = warrantyOf(o.p);
              return (
                <label key={`${o.p.id}|${o.type}`} className={`optn ${on ? "on" : ""} ${o.out ? "off" : ""}`}>
                  <input type="radio" name="offer" checked={on} disabled={o.out} onChange={() => pickOffer(o)} />
                  <span className="dot" aria-hidden="true" />
                  <span className="tx"><b>{o.title}</b><small>{o.out ? "فعلاً ناموجود" : o.detail}</small>{!o.out && <small className={`cf-w w-${w.level}`}>{w.label}</small>}</span>
                  {!o.out && <span className="pr num">{money(o.price)}</span>}
                </label>
              );
            })}</div>
          </fieldset>
        )}

        {showPlans && (
          <fieldset>{legend(axisOf(p))}
            {plans.length > 9 ? (
              <select className="inp" aria-label={axisOf(p)} value={sel.plan} onChange={(e) => change({ ...sel, plan: e.target.value })}>
                {plans.map((m) => <option key={m} value={m} disabled={isOut(p, m, sel.type)}>{optionLabel(p, m)}، {isOut(p, m, sel.type) ? "ناموجود" : `${money(p.plans[m]![sel.type]!)} تومان`}</option>)}
              </select>
            ) : (
              <div className="cf-d">{plans.map((m) => {
                const gone = isOut(p, m, sel.type), x = p.plans[m]![sel.type]!, months = isSub(p) && !p.labels?.[m] ? Number(m) : 1;
                return (
                  <label key={m} className={`optn ${m === sel.plan ? "on" : ""} ${gone ? "off" : ""}`}>
                    <input type="radio" name="plan" checked={m === sel.plan} disabled={gone} onChange={() => change({ ...sel, plan: m })} />
                    <span className="tx"><b>{optionLabel(p, m)}</b><small className="num">{gone ? "ناموجود" : money(x)}</small>
                      {!gone && months > 1 && <small>ماهانه <span className="num">{money(Math.round(x / months / 1000) * 1000)}</span></small>}</span>
                  </label>
                );
              })}</div>
            )}
          </fieldset>
        )}

        {p.bulk?.length ? (
          <fieldset>{legend("تعداد")}
            <div className="cf-q">
              <button type="button" className="icon-btn" aria-label="یک عدد کمتر" disabled={seats <= 1} onClick={() => setSel({ ...sel, seats: seats - 1 })}>−</button>
              <output className="num" aria-live="polite">{fa(seats)}</output>
              <button type="button" className="icon-btn" aria-label="یک عدد بیشتر" disabled={seats >= MAX_QTY} onClick={() => setSel({ ...sel, seats: seats + 1 })}><Icon id="plus" /></button>
              <small className="muted">{bulkOff(p, seats) ? `${fa(bulkOff(p, seats))}٪ تخفیف خرید تعدادی` : `از ${fa(p.bulk[0][0])} عدد به بالا ${fa(p.bulk[0][1])}٪ تخفیف`}</small>
            </div>
          </fieldset>
        ) : null}
        <button type="submit" hidden />
      </form>

      <div className="cf-sum">
        <dl className="cf-f" aria-live="polite">
          {!showPlans && isSub(p) && !untimed(p, sel.plan) && <div><dt><Icon id="receipt" />مدت</dt><dd>{termOf(p, sel.plan)}</dd></div>}
          <div><dt><Icon id="box" />دریافت</dt><dd>{showOffers ? receive.title : <>{version.offers[0]?.title ?? receive.title}<small>{version.offers[0]?.detail ?? receive.detail}</small></>}</dd></div>
          <div><dt><Icon id="clock" />زمان تحویل</dt><dd>{whenOf(p, sel.type)}<small>پس از تأیید پرداخت</small></dd></div>
          <div><dt><Icon id="shield" />گارانتی</dt><dd className={`w-${warranty.level}`}>{warranty.label}{warranty.level !== "period" && <small>{warranty.note}</small>}</dd></div>
          {ask && <div><dt><Icon id="user" />اطلاعات لازم</dt><dd>{ask}{p.ask?.password ? <small>فعال‌سازی فقط با ورود به حساب ممکن است؛ پس از آن رمز را تغییر دهید.</small> : <small>رمز حساب لازم نیست.</small>}</dd></div>}
        </dl>

        {out ? (
          <div className="cf-out" ref={cta}>
            <p className="note warn"><Icon id="info" /><span>این پلن در حال حاضر ناموجود است.{elsewhere ? " می‌توانید پلن موجود دیگری را انتخاب کنید." : " سرویس‌های مشابهی که همین حالا موجودند پایین همین صفحه‌اند."}</span></p>
            {elsewhere ? <button type="button" className="btn btn-dark btn-block" onClick={() => pickOffer(elsewhere)}>انتخاب {versions.length > 1 ? <bdi className="en">{versions.find((v) => v.offers.includes(elsewhere))?.name}</bdi> : elsewhere.title}، {money(elsewhere.price)} تومان</button>
              : <a className="btn btn-dark btn-block" href="#s-rel">دیدن سرویس‌های موجود</a>}
          </div>
        ) : (
          <div className="cf-buy" ref={cta}>
            {seats === 1 && <DealNote p={p} plan={sel.plan} type={sel.type} />}
            <div className="cf-p"><span>قیمت نهایی</span><Price value={price} /></div>
            <button type="button" className="btn btn-main btn-block" onClick={buy} data-busy={going} disabled={going}>خرید و ادامه پرداخت</button>
            <button type="button" className="btn btn-line btn-block" onClick={add}>افزودن به سبد خرید</button>
          </div>
        )}
        <p className="cf-help">مطمئن نیستید کدام {kindOf(p) === "gift" ? "کارت" : "پلن"} به کارتان می‌آید؟ <button type="button" className="link" onClick={openChat}>از پشتیبانی بپرسید</button></p>
      </div>

      {!out && (
        <div className={`buybar2 ${ctaSeen ? "off" : ""}`} inert={ctaSeen} role="region" aria-label="خرید">
          <div><small>{showVersions ? <><bdi className="en">{version.name}</bdi>، </> : null}{termOf(p, sel.plan) || deliveryOf(p, sel.type).title}</small><Price value={price} /></div>
          <button type="button" className="btn btn-main" onClick={buy} data-busy={going} disabled={going}>خرید و ادامه</button>
        </div>
      )}
    </div>
  );
}
