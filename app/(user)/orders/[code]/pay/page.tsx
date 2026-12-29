"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, useAccount } from "@/components/account";
import { Icon, Wordmark } from "@/components/brand";
import { CopyButton, EmptyState } from "@/components/ui";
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

const PAID: OrderStatus[] = ["paid", "activating", "active"];
const POLL_MS = 10_000;
/** Receipts are checked every day from 9 in the morning to midnight, Tehran time. */
const OPEN_FROM = 9;
const tehranHour = (t: number) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tehran", hour: "numeric", hourCycle: "h23" }).format(t)) % 24;
const pad = (n: number) => fa(String(n).padStart(2, "0"));
/** 05:12:09 for what is left before the deadline. */
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
/** «۳ دقیقه» for the time since the receipt was sent. */
const ago = (ms: number) => { const m = Math.floor(Math.max(0, ms) / 60_000); return m < 1 ? "کمتر از یک دقیقه" : m < 60 ? `${fa(m)} دقیقه` : `${fa(Math.floor(m / 60))} ساعت${m % 60 ? ` و ${fa(m % 60)} دقیقه` : ""}`; };

function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [on]);
  return now;
}

/** Card-to-card payment on one short screen: the amount and the card with copy buttons, a countdown, the receipt, then a
 *  live status while the shop checks the transfer. It is still card to card and every payment is confirmed by hand:
 *  the page says so and never shows a payment as done before the admin has confirmed it. */
export default function TransferPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const router = useRouter();
  const { ready, user } = useAccount();
  const [d, setD] = useState<Data | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [img, setImg] = useState("");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  /** The order was waiting for payment on this page, so a confirmation is shown here instead of moving on at once. */
  const open = useRef(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoadErr("");
    const r = await api<Data>(`/api/orders/${encodeURIComponent(code)}/transfer`);
    if (r.error) { if (!quiet) setLoadErr(r.error); return; }
    setD(r);
  }, [code]);
  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);

  const status = d?.status;
  useEffect(() => {
    if (!status) return;
    if (status === "pending" || status === "review") open.current = true;
    else if (!(open.current && PAID.includes(status))) router.replace(`/orders/${code}`);
  }, [status, code, router]);

  // While the receipt is checked: ask again every few seconds, and at once when the customer comes back to the tab.
  useEffect(() => {
    if (status !== "review") return;
    const tick = () => { if (document.visibilityState === "visible") load(true); };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [status, load]);

  // A confirmed payment moves on to the order, where the delivery shows.
  useEffect(() => {
    if (!status || !PAID.includes(status) || !open.current) return;
    const t = setTimeout(() => router.replace(`/orders/${code}`), 6000);
    return () => clearTimeout(t);
  }, [status, code, router]);

  const deadline = d && !d.transfer && d.createdAt && d.payHours ? d.createdAt + d.payHours * 3_600_000 : 0;
  const now = useNow(!!d && (status === "pending" || status === "review"));
  const late = !!deadline && status === "pending" && now >= deadline;
  useEffect(() => { if (late) load(true); }, [late, load]);

  if (ready && !user) return (
    <div className="wrap narrow"><EmptyState icon="user" title="ابتدا وارد حساب شوید" text="برای پرداخت این سفارش باید وارد حساب کاربری خود شوید.">
      <Link className="btn btn-main" href={`/login?next=/orders/${code}/pay`}>ورود به حساب</Link></EmptyState></div>
  );
  if (loadErr) return (
    <div className="wrap narrow">
      {loadErr === "not_found" ? <EmptyState icon="receipt" title="سفارش پیدا نشد" text="کد سفارش را بررسی کنید یا از فهرست سفارش‌ها وارد شوید."><Link className="btn btn-main" href="/account/orders">مشاهده سفارش‌ها</Link></EmptyState>
        : loadErr === "card_unavailable" ? <EmptyState icon="card" title="پرداخت کارت به کارت فعال نیست" text="سفارش شما ثبت شده است. برای ادامه پرداخت به پشتیبانی پیام دهید."><Link className="btn btn-main" href="/contact">تماس با پشتیبانی</Link></EmptyState>
          : <EmptyState icon="alert" title="اطلاعات پرداخت بارگذاری نشد" text="اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."><button className="btn btn-main" onClick={() => load()}>تلاش دوباره</button></EmptyState>}
    </div>
  );
  const shown = d && (d.status === "pending" || d.status === "review" || (open.current && PAID.includes(d.status)));
  if (!d || !shown) return <div className="wrap narrow co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;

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
    setBusy(false);
    if (r.ok) {
      track("payment_submitted", { currency: "IRT", value: d.total, payment_type: "card", transaction_id: d.code });
      setImg(""); setRef("");
      setD({ ...d, status: "review", transfer: { ...(rf ? { ref: rf } : {}), receipt: !!img, at: new Date().toISOString() } });
      load(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErr(FAILED[r.error ?? ""] ?? "ثبت رسید انجام نشد. لطفاً دوباره تلاش کنید.");
  };

  const paid = PAID.includes(d.status);
  const left = deadline ? deadline - now : 0;

  return (
    <div className="gw">
      <section className="gw-box" aria-labelledby="gw-h">
        <aside className="gw-side on-dark" aria-label="خلاصه سفارش">
          <div className="gw-brand"><Wordmark /><span id="gw-h">پرداخت کارت به کارت</span></div>
          <dl className="gw-sum">
            <div><dt>پذیرنده</dt><dd>اک‌دراپ <bdi className="en">accdrop.ir</bdi></dd></div>
            <div><dt>شماره سفارش</dt><dd><bdi className="en">{code}</bdi></dd></div>
            <div className="gw-total"><dt>مبلغ قابل پرداخت</dt><dd><b className="num">{money(d.total)}</b> تومان</dd></div>
          </dl>
          {d.status === "pending" && deadline > 0 && (
            <div className={`gw-timer ${left < 3_600_000 ? "low" : ""}`} role="timer" aria-label={`مهلت پرداخت تا ${faDate(deadline)}`}>
              <Icon id="clock" /><small>زمان باقی‌مانده</small><b className="num" aria-hidden="true">{clock(left)}</b>
            </div>
          )}
        </aside>

        <div className="gw-main">
          {paid ? <Confirmed status={d.status} code={code} />
            : d.status === "review" ? <Waiting d={d} now={now} onCheck={() => load(true)} code={code} />
              : (
                <div className="gw-body">
                  <h1 className="gw-h">اطلاعات واریز</h1>
                  {d.transfer?.rejected && <p className="note bad" role="alert"><Icon id="alert" /><span><b>رسید قبلی تأیید نشد:</b> {d.transfer.rejected}. رسید درست را دوباره بفرستید.</span></p>}
                  <div className="gw-pay">
                    <div className="gw-row gw-crd">
                      <div><small>شماره کارت مقصد{d.card.holder ? <> · به نام <b>{d.card.holder}</b></> : null}</small><p><b className="en card-n" dir="ltr">{groups(d.card.number)}</b></p></div>
                      <CopyButton value={d.card.number} label="کپی کارت" className="btn btn-line btn-sm" />
                    </div>
                    <div className="gw-row gw-amt">
                      <div><small>مبلغ واریز</small><p><b className="num">{money(d.total * 10)}</b> ریال</p></div>
                      <CopyButton value={String(d.total * 10)} label="کپی مبلغ" className="btn btn-line btn-sm" />
                    </div>
                  </div>
                  <p className="gw-hint"><Icon id="info" /><span>دقیقاً همین مبلغ را با همراه‌بانک خودتان واریز کنید.{d.card.holder ? <> نام مقصد باید «{d.card.holder}» باشد.</> : null}</span></p>

                  <form className="rcpt gw-rcpt" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
                    <h2>رسید واریز</h2>
                    <input ref={file} type="file" accept="image/*" className="sr" tabIndex={-1} aria-hidden="true" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
                    {img ? (
                      <div className="rcpt-p">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img} alt="پیش‌نمایش رسید انتخاب‌شده" />
                        <div><b>رسید آماده ثبت است</b>
                          <div className="acts"><button type="button" className="btn btn-sm btn-line" onClick={() => file.current?.click()}>تغییر</button><button type="button" className="btn btn-sm btn-text" onClick={() => setImg("")}>حذف</button></div></div>
                      </div>
                    ) : (
                      <button type="button" className="rcpt-d" onClick={() => file.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
                        <Icon id="image" /><b>انتخاب اسکرین‌شات رسید</b>
                      </button>
                    )}
                    <div className="fld"><label htmlFor="pay-ref">یا شماره پیگیری</label>
                      <input id="pay-ref" className="ltr" inputMode="numeric" autoComplete="off" maxLength={40} value={ref} aria-invalid={!!err && !img && !!ref} onChange={(e) => { setRef(e.target.value); setErr(""); }} /></div>
                    {err && <p className="note bad" role="alert"><Icon id="alert" /><span>{err}</span></p>}
                    <div className="gw-btns">
                      <button className="btn btn-main gw-go" disabled={busy} data-busy={busy}>{busy ? "در حال ثبت" : "ثبت رسید"}</button>
                      <Link className="btn btn-text" href={`/orders/${code}`}>انصراف</Link>
                    </div>
                  </form>
                </div>
              )}
          <footer className="gw-foot">
            <span>سفارش پس از دیدن واریز در حساب، توسط اک‌دراپ تأیید می‌شود. اگر تحویل نشد، <Link className="link" href="/guarantee">پولتان برمی‌گردد</Link>.</span>
            <Link className="link" href={`/account/tickets/new?topic=payment&order=${code}`}>پشتیبانی</Link>
          </footer>
        </div>
      </section>
    </div>
  );
}

/** The receipt is in; the shop is checking the bank account. Refreshes itself. */
function Waiting({ d, now, onCheck, code }: { d: Data; now: number; onCheck: () => void; code: string }) {
  const at = d.transfer ? new Date(d.transfer.at).getTime() : now;
  const closed = tehranHour(now) < OPEN_FROM;
  return (
    <div className="gw-body">
      <div className="gw-wait" role="status" aria-live="polite">
        <span className="gw-pulse" aria-hidden="true" />
        <div>
          <h2>رسید ثبت شد، منتظر تأیید</h2>
          <p>{closed ? `رسیدها از ساعت ${fa(OPEN_FROM)} صبح بررسی می‌شوند. نیازی به ثبت دوباره نیست.` : "معمولاً کمتر از یک ساعت طول می‌کشد."} پس از تأیید، سفارش خودکار آماده می‌شود.</p>
        </div>
      </div>
      <p className="gw-live"><span className="gw-dot" aria-hidden="true" /><span>این صفحه خودکار به‌روز می‌شود ({ago(now - at)} از ثبت رسید).</span><button type="button" className="link" onClick={onCheck}>بررسی دوباره</button></p>
      <div className="gw-btns">
        <Link className="btn btn-main" href={`/orders/${code}`}>جزئیات سفارش</Link>
      </div>
    </div>
  );
}

/** The admin confirmed the transfer. */
function Confirmed({ status, code }: { status: OrderStatus; code: string }) {
  return (
    <div className="gw-body">
      <div className="gw-ok" role="status" aria-live="polite">
        <span aria-hidden="true"><Icon id="check" /></span>
        <h2>پرداخت شما تأیید شد</h2>
        <p>{status === "active" ? "سفارش تحویل شد. اطلاعات آن را در صفحه سفارش می‌بینید." : "آماده‌سازی سفارش شروع شد. تا چند ثانیه دیگر به صفحه سفارش می‌روید."}</p>
        <Link className="btn btn-main" href={`/orders/${code}`}>مشاهده سفارش</Link>
      </div>
    </div>
  );
}
