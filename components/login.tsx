"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { MIN_PASSWORD, normalizeMobile, validMobile } from "@/lib/account";
import { track } from "@/lib/analytics";
import { fa } from "@/lib/format";
import { Icon } from "./brand";
import { invitedBy, useAccount } from "./account";

const ERRORS: Record<string, string> = {
  wrong: "شماره موبایل یا رمز عبور درست نیست.",
  exists: "با این شماره قبلاً حساب ساخته شده است. لطفاً وارد شوید.",
  weak: `رمز عبور باید دست‌کم ${fa(MIN_PASSWORD)} نویسه باشد.`,
  blocked: "این حساب مسدود شده است. لطفاً با پشتیبانی تماس بگیرید.",
  reserved: "ساخت حساب با این شماره ممکن نیست.",
  bad_input: "شماره موبایل یا رمز عبور درست وارد نشده است.",
  network: "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.",
};

/** A password field with a button that shows what was typed. */
export function PasswordInput({ id, label, value, onChange, autoComplete, hint, bad }: {
  id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: ReactNode; bad?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <div className="pw"><input id={id} className="ltr" type={show ? "text" : "password"} autoComplete={autoComplete} maxLength={128} value={value} aria-invalid={!!bad} aria-describedby={hint || bad ? `${id}-h` : undefined} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"} aria-pressed={show}><Icon id={show ? "eye-off" : "eye"} /></button></div>
      {(bad || hint) && <small id={`${id}-h`} className={bad ? "err" : ""}>{bad || hint}</small>}
    </div>
  );
}

type Bad = { mobile?: string; password?: string; form?: string };

/** Mobile + password sign-in, with a tab for creating an account. No SMS is involved. */
export function LoginFlow({ onDone, compact = false }: { onDone: () => void; compact?: boolean }) {
  const { signIn, invite } = useAccount();
  const [up, setUp] = useState(false);
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [bad, setBad] = useState<Bad>({});
  const [busy, setBusy] = useState(false);
  /** Came from a friend's invite link: offer a new account first. */
  const [invited, setInvited] = useState(false);
  useEffect(() => { if (invitedBy()) { setInvited(true); setUp(true); } }, []);

  const submit = async () => {
    const b: Bad = {};
    if (!validMobile(mobile)) b.mobile = "شماره موبایل را کامل وارد کنید؛ مانند ۰۹۱۲۱۲۳۴۵۶۷";
    if (!password) b.password = "رمز عبور را وارد کنید."; else if (up && password.length < MIN_PASSWORD) b.password = ERRORS.weak;
    setBad(b);
    if (b.mobile || b.password) { document.getElementById(b.mobile ? "lg-m" : "lg-p")?.focus(); return; }
    setBusy(true);
    const r = await signIn(normalizeMobile(mobile), password, up ? { name: name.trim() } : undefined);
    setBusy(false);
    if (r.ok) { track("login_completed", { method: up ? "register" : "password" }); onDone(); return; }
    setBad({ form: r.error === "too_many" ? `تعداد تلاش‌ها زیاد بود. ${r.wait ? `${fa(Math.ceil(r.wait / 60))} دقیقه` : "کمی"} دیگر دوباره امتحان کنید.` : ERRORS[r.error ?? ""] ?? "مشکلی پیش آمد. لطفاً چند لحظه دیگر دوباره تلاش کنید." });
    if (r.error === "exists") setUp(false);
  };
  const swap = (v: boolean) => { setUp(v); setBad({}); };

  return (
    <form className="login" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
      {!compact && <h1>{up ? "ساخت حساب" : "ورود به حساب"}</h1>}
      <div className="seg" role="group" aria-label="ورود یا ساخت حساب">
        <button type="button" aria-pressed={!up} className={!up ? "on" : ""} onClick={() => swap(false)}>ورود</button>
        <button type="button" aria-pressed={up} className={up ? "on" : ""} onClick={() => swap(true)}>ساخت حساب</button>
      </div>
      <div className="fld">
        <label htmlFor="lg-m">شماره موبایل</label>
        <input id="lg-m" className="ltr" type="tel" inputMode="numeric" autoComplete="username" placeholder="0912 123 4567" value={mobile} aria-invalid={!!bad.mobile} aria-describedby={bad.mobile ? "lg-m-e" : undefined}
          onChange={(e) => { setMobile(e.target.value); setBad({}); }} />
        {bad.mobile && <small className="err" id="lg-m-e">{bad.mobile}</small>}
      </div>
      {up && invited && invite && <p className="note info"><Icon id="gift" /><span>با دعوت یکی از دوستانتان آمده‌اید. حسابتان را بسازید؛ پس از اولین خریدتان، دوستتان هدیه می‌گیرد.</span></p>}
      {up && <div className="fld"><label htmlFor="lg-n">نام و نام خانوادگی <small>اختیاری</small></label><input id="lg-n" type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>}
      <PasswordInput id="lg-p" label="رمز عبور" autoComplete={up ? "new-password" : "current-password"} value={password} onChange={(v) => { setPassword(v); setBad({}); }} bad={bad.password}
        hint={up ? `دست‌کم ${fa(MIN_PASSWORD)} نویسه. آن را در جای امنی نگه دارید.` : undefined} />
      {bad.form && <p className="note bad" role="alert"><Icon id="alert" /><span>{bad.form}</span></p>}
      <button className="btn btn-dark btn-block" disabled={busy} data-busy={busy}>{up ? "ساخت حساب و ادامه" : "ورود"}</button>
      <small className="muted">{up ? <>با ساخت حساب، <Link className="link" href="/terms">قوانین</Link> و <Link className="link" href="/privacy">حریم خصوصی</Link> را می‌پذیرید.</> : <>رمز را فراموش کرده‌اید؟ <Link className="link" href="/contact">به پشتیبانی پیام دهید</Link>.</>}</small>
    </form>
  );
}
