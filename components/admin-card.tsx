"use client";

import { useEffect, useState } from "react";
import { fa, faDate } from "@/lib/format";
import { api } from "./account";
import { useStore } from "./store";

type Card = { number: string; holder: string; bank: string };
type Data = { card: Card | null; source: "panel" | "env" | "default"; at?: string };

const toEn = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");
const luhn = (d: string) => { let s = 0; for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return s % 10 === 0; };
const SOURCE = { panel: "ثبت‌شده در همین صفحه", env: "از تنظیمات سرور", default: "کارت پیش‌فرض سایت" };

/** Admin: the bank card customers pay to by card to card. Saving replaces it for every payment page from now on. */
export function AdminCard() {
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [f, setF] = useState<Card>({ number: "", holder: "", bank: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Data>("/api/admin/card").then((r) => { if (!r.error) setD(r); }); }, []);

  const num = toEn(f.number).replace(/\D/g, "").slice(0, 16);
  const numErr = num.length === 16 && !luhn(num) ? "این شماره کارت معتبر نیست. رقم‌ها را دوباره چک کن." : "";
  const ready = num.length === 16 && !numErr && f.holder.trim().length >= 2;

  const save = async () => {
    if (!ready || busy) return;
    if (!confirm(`از الان مشتری‌ها به کارت ${groups(num)} به نام «${f.holder.trim()}» واریز می‌کنند. ذخیره شود؟`)) return;
    setBusy(true);
    const r = await api<Data>("/api/admin/card", { body: { number: num, holder: f.holder, bank: f.bank } });
    setBusy(false);
    if (r.error) { notify(r.error === "bad_number" ? "شماره کارت معتبر نیست" : r.error === "bad_holder" ? "نام صاحب کارت را بنویس" : "ذخیره نشد"); return; }
    setD(r); setF({ number: "", holder: "", bank: "" }); notify("کارت جدید ذخیره شد");
  };

  return (
    <>
      <header className="dash-h"><h1>کارت بانکی</h1><p className="muted">کارتی که مشتری در صفحه پرداخت و ربات تلگرام به آن واریز می‌کند.</p></header>

      <section className="dash-sec">
        <h2>کارت فعلی</h2>
        {!d ? <p className="muted">…</p> : d.card ? (
          <div className="adm-split">
            <b className="en" dir="ltr">{groups(d.card.number)}</b>
            <span>به نام {d.card.holder || "—"}{d.card.bank ? ` · ${d.card.bank}` : ""}</span>
            <small className="muted">{SOURCE[d.source]}{d.at ? ` · ${faDate(new Date(d.at).getTime())}` : ""}</small>
          </div>
        ) : <p className="adm-split warn">پرداخت کارت به کارت خاموش است: شماره کارت تنظیمات سرور معتبر نیست. یک کارت در پایین ثبت کن.</p>}
      </section>

      <form className="dash-sec adm-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2>کارت جدید</h2>
        <div className="fld"><label htmlFor="cd-n">شماره کارت ({fa(num.length)} از ۱۶ رقم)</label>
          <input id="cd-n" className="ltr" inputMode="numeric" autoComplete="off" value={f.number} aria-invalid={!!numErr} onChange={(e) => setF({ ...f, number: e.target.value })} placeholder="6219 8610 0000 0000" />
          {numErr && <small className="bad">{numErr}</small>}</div>
        <div className="fld"><label htmlFor="cd-h">نام صاحب کارت (همان نامی که همراه‌بانک نشان می‌دهد)</label>
          <input id="cd-h" value={f.holder} maxLength={60} onChange={(e) => setF({ ...f, holder: e.target.value })} /></div>
        <div className="fld"><label htmlFor="cd-b">بانک (اختیاری)</label>
          <input id="cd-b" value={f.bank} maxLength={40} onChange={(e) => setF({ ...f, bank: e.target.value })} placeholder="مثلاً بانک ملت" /></div>
        <p className="muted">با ذخیره، همه صفحه‌های پرداخت و ربات از همان لحظه کارت جدید را نشان می‌دهند. رسیدهایی که قبلاً ثبت شده‌اند به کارت قبلی واریز شده‌اند؛ آن‌ها را با حساب قبلی چک کن.</p>
        <div className="adm-actions"><button className="btn btn-paper" disabled={!ready || busy}>{busy ? "در حال ذخیره" : "ذخیره کارت"}</button></div>
      </form>
    </>
  );
}
