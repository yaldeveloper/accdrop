"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PRODUCTS, optionLabel, priceOf, soldOut } from "@/lib/catalog";
import { cheapest } from "@/lib/versions";
import { RESELLER_KINDS, RESELLER_RATE, RESELLER_VOLUMES } from "@/lib/account";
import { fa, faDate, money } from "@/lib/format";
import { LoginFlow } from "./login";
import { useAccount } from "./account";
import { useStore } from "./store";
import { EmptyState } from "./ui";

/** Application form on /reseller. Signs the visitor in first, then asks four short questions. */
export function ResellerForm() {
  const { ready, user, reseller, applyReseller } = useAccount();
  const { notify } = useStore();
  const [business, setBusiness] = useState("");
  const [kind, setKind] = useState(RESELLER_KINDS[0]);
  const [link, setLink] = useState("");
  const [volume, setVolume] = useState(RESELLER_VOLUMES[0]);
  const [note, setNote] = useState("");
  const [bad, setBad] = useState(false);
  const [inFlow, setInFlow] = useState(false);
  // Keep the login form mounted until it finishes (new users still get the name step).
  useEffect(() => { if (ready && !user) setInFlow(true); }, [ready, user]);

  if (!ready) return <div className="sk" style={{ height: 320 }} aria-busy="true" />;
  if (!user || inFlow) return (
    <div className="panel frm"><h2>ورود به حساب</h2><p className="muted">درخواست نمایندگی در حساب شما ثبت می‌شود تا نتیجه آن را همان‌جا ببینید.</p><LoginFlow compact onDone={() => setInFlow(false)} /></div>
  );
  if (reseller) return (
    <div className="panel frm"><span><ResellerChip status={reseller.status} /></span><h2>درخواست شما ثبت شده است</h2>
      <p className="muted">ثبت در {faDate(reseller.createdAt)}. درخواست‌ها معمولاً ظرف یک روز کاری بررسی می‌شوند.</p>
      <Link className="btn btn-dark" href="/account/reseller">مشاهده وضعیت درخواست</Link></div>
  );
  return (
    <form className="panel frm" noValidate onSubmit={(e) => {
      e.preventDefault();
      if (!business.trim()) { setBad(true); document.getElementById("rs-b")?.focus(); return; }
      applyReseller({ business: business.trim(), kind, link: link.trim(), volume, note: note.trim() }).then((ok) => { if (!ok) notify("درخواست ثبت نشد. لطفاً دوباره تلاش کنید."); });
    }}>
      <h2>درخواست نمایندگی</h2>
      <div className="fld"><label htmlFor="rs-b">نام کسب‌وکار، کانال یا صفحه</label><input id="rs-b" aria-invalid={bad} aria-describedby={bad ? "rs-be" : undefined} value={business} onChange={(e) => { setBusiness(e.target.value); setBad(false); }} />{bad && <small className="err" id="rs-be">نام کسب‌وکار را وارد کنید.</small>}</div>
      <div className="fld"><label htmlFor="rs-k">محل فروش</label><select id="rs-k" value={kind} onChange={(e) => setKind(e.target.value)}>{RESELLER_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
      <div className="fld"><label htmlFor="rs-l">لینک کانال، صفحه یا سایت <small>اختیاری</small></label><input id="rs-l" className="ltr" value={link} onChange={(e) => setLink(e.target.value)} placeholder="t.me/yourchannel" /></div>
      <div className="fld"><label htmlFor="rs-v">حجم فروش فعلی یا پیش‌بینی‌شده</label><select id="rs-v" value={volume} onChange={(e) => setVolume(e.target.value)}>{RESELLER_VOLUMES.map((v) => <option key={v}>{v}</option>)}</select></div>
      <div className="fld"><label htmlFor="rs-n">توضیح کوتاه <small>اختیاری</small></label><textarea id="rs-n" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <button className="btn btn-main btn-block">ثبت درخواست</button>
      <small className="muted">ثبت درخواست رایگان است و تعهدی ایجاد نمی‌کند.</small>
    </form>
  );
}

function ResellerChip({ status }: { status: "pending" | "approved" | "rejected" }) {
  return <span className={`bdg ${{ approved: "ok", pending: "info", rejected: "" }[status]}`}>{{ approved: "تأیید شده", pending: "در حال بررسی", rejected: "تأیید نشده" }[status]}</span>;
}

/** Account tab: application status, then (once approved) partner prices. */
export function ResellerPanel() {
  const { user, reseller } = useAccount();
  if (!user) return null;
  if (!reseller) return (
    <EmptyState icon="users" title="هنوز درخواست نمایندگی نداده‌اید" text="نماینده‌ها سفارش‌ها را با قیمت همکاری ثبت می‌کنند. ثبت درخواست رایگان است."><Link className="btn btn-main" href="/reseller">آشنایی با برنامه نمایندگی</Link></EmptyState>
  );
  const pct = fa(Math.round(RESELLER_RATE * 100));
  const text = reseller.status === "rejected" ? "درخواست شما در حال حاضر تأیید نشد. برای توضیح بیشتر یا بررسی دوباره به پشتیبانی پیام دهید."
    : reseller.status === "pending" ? "درخواست‌ها معمولاً ظرف یک روز کاری بررسی می‌شوند و نتیجه در همین صفحه نمایش داده می‌شود."
      : RESELLER_RATE ? `${pct}٪ زیر قیمت سایت. هنگام ثبت سفارش با همین حساب، تخفیف خودکار اعمال می‌شود.` : "درخواست شما تأیید شده است. پس از اعلام درصد همکاری، تخفیف روی سفارش‌های همین حساب خودکار اعمال می‌شود.";
  return (
    <>
      <section className="panel frm"><span><ResellerChip status={reseller.status} /></span><h2>{reseller.business}</h2><p className="muted">{text}</p>
        <dl className="od-f"><div><dt>تاریخ درخواست</dt><dd>{faDate(reseller.createdAt, false)}</dd></div><div><dt>محل فروش</dt><dd>{reseller.kind}</dd></div><div><dt>حجم فروش</dt><dd>{reseller.volume}</dd></div>{reseller.link && <div><dt>لینک</dt><dd className="en">{reseller.link}</dd></div>}</dl></section>
      {reseller.status === "approved" && RESELLER_RATE > 0 && (
        <section className="panel"><h2>قیمت همکاری</h2>
          <table className="rs-t"><thead><tr><th scope="col">سرویس</th><th scope="col">قیمت سایت</th><th scope="col">قیمت شما</th></tr></thead>
            <tbody>{PRODUCTS.filter((p) => !p.hidden && !soldOut(p)).map((p) => {
              const c = cheapest(p), base = priceOf(c).price, yours = base - Math.round((base * RESELLER_RATE) / 1000) * 1000;
              return <tr key={p.id}><th scope="row"><bdi>{p.name}</bdi><br /><small className="muted">{optionLabel(p, c.plan)}</small></th><td className="num">{money(base)}</td><td className="num ok">{money(yours)}</td></tr>;
            })}</tbody></table>
        </section>
      )}
    </>
  );
}
