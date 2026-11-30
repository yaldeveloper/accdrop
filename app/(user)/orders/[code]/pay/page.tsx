"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, useAccount } from "@/components/account";
import { useStore } from "@/components/store";
import { Icon } from "@/components/brand";
import { fa, money } from "@/lib/format";
import type { OrderStatus, Transfer } from "@/lib/account";

type Data = { code: string; status: OrderStatus; total: number; card: { number: string; holder: string; bank: string }; transfer: Transfer | null };

const toEn = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

/** Card-to-card payment: the card and exact amount, then a short form for the transfer's details. */
export default function TransferPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const router = useRouter();
  const { ready, user } = useAccount();
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [last4, setLast4] = useState("");
  const [ref, setRef] = useState("");
  const [time, setTime] = useState("");
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<Data>(`/api/orders/${encodeURIComponent(code)}/transfer`);
    if (r.error) { setErr(r.error); return; }
    setD(r);
  }, [code]);
  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);
  useEffect(() => { if (d && d.status !== "pending" && d.status !== "canceled") router.replace(`/orders/${code}`); }, [d, code, router]);

  if (!ready) return <div className="wrap od-wrap dash-wait" />;
  if (!user) return (
    <div className="wrap co-empty"><h1>اول وارد شو</h1><Link className="btn btn-paper" href={`/login?next=/orders/${code}/pay`}>ورود <Icon id="arrow" className="arrow" /></Link></div>
  );
  if (err) return (
    <div className="wrap co-empty">
      <h1>{err === "card_unavailable" ? "پرداخت کارت به کارت فعلاً فعال نیست" : "سفارش پیدا نشد"}</h1>
      <p className="muted">به پشتیبانی پیام بده تا راهنمایی‌ات کنیم.</p>
      <Link className="btn btn-paper" href="/contact">پشتیبانی <Icon id="arrow" className="arrow" /></Link>
    </div>
  );
  if (!d) return <div className="wrap od-wrap dash-wait" />;

  const copy = (s: string, what: string) => navigator.clipboard?.writeText(s).then(() => notify(`${what} کپی شد`), () => {});
  const submit = async () => {
    const l4 = toEn(last4).replace(/\D/g, ""), rf = toEn(ref).trim();
    if (l4.length !== 4) { setBad("last4"); notify("۴ رقم آخر کارتی که با آن واریز کردی را وارد کن"); return; }
    if (rf.replace(/[^\dA-Za-z]/g, "").length < 4) { setBad("ref"); notify("شماره پیگیری یا شماره مرجع را از رسید وارد کن"); return; }
    setBusy(true);
    const r = await api<{ ok: boolean }>(`/api/orders/${encodeURIComponent(code)}/transfer`, { body: { last4: l4, ref: rf, time: toEn(time) } });
    setBusy(false);
    if (r.ok) { notify("ثبت شد؛ بعد از تأیید، سفارش تحویل می‌شود"); router.replace(`/orders/${code}`); return; }
    notify(r.error === "too_many" ? "تعداد ثبت‌ها زیاد بود؛ کمی بعد دوباره امتحان کن." : r.error === "not_pending" ? "این سفارش منتظر واریز نیست." : "ثبت انجام نشد. دوباره امتحان کن.");
  };

  return (
    <div className="wrap od-wrap c2c">
      <nav className="crumbs" aria-label="مسیر"><Link href="/">اک‌دراپ</Link><span>/</span><Link href={`/orders/${code}`} className="en">{code}</Link><span>/</span><span>کارت به کارت</span></nav>
      <h1 className="co-h">پرداخت کارت به کارت</h1>
      {d.transfer?.rejected && <p className="c2c-warn" role="alert">واریز قبلی تأیید نشد: {d.transfer.rejected}</p>}
      <div className="od-g">
        <section className="od-card">
          <h2>۱. دقیقاً این مبلغ را واریز کن</h2>
          <button type="button" className="c2c-amount" onClick={() => copy(String(d.total * 10), "مبلغ به ریال")}>
            <b className="num">{money(d.total)}</b> <small>تومان</small>
            <span className="muted">معادل <span className="num">{money(d.total * 10)}</span> ریال • کپی</span>
          </button>
          <div className="c2c-card">
            <small className="muted">{d.card.bank || "شماره کارت"}</small>
            <button type="button" className="c2c-num en" dir="ltr" onClick={() => copy(d.card.number, "شماره کارت")}>{groups(d.card.number)}</button>
            {d.card.holder && <span>به نام <b>{d.card.holder}</b></span>}
            <button type="button" className="btn btn-ghost" onClick={() => copy(d.card.number, "شماره کارت")}><Icon id="box" /> کپی شماره کارت</button>
          </div>
          <ul className="c2c-rules muted">
            <li>مبلغ را کامل و یک‌جا بزن؛ کمتر یا بیشتر تأیید نمی‌شود.</li>
            <li>فقط از کارت بانکی به نام خودت واریز کن.</li>
            <li>سفارش <span className="en">{code}</span> فقط بعد از دیدن واریز در حساب تحویل می‌شود.</li>
          </ul>
        </section>
        <section className="od-card">
          <h2>۲. اطلاعات واریز را ثبت کن</h2>
          <form className="c2c-form" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
            <div className="fld">
              <label htmlFor="c2c-l4">۴ رقم آخر کارت خودت</label>
              <input id="c2c-l4" className={`ltr ${bad === "last4" ? "bad" : ""}`} inputMode="numeric" maxLength={4} placeholder="1234" value={last4}
                onChange={(e) => { setLast4(e.target.value); setBad(""); }} />
            </div>
            <div className="fld">
              <label htmlFor="c2c-ref">شماره پیگیری یا شماره مرجع رسید</label>
              <input id="c2c-ref" className={`ltr ${bad === "ref" ? "bad" : ""}`} inputMode="numeric" maxLength={40} value={ref}
                onChange={(e) => { setRef(e.target.value); setBad(""); }} />
            </div>
            <div className="fld">
              <label htmlFor="c2c-t">ساعت واریز <small className="muted">اختیاری</small></label>
              <input id="c2c-t" className="ltr" maxLength={40} placeholder="14:05" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <button className="btn btn-paper btn-block" disabled={busy}>{busy ? "در حال ثبت…" : "واریز کردم، ثبت کن"}</button>
            <small className="muted fine">بررسی معمولاً کمتر از یک ساعت، در ساعت کاری پشتیبانی ({fa(9)} صبح تا {fa(12)} شب) انجام می‌شود.</small>
          </form>
        </section>
      </div>
    </div>
  );
}
