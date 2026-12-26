"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, useAccount } from "@/components/account";
import { useStore } from "@/components/store";
import { Icon } from "@/components/brand";
import { CopyButton, Crumbs, EmptyState } from "@/components/ui";
import { track } from "@/lib/analytics";
import { fa, faDate, money } from "@/lib/format";
import type { OrderStatus, Transfer } from "@/lib/account";

type Data = { code: string; status: OrderStatus; total: number; card: { number: string; holder: string; bank: string }; transfer: Transfer | null; createdAt?: number; payHours?: number };

const toEn = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");
const MAX_MB = 15;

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

const FAILED: Record<string, string> = {
  too_many: "تعداد ثبت‌ها زیاد بود. لطفاً کمی بعد دوباره تلاش کنید.",
  not_pending: "این سفارش در انتظار پرداخت نیست.",
  bad_receipt: "تصویر رسید پذیرفته نشد. لطفاً تصویر دیگری انتخاب کنید یا شماره پیگیری را بنویسید.",
  network: "ارتباط با سرور برقرار نشد. رسید شما هنوز ثبت نشده است؛ دوباره تلاش کنید.",
};

/** Card-to-card payment on one page: pay the exact amount to the card, then send the receipt. */
export default function TransferPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const router = useRouter();
  const { ready, user } = useAccount();
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [img, setImg] = useState("");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadErr("");
    const r = await api<Data>(`/api/orders/${encodeURIComponent(code)}/transfer`);
    if (r.error) setLoadErr(r.error); else setD(r);
  }, [code]);
  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);
  useEffect(() => { if (d && d.status !== "pending") router.replace(`/orders/${code}`); }, [d, code, router]);

  if (ready && !user) return (
    <div className="wrap narrow"><EmptyState icon="user" title="ابتدا وارد حساب شوید" text="برای پرداخت این سفارش باید وارد حساب کاربری خود شوید.">
      <Link className="btn btn-main" href={`/login?next=/orders/${code}/pay`}>ورود به حساب</Link></EmptyState></div>
  );
  if (loadErr) return (
    <div className="wrap narrow">
      {loadErr === "not_found" ? <EmptyState icon="receipt" title="سفارش پیدا نشد" text="کد سفارش را بررسی کنید یا از فهرست سفارش‌ها وارد شوید."><Link className="btn btn-main" href="/account/orders">مشاهده سفارش‌ها</Link></EmptyState>
        : loadErr === "card_unavailable" ? <EmptyState icon="card" title="پرداخت کارت به کارت فعال نیست" text="سفارش شما ثبت شده است. برای ادامه پرداخت به پشتیبانی پیام دهید."><Link className="btn btn-main" href="/contact">تماس با پشتیبانی</Link></EmptyState>
          : <EmptyState icon="alert" title="اطلاعات پرداخت بارگذاری نشد" text="اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."><button className="btn btn-main" onClick={load}>تلاش دوباره</button></EmptyState>}
    </div>
  );
  if (!d || d.status !== "pending") return <div className="wrap narrow co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;

  const pick = async (f?: File) => {
    if (!f) return;
    setErr("");
    if (!f.type.startsWith("image/")) { setErr("فقط فایل تصویر (JPG یا PNG) پذیرفته می‌شود. اگر رسید شما PDF است، از آن اسکرین‌شات بگیرید."); return; }
    if (f.size > MAX_MB * 1024 * 1024) { setErr(`حجم تصویر باید کمتر از ${fa(MAX_MB)} مگابایت باشد.`); return; }
    try { setImg(await shrink(f)); } catch { setErr("این تصویر باز نشد. تصویر دیگری انتخاب کنید یا شماره پیگیری را بنویسید."); }
  };
  const rf = toEn(ref).replace(/[^\dA-Za-z-]/g, "");
  const submit = async () => {
    if (busy) return;
    if (!img && !rf) { setErr("تصویر رسید را انتخاب کنید یا شماره پیگیری را بنویسید."); return; }
    if (!img && rf.length < 4) { setErr("شماره پیگیری باید دست‌کم ۴ رقم باشد."); return; }
    setErr(""); setBusy(true);
    const r = await api<{ ok: boolean }>(`/api/orders/${encodeURIComponent(code)}/transfer`, { body: { receipt: img || undefined, ref: rf || undefined } });
    if (r.ok) { track("payment_submitted", { currency: "IRT", value: d.total, payment_type: "card", transaction_id: d.code }); notify("رسید ثبت شد."); router.replace(`/orders/${code}`); return; }
    setBusy(false);
    setErr(FAILED[r.error ?? ""] ?? "ثبت رسید انجام نشد. لطفاً دوباره تلاش کنید.");
  };
  const deadline = d.createdAt && d.payHours ? d.createdAt + d.payHours * 3_600_000 : 0;

  return (
    <div className="wrap narrow pay2">
      <header className="band">
        <Crumbs items={[["سفارش‌ها", "/account/orders"], [code, `/orders/${code}`], ["پرداخت"]]} />
        <h1>پرداخت سفارش</h1><p>سفارش <bdi className="en">{code}</bdi> ثبت شد. برای تکمیل آن، مبلغ زیر را واریز و رسید را ثبت کنید.</p></header>
      {d.transfer?.rejected && <p className="note bad" role="alert"><Icon id="alert" /><span><b>رسید قبلی تأیید نشد:</b> {d.transfer.rejected}. لطفاً رسید درست را دوباره ثبت کنید یا به پشتیبانی پیام دهید.</span></p>}

      <section className="panel">
        <header><span className="co-n" aria-hidden="true">۱</span><h2>واریز به کارت</h2></header>
        <dl className="kv">
          <div className="big"><dt>مبلغ دقیق</dt><dd><span><b className="num">{money(d.total)}</b> تومان</span><small className="num">{money(d.total * 10)} ریال</small></dd><CopyButton value={String(d.total * 10)} label="کپی مبلغ (ریال)" /></div>
          <div className="big"><dt>شماره کارت</dt><dd><b className="en card-n">{groups(d.card.number)}</b></dd><CopyButton value={d.card.number} label="کپی شماره کارت" /></div>
          <div><dt>به نام</dt><dd>{d.card.holder}</dd></div>
          {d.card.bank && <div><dt>بانک</dt><dd>{d.card.bank}</dd></div>}
        </dl>
        <p className="note"><Icon id="info" /><span>مبلغ را کامل و در یک تراکنش واریز کنید.{deadline ? <> مهلت پرداخت و ثبت رسید تا <b>{faDate(deadline)}</b> است؛ پس از آن سفارش لغو می‌شود.</> : null}</span></p>
        <ul className="pay-safe" aria-label="پیش از واریز بدانید">
          {d.card.holder && <li><Icon id="user" /><span><b>نام صاحب کارت را چک کنید.</b> همراه‌بانک پیش از تأیید انتقال، نام صاحب کارت مقصد را نشان می‌دهد. باید «{d.card.holder}» باشد. اگر نام دیگری دیدید، واریز نکنید و <Link className="link" href={`/account/tickets/new?topic=payment&order=${code}`}>به پشتیبانی خبر دهید</Link>.</span></li>}
          <li><Icon id="clock" /><span><b>تأیید رسید:</b> هر روز از ۹ صبح تا ۱۲ شب، معمولاً کمتر از یک ساعت بعد از ثبت رسید. وضعیت را در صفحه سفارش می‌بینید.</span></li>
          <li><Icon id="refresh" /><span><b>اگر تحویل نشد، پولتان برمی‌گردد.</b> تا وقتی چیزی تحویل نگرفته‌اید می‌توانید سفارش را لغو کنید و کل مبلغ حداکثر تا ۷۲ ساعت کاری به همان کارتی که از آن واریز کرده‌اید برمی‌گردد. <Link className="link" href="/guarantee">شرایط بازگشت وجه</Link></span></li>
        </ul>
      </section>

      <section className="panel">
        <header><span className="co-n" aria-hidden="true">۲</span><h2>ثبت رسید</h2></header>
        <form className="rcpt" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
          <input ref={file} type="file" accept="image/*" className="sr" tabIndex={-1} aria-hidden="true" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          {img ? (
            <div className="rcpt-p">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="پیش‌نمایش رسید انتخاب‌شده" />
              <div><b>تصویر رسید آماده ثبت است</b><small className="muted">مبلغ، تاریخ و شماره پیگیری باید خوانا باشد.</small>
                <div className="acts"><button type="button" className="btn btn-sm btn-line" onClick={() => file.current?.click()}>تغییر تصویر</button><button type="button" className="btn btn-sm btn-text" onClick={() => setImg("")}>حذف</button></div></div>
            </div>
          ) : (
            <button type="button" className="rcpt-d" onClick={() => file.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
              <Icon id="image" /><b>انتخاب تصویر رسید</b><small>اسکرین‌شات واریز موفق از همراه‌بانک کافی است</small>
            </button>
          )}
          <div className="fld"><label htmlFor="pay-ref">شماره پیگیری <small>{img ? "اختیاری" : "اگر تصویر رسید را ندارید"}</small></label>
            <input id="pay-ref" className="ltr" inputMode="numeric" autoComplete="off" maxLength={40} value={ref} aria-invalid={!!err && !img && !!ref} onChange={(e) => { setRef(e.target.value); setErr(""); }} /></div>
          {err && <p className="note bad" role="alert"><Icon id="alert" /><span>{err}</span></p>}
          <button className="btn btn-main btn-block" disabled={busy} data-busy={busy}>{busy ? "در حال ثبت رسید" : "ثبت رسید پرداخت"}</button>
          <small className="muted">رسیدها هر روز از ۹ صبح تا ۱۲ شب بررسی می‌شوند و معمولاً کمتر از یک ساعت زمان می‌برد. پس از تأیید، آماده‌سازی سفارش شروع می‌شود.</small>
        </form>
      </section>
      <p className="co-safe"><Icon id="chat" /><span>در پرداخت مشکلی دارید؟ <Link className="link" href={`/account/tickets/new?topic=payment&order=${code}`}>پیام به پشتیبانی</Link></span></p>
    </div>
  );
}
