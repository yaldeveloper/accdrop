"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

/** Shrinks a receipt photo to a small JPEG so it uploads fast even on a weak connection. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

/** Card-to-card payment in two steps: pay the exact amount to the card, then send the receipt. */
export default function TransferPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const router = useRouter();
  const { ready, user } = useAccount();
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [img, setImg] = useState("");
  const [ref, setRef] = useState("");
  const [showRef, setShowRef] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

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
  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { notify("فقط عکس رسید را انتخاب کن"); return; }
    try { setImg(await shrink(f)); } catch { notify("این عکس باز نشد؛ یک اسکرین‌شات دیگر بگیر یا شماره پیگیری را بنویس."); setShowRef(true); }
  };
  const rf = toEn(ref).replace(/[^\dA-Za-z-]/g, "");
  const ready2 = !!img || rf.length >= 4;
  const submit = async () => {
    if (!ready2) { notify("عکس رسید را بفرست یا شماره پیگیری را بنویس"); return; }
    setBusy(true);
    const r = await api<{ ok: boolean }>(`/api/orders/${encodeURIComponent(code)}/transfer`, { body: { receipt: img || undefined, ref: rf || undefined } });
    setBusy(false);
    if (r.ok) { notify("رسید ثبت شد؛ بعد از تأیید، سفارش تحویل می‌شود"); router.replace(`/orders/${code}`); return; }
    notify(r.error === "too_many" ? "تعداد ثبت‌ها زیاد بود؛ کمی بعد دوباره امتحان کن."
      : r.error === "not_pending" ? "این سفارش منتظر واریز نیست."
      : r.error === "bad_receipt" ? "عکس رسید قبول نشد؛ یک اسکرین‌شات دیگر بفرست."
      : "ثبت انجام نشد. دوباره امتحان کن.");
  };

  return (
    <div className="wrap od-wrap c2c">
      <nav className="crumbs" aria-label="مسیر"><Link href="/">اک‌دراپ</Link><span>/</span><Link href={`/orders/${code}`} className="en">{code}</Link><span>/</span><span>پرداخت</span></nav>
      <h1 className="co-h">پرداخت سفارش <span className="en">{code}</span></h1>
      {d.transfer?.rejected && <p className="c2c-warn" role="alert">رسید قبلی تأیید نشد: {d.transfer.rejected}. دوباره واریز کن یا رسید درست را بفرست.</p>}
      <div className="od-g">
        <section className="od-card">
          <h2><span className="c2c-step">۱</span> مبلغ را به این کارت بزن</h2>
          <button type="button" className="c2c-amount" onClick={() => copy(String(d.total * 10), "مبلغ به ریال")}>
            <small className="muted">مبلغ دقیق</small>
            <span><b className="num">{money(d.total)}</b> <small>تومان</small></span>
            <span className="muted">معادل <span className="num">{money(d.total * 10)}</span> ریال • برای کپی بزن</span>
          </button>
          <div className="c2c-card">
            <small className="muted">{d.card.bank || "شماره کارت"}</small>
            <button type="button" className="c2c-num en" dir="ltr" onClick={() => copy(d.card.number, "شماره کارت")}>{groups(d.card.number)}</button>
            {d.card.holder && <span>به نام <b>{d.card.holder}</b></span>}
            <button type="button" className="btn btn-ghost" onClick={() => copy(d.card.number, "شماره کارت")}><Icon id="box" /> کپی شماره کارت</button>
          </div>
          <p className="muted c2c-note">مبلغ را کامل و یک‌جا بزن. بعد از واریز، از رسید بانک اسکرین‌شات بگیر.</p>
        </section>
        <section className="od-card">
          <h2><span className="c2c-step">۲</span> رسید را بفرست</h2>
          <form className="c2c-form" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            {img ? (
              <div className="c2c-prev">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt="پیش‌نمایش رسید" />
                <button type="button" className="btn btn-ghost" onClick={() => { setImg(""); file.current?.click(); }}>عوض کردن عکس</button>
              </div>
            ) : (
              <button type="button" className="c2c-drop" onClick={() => file.current?.click()}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
                <Icon id="box" />
                <b>عکس رسید را انتخاب کن</b>
                <small className="muted">اسکرین‌شات صفحه «واریز موفق» بانک کافی است</small>
              </button>
            )}
            {showRef || ref ? (
              <div className="fld">
                <label htmlFor="c2c-ref">شماره پیگیری {img && <small className="muted">اختیاری</small>}</label>
                <input id="c2c-ref" className="ltr" inputMode="numeric" maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} />
              </div>
            ) : (
              <button type="button" className="c2c-alt" onClick={() => setShowRef(true)}>عکس ندارم، شماره پیگیری را می‌نویسم</button>
            )}
            <button className="btn btn-paper btn-block" disabled={busy || !ready2}>{busy ? "در حال ثبت…" : "ثبت رسید"}</button>
            <small className="muted fine">بررسی معمولاً کمتر از یک ساعت، در ساعت کاری پشتیبانی ({fa(9)} صبح تا {fa(12)} شب) انجام می‌شود و بعد از آن سفارش خودکار تحویل می‌شود.</small>
          </form>
        </section>
      </div>
    </div>
  );
}
