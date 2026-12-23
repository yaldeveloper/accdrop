"use client";

import { useEffect, useState } from "react";
import { MIN_PASSWORD, validEmail } from "@/lib/account";
import { cleanLegal, type LegalInfo } from "@/lib/billing";
import { fa, faDate } from "@/lib/format";
import { api, useAccount } from "@/components/account";
import { EMPTY_LEGAL, LegalForm, useLegal } from "@/components/legal";
import { PasswordInput } from "@/components/login";
import { useStore } from "@/components/store";

const NOT_SAVED = "اطلاعات ذخیره نشد. لطفاً دوباره تلاش کنید.";

export default function ProfilePage() {
  const { user, updateProfile } = useAccount();
  const { notify } = useStore();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  return (
    <>
      <header className="pg-h"><h1>اطلاعات حساب</h1><p>عضویت از {faDate(user.createdAt, false)}</p></header>
      <form className="panel frm" noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (email && !validEmail(email)) { setErr("ایمیل را کامل وارد کنید؛ مانند name@gmail.com"); return; }
        setBusy(true);
        notify((await updateProfile({ name: name.trim(), email: email.trim() })) ? "اطلاعات ذخیره شد." : NOT_SAVED);
        setBusy(false);
      }}>
        <h2>مشخصات</h2>
        <div className="fld"><label htmlFor="pf-n">نام و نام خانوادگی</label><input id="pf-n" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
        <div className="fld"><label htmlFor="pf-m">شماره موبایل</label><input id="pf-m" className="ltr" value={user.mobile} readOnly aria-describedby="pf-mh" /><small id="pf-mh">برای تغییر شماره به پشتیبانی پیام دهید.</small></div>
        <div className="fld"><label htmlFor="pf-e">ایمیل پیش‌فرض</label><input id="pf-e" className="ltr" type="email" autoComplete="email" value={email} aria-invalid={!!err} aria-describedby="pf-eh" onChange={(e) => { setEmail(e.target.value); setErr(""); }} placeholder="you@gmail.com" />
          <small id="pf-eh" className={err ? "err" : ""}>{err || "هنگام خرید اشتراک‌هایی که به ایمیل نیاز دارند، پیشنهاد می‌شود."}</small></div>
        <button className="btn btn-dark" disabled={busy} data-busy={busy}>ذخیره تغییرات</button>
      </form>
      {!user.isAdmin && <PasswordSection />}
      <LegalSection />
    </>
  );
}

function PasswordSection() {
  const { changePassword } = useAccount();
  const { notify } = useStore();
  const [cur, setCur] = useState(""), [next, setNext] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return (
    <form className="panel frm" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (!cur) { setErr("رمز فعلی را وارد کنید."); return; }
      if (next.length < MIN_PASSWORD) { setErr(`رمز تازه باید دست‌کم ${fa(MIN_PASSWORD)} نویسه باشد.`); return; }
      setBusy(true);
      const r = await changePassword(cur, next);
      setBusy(false);
      if (r.ok) { setCur(""); setNext(""); setErr(""); notify("رمز عبور تغییر کرد. دستگاه‌های دیگر از حساب خارج شدند."); }
      else setErr(r.error === "wrong" ? "رمز فعلی درست نیست." : r.error === "too_many" ? "تعداد تلاش‌ها زیاد بود. کمی بعد دوباره امتحان کنید." : NOT_SAVED);
    }}>
      <h2>تغییر رمز عبور</h2>
      <PasswordInput id="pw-c" label="رمز فعلی" autoComplete="current-password" value={cur} onChange={(v) => { setCur(v); setErr(""); }} />
      <PasswordInput id="pw-n" label="رمز تازه" autoComplete="new-password" value={next} onChange={(v) => { setNext(v); setErr(""); }} hint={`دست‌کم ${fa(MIN_PASSWORD)} نویسه`} />
      {err && <small className="err" role="alert">{err}</small>}
      <button className="btn btn-dark" disabled={busy} data-busy={busy}>تغییر رمز</button>
    </form>
  );
}

/** Saved buyer details for official invoices («فاکتور رسمی»). */
function LegalSection() {
  const { notify } = useStore();
  const saved = useLegal();
  const [v, setV] = useState<LegalInfo>(EMPTY_LEGAL);
  const [bad, setBad] = useState<keyof LegalInfo | "">("");
  useEffect(() => { if (saved) setV(saved); }, [saved]);
  if (saved === undefined) return null;
  return (
    <form className="panel frm" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const c = cleanLegal(v);
      if ("error" in c) { setBad(c.error); document.getElementById(`leg-${c.error}`)?.focus(); return; }
      const r = await api<{ legal: LegalInfo }>("/api/account/legal", { body: v });
      if (r.legal) { setV(r.legal); notify("اطلاعات فاکتور ذخیره شد."); } else if (r.field) setBad(r.field as keyof LegalInfo); else notify(NOT_SAVED);
    }}>
      <h2>اطلاعات فاکتور رسمی</h2>
      <p className="muted">فقط اگر فاکتور رسمی به نام شرکت یا شخص نیاز دارید، این بخش را تکمیل کنید.</p>
      <LegalForm value={v} onChange={(x) => { setV(x); setBad(""); }} bad={bad} />
      <button className="btn btn-dark">ذخیره اطلاعات فاکتور</button>
    </form>
  );
}
