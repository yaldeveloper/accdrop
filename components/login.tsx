"use client";

import { useState } from "react";
import Link from "next/link";
import { MIN_PASSWORD, normalizeMobile, validMobile } from "@/lib/account";
import { fa } from "@/lib/format";
import { Icon } from "./brand";
import { useAccount } from "./account";

const ERRORS: Record<string, string> = {
  wrong: "شماره یا رمز عبور درست نیست.",
  exists: "این شماره قبلاً ثبت‌نام کرده. وارد شو.",
  weak: `رمز عبور باید دست‌کم ${fa(MIN_PASSWORD)} حرف باشد.`,
  blocked: "این حساب مسدود شده. با پشتیبانی تماس بگیر.",
  reserved: "این شماره قابل ثبت‌نام نیست.",
  bad_input: "شماره موبایل یا رمز را درست وارد کن.",
};

/** Mobile + password sign-in, with a tab for creating an account. No SMS is involved. */
export function LoginFlow({ onDone, compact = false }: { onDone: () => void; compact?: boolean }) {
  const { signIn } = useAccount();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const up = mode === "up";

  const submit = async () => {
    if (!validMobile(mobile)) { setErr("شماره موبایل را درست وارد کن، مثل ۰۹۱۲۱۲۳۴۵۶۷"); return; }
    if (up && password.length < MIN_PASSWORD) { setErr(ERRORS.weak); return; }
    if (up && password !== repeat) { setErr("تکرار رمز عبور یکی نیست."); return; }
    if (!password) { setErr("رمز عبور را وارد کن."); return; }
    setErr(""); setBusy(true);
    const r = await signIn(normalizeMobile(mobile), password, up ? { name: name.trim() } : undefined);
    setBusy(false);
    if (r.ok) { onDone(); return; }
    setErr(r.error === "too_many" ? `تلاش‌ها زیاد بود. ${r.wait ? `${fa(Math.ceil(r.wait / 60))} دقیقه` : "کمی"} دیگر امتحان کن.` : ERRORS[r.error ?? ""] ?? "مشکلی پیش آمد. چند لحظه دیگر دوباره امتحان کن.");
    if (r.error === "exists") setMode("in");
  };

  const swap = (m: "in" | "up") => { setMode(m); setErr(""); setRepeat(""); };

  return (
    <div className={`login ${compact ? "compact" : ""}`}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        {!compact && <h1>{up ? "ساخت حساب" : "ورود"}</h1>}
        <div className="opts lg-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!up} className={`opt ${!up ? "on" : ""}`} onClick={() => swap("in")}><b>ورود</b></button>
          <button type="button" role="tab" aria-selected={up} className={`opt ${up ? "on" : ""}`} onClick={() => swap("up")}><b>ساخت حساب</b></button>
        </div>
        <div className="fld">
          <label htmlFor="lg-m">شماره موبایل</label>
          <input id="lg-m" className={`ltr ${err ? "bad" : ""}`} type="tel" inputMode="numeric" autoComplete="username" placeholder="09xx xxx xxxx"
            value={mobile} onChange={(e) => { setMobile(e.target.value); setErr(""); }} autoFocus={!compact} />
        </div>
        {up && (
          <div className="fld">
            <label htmlFor="lg-n">نام و نام خانوادگی <small className="muted">اختیاری</small></label>
            <input id="lg-n" type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div className="fld">
          <label htmlFor="lg-p">رمز عبور</label>
          <input id="lg-p" className={`ltr ${err ? "bad" : ""}`} type="password" autoComplete={up ? "new-password" : "current-password"} maxLength={128}
            value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} />
          {up && <small className="muted">دست‌کم {fa(MIN_PASSWORD)} حرف. رمز را جایی نگه دار؛ برای بازیابی باید به پشتیبانی پیام بدهی.</small>}
        </div>
        {up && (
          <div className="fld">
            <label htmlFor="lg-r">تکرار رمز عبور</label>
            <input id="lg-r" className="ltr" type="password" autoComplete="new-password" maxLength={128} value={repeat} onChange={(e) => { setRepeat(e.target.value); setErr(""); }} />
          </div>
        )}
        {err && <small className="err" role="alert">{err}</small>}
        <button className="btn btn-paper btn-block" disabled={busy}>{busy ? "صبر کن…" : up ? "ساخت حساب" : "ورود"} {!busy && <Icon id="arrow" className="arrow" />}</button>
        <small className="muted fine">
          {up ? <>با ساخت حساب، <Link className="link" href="/terms">قوانین اک‌دراپ</Link> را می‌پذیری.</> : <>رمز را فراموش کردی؟ <Link className="link" href="/contact">به پشتیبانی پیام بده</Link>.</>}
        </small>
      </form>
    </div>
  );
}
