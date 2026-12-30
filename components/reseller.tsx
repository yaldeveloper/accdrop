"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RESELLER_KINDS, RESELLER_VOLUMES } from "@/lib/account";
import { priceList, type ResellerReport } from "@/lib/reseller";
import { fa, faDate, money } from "@/lib/format";
import { LoginFlow } from "./login";
import { useAccount } from "./account";
import { useStore } from "./store";
import { OrderRow } from "./orders";
import { Icon } from "./brand";
import { CopyButton, EmptyState, ProductLogo } from "./ui";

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

const PERIOD = { month: "این ماه", last: "ماه گذشته", all: "از ابتدا" } as const;
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const monthName = (k: string) => MONTHS[Number(k.slice(5)) - 1] ?? k;

/** Account tab: application status, then (once approved) the reseller panel: report, prices, ordering and recent orders. */
export function ResellerPanel() {
  const { user, reseller, partner, orders } = useAccount();
  if (!user) return null;
  if (!reseller) return (
    <EmptyState icon="users" title="هنوز درخواست نمایندگی نداده‌اید" text="نماینده‌ها هر محصول را با قیمت نمایندگی می‌خرند و با قیمت خودشان می‌فروشند. ثبت درخواست رایگان است."><Link className="btn btn-main" href="/reseller">آشنایی با برنامه نمایندگی</Link></EmptyState>
  );
  const live = reseller.status === "approved" && !!partner?.on && !!partner.prices;
  const text = reseller.status === "rejected" ? "درخواست شما در حال حاضر تأیید نشد. برای توضیح بیشتر یا بررسی دوباره به پشتیبانی پیام دهید."
    : reseller.status === "pending" ? "درخواست‌ها معمولاً ظرف یک روز کاری بررسی می‌شوند و نتیجه در همین صفحه نمایش داده می‌شود."
      : live ? "قیمت نمایندگی هر محصول در جدول پایین است و هنگام ثبت سفارش با همین حساب، خودکار اعمال می‌شود."
        : "درخواست شما تأیید شده است. قیمت‌های نمایندگی به‌زودی در همین صفحه فعال می‌شود.";
  const recent = orders.slice(0, 5);
  return (
    <div className="rsp">
      <section className="panel frm"><span><ResellerChip status={reseller.status} /></span><h2>{reseller.business}</h2><p className="muted">{text}</p>
        {reseller.status !== "approved" && <dl className="od-f"><div><dt>تاریخ درخواست</dt><dd>{faDate(reseller.createdAt, false)}</dd></div><div><dt>محل فروش</dt><dd>{reseller.kind}</dd></div><div><dt>حجم فروش</dt><dd>{reseller.volume}</dd></div>{reseller.link && <div><dt>لینک</dt><dd className="en">{reseller.link}</dd></div>}</dl>}
      </section>
      {reseller.status === "approved" && partner && <Report report={partner.report} />}
      {live && <PriceList prices={partner!.prices!} />}
      {reseller.status === "approved" && (
        <section className="panel"><h2>ثبت سفارش برای مشتری</h2>
          <ol className="rsp-how">
            <li><b>محصول را به سبد اضافه کنید</b><span>از جدول قیمت‌ها یا صفحه هر محصول. چند محصول برای چند مشتری را می‌توانید یک‌جا ثبت کنید.</span></li>
            <li><b>اطلاعات مشتری را وارد کنید</b><span>در تسویه حساب، ایمیل یا آیدی تلگرام خود مشتری را بنویسید تا مستقیم روی حساب او فعال شود.</span></li>
            <li><b>پرداخت با قیمت نمایندگی</b><span>قیمت نمایندگی خودکار کم می‌شود. اطلاعات تحویل و تاریخ پایان گارانتی هر سفارش در «سفارش‌های من» می‌ماند.</span></li>
          </ol>
          <p className="rsp-act"><Link className="btn btn-main" href="/services">مشاهده محصولات</Link><Link className="btn btn-line" href="/account/tickets/new?topic=reseller">پیام به پشتیبانی نمایندگی</Link></p>
        </section>
      )}
      {reseller.status === "approved" && (
        <section className="panel"><div className="rsp-h"><h2>آخرین سفارش‌ها</h2>{orders.length > 5 && <Link className="link" href="/account/orders">همه سفارش‌ها</Link>}</div>
          {recent.length ? <div className="ords">{recent.map((o) => <OrderRow key={o.code} order={o} />)}</div> : <p className="muted">هنوز سفارشی ثبت نکرده‌اید.</p>}
        </section>
      )}
    </div>
  );
}

function Report({ report }: { report: ResellerReport }) {
  const max = Math.max(1, ...report.months.map((m) => m.spent));
  return (
    <section className="panel"><h2>گزارش خرید و سود</h2>
      <div className="rsp-stats">{report.periods.map((x) => (
        <div key={x.label}><small className="muted">{PERIOD[x.label]}</small><b className="num">{fa(x.orders)} سفارش</b>
          <span>خرید: <span className="num">{money(x.spent)}</span> تومان</span>
          <span className="ok">سود شما: <span className="num">{money(x.saved)}</span> تومان</span></div>
      ))}</div>
      <div className="rsp-bars" aria-label="خرید شش ماه اخیر">{report.months.map((m) => (
        <div key={m.month} title={`${monthName(m.month)}: ${fa(m.orders)} سفارش، ${money(m.spent)} تومان`}>
          <i style={{ blockSize: `${Math.round((m.spent / max) * 100)}%` }} /><small>{monthName(m.month)}</small>
        </div>
      ))}</div>
      <p className="muted rsp-note">سود شما یعنی فاصله قیمت نمایندگی تا قیمت سایت، برای سفارش‌های پرداخت‌شده. اگر گران‌تر از قیمت سایت بفروشید، سود واقعی‌تان بیشتر است.</p>
    </section>
  );
}

function PriceList({ prices }: { prices: Record<string, number> }) {
  const { addLine, notify } = useStore();
  const [q, setQ] = useState("");
  const [shelf, setShelf] = useState<string>("all");
  const list = useMemo(() => priceList((k) => prices[k]), [prices]);
  const term = q.trim().toLowerCase();
  const shown = list.filter((s) => shelf === "all" || s.key === shelf).map((s) => ({
    ...s,
    brands: s.brands.map((b) => ({ ...b, rows: !term || b.name.toLowerCase().includes(term) ? b.rows : b.rows.filter((r) => `${r.p.name} ${r.label} ${r.way}`.toLowerCase().includes(term)) })).filter((b) => b.rows.length),
  })).filter((s) => s.brands.length);
  const shareText = list.flatMap((s) => s.brands.flatMap((b) => [`${b.name}`, ...b.rows.map((r) => `  ${r.version ? r.version + " · " : ""}${r.label}${r.way ? " · " + r.way : ""}: ${money(r.price)} تومان`), ""])).join("\n").trim();
  return (
    <section className="panel"><div className="rsp-h"><h2>قیمت‌های نمایندگی شما</h2><CopyButton value={shareText} label="کپی لیست قیمت سایت برای کانال" /></div>
      <p className="muted">روی هر محصول بزنید تا گزینه‌ها و قیمت شما باز شود. قیمت‌ها با نرخ روز به‌روز می‌شوند و «سود شما» با فرض فروش به قیمت سایت است.</p>
      <div className="rsp-tools">
        <div className="chips" role="group" aria-label="دسته">
          {[{ key: "all", title: "همه" }, ...list].map((s) => <button key={s.key} type="button" aria-pressed={shelf === s.key} className={shelf === s.key ? "on" : ""} onClick={() => setShelf(s.key)}>{s.title}</button>)}
        </div>
        <input className="inp rsp-q" type="search" placeholder="جست‌وجوی محصول" value={q} onChange={(e) => setQ(e.target.value)} aria-label="جست‌وجوی محصول" />
      </div>
      {!shown.length && <p className="muted">محصولی پیدا نشد.</p>}
      {shown.map((s) => (
        <div key={s.key} className="rsp-shelf">
          {shelf === "all" && <h3>{s.title}</h3>}
          {s.brands.map((b) => (
            <details key={b.id} className="rsp-b" open={!!term}>
              <summary><ProductLogo id={b.rows[0].p.id} size={40} /><span><b><bdi>{b.name}</bdi></b><small className="muted">{fa(b.rows.length)} گزینه · از {money(Math.min(...b.rows.map((r) => r.yours)))} تومان</small></span><span className="rsp-up ok">سود تا {money(b.maxProfit)}</span><Icon id="down" /></summary>
              <div className="rsp-tw"><table className="rs-t">
                <thead><tr><th scope="col">گزینه</th><th scope="col">قیمت سایت</th><th scope="col">قیمت شما</th><th scope="col">سود شما</th><th /></tr></thead>
                <tbody>{b.rows.map((r) => (
                  <tr key={r.key}>
                    <th scope="row">{r.version && <><bdi>{r.version}</bdi> · </>}{r.label}{r.way && <><br /><small className="muted">{r.way}</small></>}</th>
                    <td className="num" data-l="قیمت سایت">{money(r.price)}</td>
                    <td className="num ok" data-l="قیمت شما">{money(r.yours)}</td>
                    <td className="num" data-l="سود شما">{money(r.price - r.yours)}</td>
                    <td><button type="button" className="btn btn-line btn-sm" onClick={() => notify(addLine(r.sel) ? "به سبد اضافه شد" : "این مورد در سبد هست")}>افزودن</button></td>
                  </tr>
                ))}</tbody></table></div>
            </details>
          ))}
        </div>
      ))}
      <p className="rsp-act"><Link className="btn btn-dark" href="/checkout">تسویه حساب</Link></p>
    </section>
  );
}
