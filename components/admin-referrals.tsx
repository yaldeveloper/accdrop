"use client";

import { useEffect, useState } from "react";
import { normalizeMobile, validMobile } from "@/lib/account";
import { fa, faDate, money } from "@/lib/format";
import { REFERRAL_DEFAULT, referralOn, rewardText, type ReferralConfig } from "@/lib/referral";
import { api } from "./account";
import { useStore } from "./store";

type Row = { mobile: string; name: string; inviter: string; at: number; paid: number; reward: number | null; order: string | null };
type Data = { config: ReferralConfig; stats: { invited: number; rewarded: number; given: number; spent: number }; rows: Row[] };
type Form = Record<keyof ReferralConfig, string> & { mode: "amount" | "percent" };

const toForm = (c: ReferralConfig): Form => ({
  mode: c.percent > 0 ? "percent" : "amount", amount: c.amount ? String(c.amount) : "", percent: c.percent ? String(c.percent) : "",
  cap: c.cap ? String(c.cap) : "", minOrder: c.minOrder ? String(c.minOrder) : "", holdDays: String(c.holdDays),
});
const digits = (s: string) => Number(s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[^\d-]/g, "")) || 0;

/** Admin: the reward for inviting a friend, the program's numbers, invited accounts and manual credit. */
export function AdminReferrals() {
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [f, setF] = useState<Form>(toForm(REFERRAL_DEFAULT));
  const [busy, setBusy] = useState(false);
  const [adj, setAdj] = useState({ mobile: "", amount: "", note: "" });
  const take = (r: Data) => { setD(r); setF(toForm(r.config)); };
  useEffect(() => { api<Data>("/api/admin/referrals").then((r) => { if (!r.error) take(r); }); }, []);

  const preview: ReferralConfig = {
    amount: f.mode === "amount" ? digits(f.amount) : 0, percent: f.mode === "percent" ? digits(f.percent) : 0,
    cap: f.mode === "percent" ? digits(f.cap) : 0, minOrder: digits(f.minOrder), holdDays: digits(f.holdDays),
  };
  const save = async (c: ReferralConfig, msg: string) => {
    setBusy(true);
    const r = await api<Data>("/api/admin/referrals", { body: c });
    setBusy(false);
    if (r.error) { notify("ذخیره نشد"); return; }
    take(r); notify(msg);
  };
  const adjust = async () => {
    const amount = digits(adj.amount);
    if (!validMobile(adj.mobile) || !amount) { notify("موبایل و مبلغ را درست وارد کن"); return; }
    if (!confirm(`${amount > 0 ? "افزودن" : "کم کردن"} ${money(Math.abs(amount))} تومان اعتبار ${amount > 0 ? "به" : "از"} حساب ${adj.mobile}؟`)) return;
    const r = await api<{ balance: number }>("/api/admin/referrals", { method: "PATCH", body: { mobile: normalizeMobile(adj.mobile), amount, note: adj.note } });
    if (r.error) { notify(r.error === "not_found" ? "این موبایل حساب ندارد" : "انجام نشد"); return; }
    notify(`انجام شد. موجودی فعلی: ${money(r.balance)} تومان`);
    setAdj({ mobile: "", amount: "", note: "" });
  };
  const on = d ? referralOn(d.config) : false;

  return (
    <>
      <header className="dash-h"><h1>دعوت از دوستان</h1><p className="muted">{!d ? "…" : on ? `فعال: ${rewardText(d.config)} برای هر دوستی که اولین خریدش تحویل شود.` : "خاموش. مبلغ یا درصد پاداش را بگذار تا در پنل مشتری‌ها نمایش داده شود."}</p></header>

      {d && (
        <div className="adm-stats">
          <div><small>حساب از لینک دعوت</small><b className="num">{fa(d.stats.invited)}</b><span className="muted">دوست دعوت‌شده</span></div>
          <div><small>پاداش داده‌شده</small><b className="num">{fa(d.stats.rewarded)}</b><span className="muted">دوستی که خریدش تحویل شد</span></div>
          <div><small>اعتبار داده‌شده</small><b className="num">{money(d.stats.given)}</b><span className="muted">تومان پاداش دعوت</span></div>
          <div><small>اعتبار خرج‌شده</small><b className="num">{money(d.stats.spent)}</b><span className="muted">تومان در سفارش‌ها</span></div>
        </div>
      )}

      <form className="dash-sec adm-form" onSubmit={(e) => { e.preventDefault(); save(preview, "ذخیره شد"); }}>
        <h2>پاداش دعوت‌کننده</h2>
        <div className="chips" role="group" aria-label="نوع پاداش">
          <button type="button" className={f.mode === "amount" ? "on" : ""} aria-pressed={f.mode === "amount"} onClick={() => setF({ ...f, mode: "amount" })}>مبلغ ثابت</button>
          <button type="button" className={f.mode === "percent" ? "on" : ""} aria-pressed={f.mode === "percent"} onClick={() => setF({ ...f, mode: "percent" })}>درصد خرید دوست</button>
        </div>
        <div className="adm-form adm-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          {f.mode === "amount" ? (
            <div className="fld"><label htmlFor="rf-a">مبلغ پاداش (تومان)</label><input id="rf-a" className="ltr" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="50000" /></div>
          ) : <>
            <div className="fld"><label htmlFor="rf-p">درصد از اولین خرید دوست</label><input id="rf-p" className="ltr" inputMode="numeric" value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} placeholder="10" /></div>
            <div className="fld"><label htmlFor="rf-c">سقف پاداش (تومان، اختیاری)</label><input id="rf-c" className="ltr" inputMode="numeric" value={f.cap} onChange={(e) => setF({ ...f, cap: e.target.value })} placeholder="بدون سقف" /></div>
          </>}
          <div className="fld"><label htmlFor="rf-m">حداقل مبلغ خرید دوست (تومان)</label><input id="rf-m" className="ltr" inputMode="numeric" value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: e.target.value })} placeholder="0" /></div>
          <div className="fld"><label htmlFor="rf-h">روز صبر بعد از تحویل</label><input id="rf-h" className="ltr" inputMode="numeric" value={f.holdDays} onChange={(e) => setF({ ...f, holdDays: e.target.value })} placeholder="0" /></div>
        </div>
        <small className="muted">پاداش به صورت اعتبار خرید به حساب دعوت‌کننده اضافه می‌شود: یک بار برای هر دوست، وقتی اولین سفارش دوستش (از حداقل مبلغ به بالا) تحویل شده و روزهای صبر گذشته باشد و سفارش برگشت نخورده باشد. فقط حساب‌های تازه‌ای که از لینک ساخته شوند حساب می‌شوند. با صفر کردن مبلغ و درصد، برنامه خاموش می‌شود و بخش دعوت از پنل مشتری‌ها پنهان می‌شود؛ اعتبار قبلی سر جایش می‌ماند.</small>
        <div className="adm-actions">
          <button className="btn btn-paper" disabled={busy}>ذخیره</button>
          {on && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { if (confirm("برنامه دعوت خاموش شود؟")) save({ ...preview, amount: 0, percent: 0 }, "خاموش شد"); }}>خاموش کن</button>}
        </div>
      </form>

      <form className="dash-sec adm-form" onSubmit={(e) => { e.preventDefault(); adjust(); }}>
        <h2>اعتبار دستی</h2>
        <div className="adm-form adm-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <div className="fld"><label htmlFor="rf-am">موبایل مشتری</label><input id="rf-am" className="ltr" inputMode="numeric" value={adj.mobile} onChange={(e) => setAdj({ ...adj, mobile: e.target.value })} placeholder="0912…" /></div>
          <div className="fld"><label htmlFor="rf-aa">مبلغ (تومان، منفی برای کم کردن)</label><input id="rf-aa" className="ltr" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} placeholder="50000" /></div>
          <div className="fld"><label htmlFor="rf-an">توضیح (به مشتری نمایش داده می‌شود)</label><input id="rf-an" value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="جبران تأخیر" /></div>
        </div>
        <div className="adm-actions"><button className="btn btn-paper">ثبت</button></div>
      </form>

      <div className="rs-table" role="table">
        <div className="rs-tr rs-th adm-rf" role="row"><span>دوست</span><span>دعوت‌کننده</span><span>خرید</span><span>پاداش</span></div>
        {d?.rows.map((r) => (
          <div className="rs-tr adm-rf" role="row" key={r.mobile}>
            <span className="rs-p"><b>{r.name || "بی‌نام"}</b><small className="muted"><span className="num">{fa(r.mobile)}</span> • {faDate(r.at, false)}</small></span>
            <span className="num">{fa(r.inviter)}</span>
            <span className="num">{fa(r.paid)}</span>
            <span>{r.reward !== null ? <><b className="num">{money(r.reward)}</b>{r.order && <small className="muted en"> ({r.order})</small>}</> : <span className="muted">هنوز نه</span>}</span>
          </div>
        ))}
        {d && !d.rows.length && <p className="muted">هنوز کسی با لینک دعوت حساب نساخته است.</p>}
      </div>
    </>
  );
}
