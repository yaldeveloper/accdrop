"use client";

import { useEffect, useMemo, useState } from "react";
import { DELIVERY, dealPrice, type DeliveryType } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import { api } from "./account";
import { useStore } from "./store";

type Opt = { key: string; label: string; prices: { type: DeliveryType; price: number; out: boolean; cost: number | null }[] };
type Deal = { id: number; productId: string; name: string; plan: string | null; planLabel: string | null; off: number; starts: number; ends: number; active: boolean };
type Data = { now: number; deals: Deal[]; products: { id: string; name: string; plans: Opt[] }[] };

const HOURS = [1, 3, 6, 12, 24, 48, 72, 168];
const ERR: Record<string, string> = {
  bad_product: "محصول یا گزینه را انتخاب کنید.",
  bad_percent: "درصد باید بین ۱ تا ۹۰ باشد و قیمت را واقعاً کم کند.",
  below_cost: "قیمت تخفیف یک یا چند گزینه زیر قیمت تأمین‌کننده می‌رود. درصد را کمتر کنید یا فقط گزینه‌ای را انتخاب کنید که جا دارد.",
  bad_time: "زمان شروع نباید گذشته باشد و تخفیف حداکثر ۱۴ روز طول می‌کشد.",
};
const when = (t: number) => new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(t);
const digits = (s: string) => Number(s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[^\d]/g, "")) || 0;

/** Admin: time-limited discounts on one product (or one of its options), shown with a countdown on the home page. */
export function AdminDeals() {
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [f, setF] = useState({ productId: "", plan: "", percent: "15", hours: "24", start: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Data>("/api/admin/deals").then((r) => { if (!r.error) setD(r); }); }, []);

  const product = d?.products.find((p) => p.id === f.productId);
  const off = digits(f.percent);
  const preview = useMemo(() => (product?.plans ?? []).filter((o) => !f.plan || o.key === f.plan), [product, f.plan]);
  // «Half the profit»: the largest percent that leaves every chosen option with at least half of its profit over the supplier cost.
  // One percent per deal, so the option with the thinnest margin decides. Options without a recorded cost don't count.
  const halfOff = useMemo(() => {
    const known = preview.flatMap((o) => o.prices).filter((x) => x.cost !== null && !x.out && x.price > x.cost!);
    if (!known.length) return 0;
    let pct = Math.floor(Math.min(...known.map((x) => ((x.price - x.cost!) / x.price) * 50)));
    while (pct > 0 && known.some((x) => x.price - dealPrice(x.price, pct) > (x.price - x.cost!) / 2)) pct--;
    return pct;
  }, [preview]);
  const noCost = preview.some((o) => o.prices.some((x) => x.cost === null));

  const send = async (b: object, ok: string) => {
    setBusy(true);
    const r = await api<Data>("/api/admin/deals", { body: b });
    setBusy(false);
    if (r.error) { notify(ERR[r.error] ?? "ذخیره نشد. دوباره امتحان کنید."); return false; }
    setD(r); notify(ok); return true;
  };
  const create = async () => {
    const starts = f.start ? new Date(f.start).getTime() : Date.now();
    await send({ productId: f.productId, plan: f.plan || null, percent: off, starts: f.start ? starts : null, ends: starts + digits(f.hours) * 3_600_000 }, "تخفیف ثبت شد");
  };

  const now = d?.now ?? 0;
  const state = (x: Deal) => (!x.active ? "متوقف شد" : x.ends <= now ? "تمام شد" : x.starts > now ? "زمان‌بندی‌شده" : "در حال اجرا");
  return (
    <>
      <header className="dash-h"><h1>تخفیف لحظه‌ای</h1>
        <p className="muted">برای یک محصول، تخفیف با زمان پایان بگذارید. در صفحه اصلی با شمارش معکوس نمایش داده می‌شود و تا لحظه پایان، همین قیمت در پرداخت حساب می‌شود. کد تخفیف روی این قیمت اعمال نمی‌شود.</p></header>

      <form className="dash-sec adm-form" onSubmit={(e) => { e.preventDefault(); void create(); }}>
        <div className="fld"><label htmlFor="fd-p">محصول</label>
          <select id="fd-p" className="adm-in" value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value, plan: "" })}>
            <option value="">انتخاب کنید</option>
            {d?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></div>
        {product && product.plans.length > 1 && <div className="fld"><label htmlFor="fd-o">گزینه</label>
          <select id="fd-o" className="adm-in" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}>
            <option value="">همه گزینه‌ها</option>
            {product.plans.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select></div>}
        <div className="fld"><label htmlFor="fd-pc">درصد تخفیف</label><input id="fd-pc" className="ltr" inputMode="numeric" value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} />
          {product && (halfOff > 0
            ? <p className="muted"><button type="button" className="link" onClick={() => setF({ ...f, percent: String(halfOff) })}>نصف سود: ٪{fa(halfOff)}</button>{noCost ? " (گزینه‌های بدون هزینه ثبت‌شده حساب نشدند)" : ""}</p>
            : <p className="muted">هزینه تأمین‌کننده این {f.plan ? "گزینه" : "محصول"} ثبت نشده؛ نصف سود را نمی‌شود حساب کرد.</p>)}</div>
        <div className="fld"><label htmlFor="fd-h">مدت</label>
          <select id="fd-h" className="adm-in" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })}>
            {HOURS.map((h) => <option key={h} value={h}>{h < 24 ? `${fa(h)} ساعت` : `${fa(h / 24)} روز`}</option>)}
          </select></div>
        <div className="fld"><label htmlFor="fd-s">شروع (خالی یعنی همین حالا)</label><input id="fd-s" type="datetime-local" className="ltr" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></div>
        {preview.length > 0 && off >= 1 && off <= 90 && (
          <div className="rs-table" role="table" aria-label="پیش‌نمایش قیمت">
            <div className="rs-tr rs-th" role="row"><span>گزینه</span><span>قیمت فعلی</span><span>قیمت تخفیف</span><span>سود بعد از تخفیف</span></div>
            {preview.flatMap((o) => o.prices.map((x) => (
              <div className={`rs-tr ${x.out ? "adm-off" : ""}`} role="row" key={`${o.key}|${x.type}`}>
                <span>{o.label} · {DELIVERY[x.type].title}{x.out ? " (ناموجود)" : ""}</span>
                <span className="num">{money(x.price)}</span><span className="num">{money(dealPrice(x.price, off))}</span>
                <span className="num" style={x.cost !== null && dealPrice(x.price, off) < x.cost ? { color: "var(--bad)", fontWeight: 700 } : undefined}>
                  {x.cost === null ? "هزینه نامشخص" : dealPrice(x.price, off) < x.cost ? `زیر هزینه (${money(dealPrice(x.price, off) - x.cost)})` : money(dealPrice(x.price, off) - x.cost)}
                  {x.cost !== null && <small className="muted"> · حداکثر ٪{fa(Math.max(0, Math.floor(((x.price - x.cost) / x.price) * 100)))}</small>}</span>
              </div>
            )))}
          </div>
        )}
        <button className="btn btn-paper" disabled={busy || !f.productId}>ثبت تخفیف</button>
        <p className="muted">هر محصول فقط یک تخفیف فعال دارد؛ تخفیف تازه، قبلی را جایگزین می‌کند. تخفیفی که قیمت را زیر هزینه تأمین‌کننده ببرد ثبت نمی‌شود. گزینه‌هایی که دستی تحویل می‌دهید هزینه ثبت‌شده ندارند؛ آن‌ها را خودتان چک کنید.</p>
      </form>

      <div className="rs-table" role="table">
        <div className="rs-tr rs-th" role="row"><span>محصول</span><span>تخفیف</span><span>زمان</span><span /></div>
        {d?.deals.map((x) => {
          const live = x.active && x.ends > now;
          return (
            <div className={`rs-tr ${live ? "" : "adm-off"}`} role="row" key={x.id}>
              <span>{x.name}{x.planLabel ? ` · ${x.planLabel}` : ""}</span>
              <span className="num">{fa(x.off)}٪</span>
              <span>{state(x)}<br /><small className="muted">{when(x.starts)} تا {when(x.ends)}</small></span>
              <span>{live && <button className="link" disabled={busy} onClick={() => send({ id: x.id, stop: true }, "تخفیف متوقف شد")}>توقف</button>}</span>
            </div>
          );
        })}
        {d && !d.deals.length && <p className="muted">هنوز تخفیفی ثبت نشده است.</p>}
      </div>
    </>
  );
}
