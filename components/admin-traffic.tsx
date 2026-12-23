"use client";

import { useEffect, useState } from "react";
import { productById } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import type { SiteStats } from "@/lib/server/stats";
import { api } from "./account";
import { BrandLogo } from "./brand";

const RANGES: [number, string][] = [[1, "امروز"], [7, "۷ روز"], [30, "۳۰ روز"], [90, "۹۰ روز"]];

const SOURCE: Record<string, string> = {
  direct: "مستقیم یا نامشخص", instagram: "اینستاگرام", google: "گوگل", telegram: "تلگرام", torob: "ترب", emalls: "ایمالز",
  search: "موتور جستجوی دیگر", x: "ایکس (توییتر)", whatsapp: "واتس‌اپ", youtube: "یوتیوب",
};

const PAGE: [RegExp, string][] = [
  [/^\/$/, "صفحه اصلی"], [/^\/checkout/, "تسویه حساب"], [/^\/orders\//, "صفحه سفارش"], [/^\/login/, "ورود"], [/^\/account/, "حساب کاربری"],
  [/^\/services/, "همه سرویس‌ها"], [/^\/blog/, "بلاگ"], [/^\/faq/, "سؤالات متداول"], [/^\/guarantee/, "گارانتی"], [/^\/contact/, "تماس"],
];

const pct = (a: number, b: number) => (b ? `${fa(Math.round((a / b) * 100))}٪` : "—");
const name = (id: string) => productById(id).name;
const pageName = (p: string) => PAGE.find(([re]) => re.test(p))?.[1] ?? p;
const dayLabel = (d: string) => new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "short" }).format(new Date(`${d}T12:00:00+03:30`));

export function AdminTraffic() {
  const [days, setDays] = useState(7);
  const [s, setS] = useState<SiteStats | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    setErr(false);
    api<SiteStats>(`/api/admin/traffic?days=${days}`).then((r) => { if (!live) return; if ("error" in r && r.error) setErr(true); else setS(r); });
    return () => { live = false; };
  }, [days]);

  const f = s?.funnel;
  const steps: [string, number][] = f && s ? [
    ["بازدید از سایت", f.visits], ["دیدن صفحه یک محصول", f.item], ["افزودن به سبد", f.cart], ["ورود به تسویه حساب", f.checkout],
    ["ثبت سفارش", f.order], ["ثبت رسید پرداخت", f.submitted],
  ] : [];
  const sold = new Map((s?.sold ?? []).map((x) => [x.id, x]));
  const peak = Math.max(1, ...(s?.daily ?? []).map((d) => d.visits));

  return (
    <>
      <header className="dash-h"><h1>آمار بازدید</h1><p className="muted">بازدیدها، محصولاتی که دیده می‌شوند، جایی که مشتری از خرید منصرف می‌شود و فروش واقعی.</p></header>
      <div className="adm-bar"><div className="chips">{RANGES.map(([d, t]) => <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)}>{t}</button>)}</div></div>
      {err && <p className="warn">آمار بارگذاری نشد. صفحه را دوباره باز کن.</p>}
      <div className="adm-stats">
        <div><small>بازدید</small><b className="num">{s ? fa(s.visits) : "…"}</b><span className="muted">{s ? `${fa(s.pageViews)} صفحه دیده‌شده` : ""}</span></div>
        <div><small>بازدیدکننده</small><b className="num">{s ? fa(s.visitors) : "…"}</b><span className="muted">{s ? `${pct(s.mobile, s.visits)} با موبایل` : ""}</span></div>
        <div><small>سفارش پرداخت‌شده</small><b className="num">{s ? fa(s.orders.paid) : "…"}</b><span className="muted">{s ? money(s.orders.revenue) : ""}</span></div>
        <div><small>نرخ تبدیل</small><b className="num">{s ? pct(s.orders.paid, s.visits) : "…"}</b><span className="muted">خرید به ازای هر بازدید</span></div>
      </div>

      {s && s.days > 1 && (
        <div className="dash-sec">
          <h2>بازدید روزانه</h2>
          {s.daily.length ? (
            <div className="tr-chart" role="img" aria-label={`بازدید روزانه، بیشترین ${fa(peak)}`}>
              <span className="tr-max num">{fa(peak)}</span>
              <div className="tr-bars">{s.daily.map((d) => (
                <div key={d.day} className="tr-bar" tabIndex={0}>
                  <i style={{ height: `${Math.max(2, (d.visits / peak) * 100)}%` }} />
                  <span className="tr-tip num">{dayLabel(d.day)}: {fa(d.visits)} بازدید، {fa(d.visitors)} نفر</span>
                </div>
              ))}</div>
              <div className="tr-x muted num"><span>{dayLabel(s.daily[0].day)}</span><span>{dayLabel(s.daily[s.daily.length - 1].day)}</span></div>
            </div>
          ) : <p className="muted">هنوز بازدیدی ثبت نشده.</p>}
        </div>
      )}

      {s && (
        <div className="dash-sec">
          <h2>مسیر خرید</h2>
          <p className="muted tr-note">هر ردیف: چند بازدید به این مرحله رسید. عدد منفی یعنی چند درصد از مرحله قبل همین‌جا رفتند؛ اگر نیمی یا بیشتر باشد، نارنجی است.</p>
          <ol className="tr-funnel">{steps.map(([t, n], i) => {
            const prev = i ? steps[i - 1][1] : 0;
            const lost = i && prev ? Math.max(0, Math.round(((prev - n) / prev) * 100)) : 0;
            return (
              <li key={t}>
                <span className="tr-ft">{t}</span>
                <span className="tr-fbar"><i style={{ width: `${f!.visits ? Math.max(n ? 1 : 0, (n / f!.visits) * 100) : 0}%` }} /></span>
                <b className="num">{fa(n)}</b>
                <span className="num muted">{i ? pct(n, f!.visits) : ""}</span>
                <span className={`num ${lost >= 50 ? "warn" : "muted"}`}>{i && prev && lost ? `−${fa(lost)}٪` : ""}</span>
              </li>
            );
          })}
            <li className="tr-paid">
              <span className="tr-ft">پرداخت تأییدشده</span>
              <span className="tr-fbar"><i style={{ width: `${f!.visits ? Math.min(100, (s.orders.paid / f!.visits) * 100) : 0}%` }} /></span>
              <b className="num">{fa(s.orders.paid)}</b><span className="num muted">{pct(s.orders.paid, f!.visits)}</span>
              <span className="muted">سفارش</span>
            </li>
          </ol>
          <p className="muted tr-note">«پرداخت تأییدشده» از خود سفارش‌ها شمرده می‌شود، نه از مرورگر، پس هر سفارش فقط یک بار حساب می‌شود. در این بازه {fa(s.orders.created)} سفارش ثبت شد.</p>
        </div>
      )}

      {s && (
        <div className="dash-sec">
          <h2>محصولات</h2>
          {s.products.length || s.sold.length ? (
            <div className="tr-table" role="table">
              <div role="row" className="tr-h"><span role="columnheader">محصول</span><span role="columnheader">بازدید</span><span role="columnheader">افزودن به سبد</span><span role="columnheader">فروش</span></div>
              {[...s.products.map((p) => p.id), ...s.sold.map((x) => x.id).filter((id) => !s.products.some((p) => p.id === id))].map((id) => {
                const p = s.products.find((x) => x.id === id);
                const x = sold.get(id);
                return (
                  <div role="row" key={id}>
                    <span role="cell" className="tr-p"><BrandLogo id={id} size={18} /><span className="en">{name(id)}</span></span>
                    <span role="cell" className="num">{fa(p?.views ?? 0)}</span>
                    <span role="cell" className="num">{fa(p?.carts ?? 0)} <small className="muted">{p?.views ? pct(p.carts, p.views) : ""}</small></span>
                    <span role="cell" className="num">{fa(x?.n ?? 0)} <small className="muted">{x ? money(x.revenue) : ""}</small></span>
                  </div>
                );
              })}
            </div>
          ) : <p className="muted">هنوز محصولی دیده نشده.</p>}
        </div>
      )}

      {s && (
        <div className="tr-cols">
          <div className="dash-sec">
            <h2>از کجا آمدند</h2>
            {s.sources.length ? <ul className="tr-list">{s.sources.map((x) => <li key={x.source}><span>{SOURCE[x.source] ?? <span className="en">{x.source}</span>}</span><b className="num">{fa(x.visits)}</b><span className="num muted">{pct(x.visits, s.visits)}</span></li>)}</ul> : <p className="muted">—</p>}
          </div>
          <div className="dash-sec">
            <h2>صفحه‌های پربازدید</h2>
            {s.pages.length ? <ul className="tr-list">{s.pages.map((x) => <li key={x.path}><span title={x.path}>{pageName(x.path)}</span><b className="num">{fa(x.views)}</b></li>)}</ul> : <p className="muted">—</p>}
          </div>
          <div className="dash-sec">
            <h2>جستجوها</h2>
            {s.searches.length ? <ul className="tr-list">{s.searches.map((x) => <li key={x.term}><span>{x.term}{x.empty && <i className="ord-tag">بی‌نتیجه</i>}</span><b className="num">{fa(x.n)}</b></li>)}</ul> : <p className="muted">—</p>}
          </div>
        </div>
      )}
      {s && <p className="muted tr-note">بدون آی‌پی، شماره موبایل یا اطلاعات حساب ثبت می‌شود. جزئیات بازدید {fa(s.keepDays)} روز نگه داشته می‌شود. ربات‌ها شمرده نمی‌شوند.</p>}
    </>
  );
}
