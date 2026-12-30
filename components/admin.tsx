"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DELIVERY, extrasLabel, optionLabel, productById, deliveryOf, ownAsk } from "@/lib/catalog";
import { STATUS_TITLE, type Order, type OrderStatus } from "@/lib/account";
import { fa, faDate, money } from "@/lib/format";
import { MAX_USD, partnerUnit, type ResellerRule } from "@/lib/reseller";
import { api, useAccount } from "./account";
import { BrandLogo, Icon } from "./brand";
import { StatusChip } from "./orders";
import { useStore } from "./store";

const NAV = [
  ["/admin", "خلاصه"],
  ["/admin/traffic", "آمار بازدید"],
  ["/admin/orders", "سفارش‌ها"],
  ["/admin/products", "محصولات"],
  ["/admin/pricing", "قیمت‌گذاری"],
  ["/admin/supplier", "تأمین‌کننده"],
  ["/admin/chat", "چت آنلاین"],
  ["/admin/reviews", "نظرات"],
  ["/admin/blog", "بلاگ"],
  ["/admin/tickets", "تیکت‌ها"],
  ["/admin/codes", "انبار کد"],
  ["/admin/resellers", "نماینده‌ها"],
  ["/admin/users", "کاربران"],
  ["/admin/discounts", "کد تخفیف"],
  ["/admin/referrals", "دعوت دوستان"],
  ["/admin/card", "کارت بانکی"],
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const { ready, user } = useAccount();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (ready && !user) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [ready, user, path, router]);
  if (!ready || !user) return <div className="wrap dash-wait" />;
  if (!user.isAdmin) {
    return (
      <div className="wrap co-empty">
        <h1>دسترسی نداری</h1>
        <p className="muted">این بخش فقط برای مدیران اک‌دراپ است.</p>
        <Link className="btn btn-paper" href="/account">داشبورد من <Icon id="arrow" className="arrow" /></Link>
      </div>
    );
  }
  const on = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  return (
    <div className="wrap dash adm">
      <aside className="dash-side">
        <div className="dash-me"><span className="dash-av">A</span><div><b>پنل مدیریت</b><small className="num muted">{fa(user.mobile)}</small></div></div>
        <nav aria-label="مدیریت">{NAV.map(([href, label]) => <Link key={href} href={href} className={on(href) ? "on" : ""}>{label}</Link>)}</nav>
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}

function useApi<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const load = useCallback(async () => { const r = await api<T>(path); if (!r.error) setData(r); return r; }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, setData, reload: load };
}

const lineText = (l: Order["lines"][number]) => {
  const p = productById(l.id);
  const x = extrasLabel(l);
  return `${p.name} • ${optionLabel(p, l.plan)} • ${deliveryOf(p, l.type).title}${x ? ` • ${x}` : ""}`;
};

// ----- Overview -----
type Stats = { today: number; todayCount: number; month: number; monthCount: number; open: number; pendingResellers: number; users: number; openTickets: number; openChats: number;
  lowStock: { productId: string; plan: string; free: number; waiting: number }[] };

export function AdminHome() {
  const { data: s } = useApi<Stats>("/api/admin/stats");
  const { data: q } = useApi<{ orders: Order[] }>("/api/admin/orders?status=open");
  return (
    <>
      <header className="dash-h"><h1>خلاصه</h1><p className="muted">فروش، کارهای باز و موجودی انبار.</p></header>
      <div className="adm-stats">
        <div><small>فروش امروز</small><b className="num">{s ? money(s.today) : "…"}</b><span className="muted">{s ? `${fa(s.todayCount)} سفارش` : ""}</span></div>
        <div><small>۳۰ روز اخیر</small><b className="num">{s ? money(s.month) : "…"}</b><span className="muted">{s ? `${fa(s.monthCount)} سفارش` : ""}</span></div>
        <Link href="/admin/orders?status=open"><small>منتظر فعال‌سازی</small><b className="num">{s ? fa(s.open) : "…"}</b><span className="muted">سفارش باز</span></Link>
        <Link href="/admin/tickets"><small>تیکت و چت بی‌پاسخ</small><b className={`num ${s?.openTickets || s?.openChats ? "warn" : ""}`}>{s ? fa(s.openTickets + s.openChats) : "…"}</b><span className="muted">{s ? `${fa(s.openChats)} چت • ${fa(s.pendingResellers)} نمایندگی` : ""}</span></Link>
      </div>
      {!!s?.lowStock.length && (
        <div className="dash-sec">
          <h2>انبار کد <Link className="link" href="/admin/codes">شارژ انبار</Link></h2>
          <ul className="adm-low">{s.lowStock.map((x) => {
            const p = productById(x.productId);
            return <li key={x.productId + x.plan}><BrandLogo id={p.id} size={18} /><span className="en">{p.name}</span><span>{optionLabel(p, x.plan)}</span>
              <span className={x.free ? "muted" : "warn"}>{fa(x.free)} کد مانده</span>{x.waiting > 0 && <span className="warn">{fa(x.waiting)} سفارش منتظر کد</span>}</li>;
          })}</ul>
        </div>
      )}
      <div className="dash-sec">
        <h2>کارهای باز</h2>
        {q?.orders.length ? <AdminOrderList orders={q.orders} /> : <p className="muted">{q ? "سفارش بازی نیست." : "…"}</p>}
      </div>
    </>
  );
}

// ----- Orders -----
function AdminOrderList({ orders }: { orders: Order[] }) {
  return (
    <div className="ord-list">
      {orders.map((o) => (
        <Link key={o.code} href={`/admin/orders/${o.code}`} className="ord-row">
          <span className="ord-logos">{o.lines.slice(0, 3).map((l, i) => <span className="mono" key={i}><BrandLogo id={l.id} size={18} /></span>)}</span>
          <span className="ord-t"><b className="en">{o.code}</b><small>{o.lines.map((l) => productById(l.id).name).join("، ")} • <span className="num">{fa(o.mobile)}</span>
            {o.invoice && <i className="ord-tag">فاکتور رسمی</i>}{o.payMethod === "crypto" && <i className="ord-tag">کریپتو</i>}</small></span>
          <span className="ord-d muted">{faDate(o.createdAt)}</span>
          <StatusChip order={o} />
          <span className="ord-p num">{money(o.total)}</span>
          <Icon id="arrow" className="arrow" />
        </Link>
      ))}
    </div>
  );
}

const FILTERS: [string, string][] = [["review", "تأیید واریز"], ["open", "باز"], ["", "همه"], ["active", "فعال‌شده"], ["pending", "در انتظار پرداخت"], ["canceled", "پرداخت نشده"], ["refunded", "بازپرداخت"]];

export function AdminOrders({ initialStatus = "review" }: { initialStatus?: string }) {
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const { data } = useApi<{ orders: Order[] }>(`/api/admin/orders?status=${status}&q=${encodeURIComponent(term)}`);
  return (
    <>
      <header className="dash-h"><h1>سفارش‌ها</h1><p className="muted">واریزهای کارت به کارت را تأیید کن، سفارش‌های باز را فعال کن یا اطلاعات تحویل را ثبت کن.</p></header>
      <div className="adm-bar">
        <div className="chips">{FILTERS.map(([k, t]) => <button key={k} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>{t}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); setTerm(q); }}><input className="adm-in ltr" placeholder="کد سفارش یا موبایل" value={q} onChange={(e) => setQ(e.target.value)} /></form>
      </div>
      {!data ? <p className="muted">…</p> : data.orders.length ? <AdminOrderList orders={data.orders} /> : <p className="muted">سفارشی پیدا نشد.</p>}
    </>
  );
}

const NEXT: Partial<Record<OrderStatus, [OrderStatus, string][]>> = {
  paid: [["activating", "شروع فعال‌سازی"], ["active", "فعال شد"]],
  activating: [["active", "فعال شد"]],
};

export function AdminOrder({ code }: { code: string }) {
  const { notify } = useStore();
  const { data, setData } = useApi<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(code)}`);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [taxId, setTaxId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const o = data?.order;
  if (!o) return <p className="muted">…</p>;

  const save = async (patch: { status?: OrderStatus; transfer?: { ok: boolean; reason?: string } }, msg: string) => {
    setBusy(true);
    const r = await api<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(code)}`, { method: "PATCH", body: { ...patch, secrets, note: note ?? undefined, taxId: taxId ?? undefined } });
    setBusy(false);
    if (r.order) { setData({ order: r.order }); setSecrets({}); setTaxId(null); notify(msg); } else notify("ذخیره نشد");
  };
  const dirty = Object.keys(secrets).length > 0 || note !== null || taxId !== null;

  return (
    <>
      <header className="dash-h adm-oh">
        <div><h1 className="en">{o.code}</h1><p className="muted">ثبت {faDate(o.createdAt)}{o.paidAt ? ` • پرداخت ${faDate(o.paidAt)}` : ""}{o.refId ? ` • کد پیگیری ${o.refId}` : ""}</p></div>
        <StatusChip order={o} />
      </header>
      {o.cancelRequestedAt && !["refunded", "canceled"].includes(o.status) && (
        <p className="adm-split warn">مشتری در {faDate(o.cancelRequestedAt)} قبل از تحویل انصراف داد و تحویل خودکار متوقف شد. مبلغ را برگردان (تیکتش باز است) و وضعیت را «بازگشت وجه» بگذار{o.status === "review" ? "؛ اگر واریز نرسیده، «لغو» بزن" : ""}. اگر نظرش عوض شد، دستی تحویل بده.</p>
      )}
      {o.transfer && (
        <div className={`adm-split ${o.status === "review" ? "warn" : ""}`}>
          <b>کارت به کارت: <span className="num">{money(o.total)}</span> تومان{o.transfer.last4 ? <> از کارت <span className="en sel" dir="ltr">****{o.transfer.last4}</span></> : null}{o.transfer.ref ? <> • پیگیری <span className="en sel">{o.transfer.ref}</span></> : null}{o.transfer.time ? <> • ساعت <span className="en">{o.transfer.time}</span></> : null}</b>
          {o.transfer.receipt && <a href={`/api/admin/receipt/${encodeURIComponent(o.code)}`} target="_blank" rel="noreferrer" className="adm-receipt"><img src={`/api/admin/receipt/${encodeURIComponent(o.code)}`} alt={`رسید ${o.code}`} loading="lazy" /><small>باز کردن رسید در اندازه کامل</small></a>}
          <small>ثبت مشتری {faDate(new Date(o.transfer.at).getTime())}{o.transfer.rejected ? ` • رد قبلی: ${o.transfer.rejected}` : ""}</small>
          {o.status === "review" && <>
            <small>قبل از تأیید، واریز دقیقاً همین مبلغ را در حساب بانکی ببین. با تأیید، سفارش پرداخت‌شده می‌شود و تحویل خودکار شروع می‌شود.</small>
            <div className="adm-actions">
              <button className="btn btn-paper" disabled={busy} onClick={() => { if (confirm(`واریز ${money(o.total)} تومان را در حساب دیدی؟`)) save({ transfer: { ok: true } }, "پرداخت تأیید شد"); }}>واریز را دیدم، تأیید</button>
              <input className="adm-in" placeholder="دلیل رد (به مشتری نمایش داده می‌شود)" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button className="btn btn-ghost" disabled={busy} onClick={() => save({ transfer: { ok: false, reason } }, "رد شد")}>رد</button>
            </div>
          </>}
        </div>
      )}
      <div className="adm-grid">
        <div className="dash-sec">
          <h2>اقلام</h2>
          <ul className="adm-lines">
            {o.lines.map((l) => (
              <li key={l.lineId}>
                <div className="adm-lh"><BrandLogo id={l.id} size={20} /><b>{lineText(l)}</b><span className="num">{money(l.price)}</span></div>
                {l.email && <p>{ownAsk(productById(l.id)).short}: <b className="en sel">{l.email}</b></p>}
                {l.username && <p>آیدی تلگرام: <b className="en sel">{l.username}</b></p>}
                {l.ip && <p>آی‌پی ثابت: <b>{extrasLabel({ ...l, seats: 1 })}</b> (مشخصات اتصال را در «اطلاعات تحویل» بنویس)</p>}
                {l.supplyRef && <p className={l.supplyRef.includes("ERR") ? "bad" : "muted"}>تأمین‌کننده: <span className="en sel">{l.supplyRef}</span></p>}
                {(l.type === "code" || l.type === "ready" || l.secret) && (
                  <div className="fld">
                    <label>{{ code: "کد / اطلاعات تحویل", number: "شماره تحویلی", ready: "اطلاعات ورود اکانت" }[l.type as "code"] ?? "اطلاعات تحویل"} (به مشتری نمایش داده می‌شود)</label>
                    <input className="ltr" value={secrets[l.lineId!] ?? l.secret ?? ""} placeholder={l.type === "code" ? "از انبار خودکار پر می‌شود" : ""}
                      onChange={(e) => setSecrets({ ...secrets, [l.lineId!]: e.target.value })} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="dash-sec adm-side">
          <h2>مشتری</h2>
          <p><span className="num">{fa(o.mobile)}</span></p>
          <dl className="co-totals">
            <div><dt>جمع</dt><dd className="num">{money(o.subtotal)}</dd></div>
            {o.discount > 0 && <div className="disc"><dt>تخفیف</dt><dd className="num">−{money(o.discount)}</dd></div>}
            {!!o.credit && <div className="disc"><dt>اعتبار حساب{["canceled", "refunded"].includes(o.status) ? " (برگشت خورد)" : ""}</dt><dd className="num">−{money(o.credit)}</dd></div>}
            <div className="tot"><dt>مبلغ</dt><dd><b className="num">{money(o.total)}</b> <small>تومان</small></dd></div>
          </dl>
          <p className="muted">روش پرداخت: {o.payMethod === "crypto" ? "ارز دیجیتال" : o.payMethod === "credit" ? "کامل با اعتبار حساب" : "کارت به کارت"}</p>
          {o.invoice && (
            <div className="adm-inv">
              <b>فاکتور رسمی</b>
              <small>{o.invoice.kind === "company" ? "حقوقی" : "حقیقی"}: {o.invoice.name} • {o.invoice.kind === "company" ? "شناسه ملی" : "کد ملی"} <span className="num sel">{o.invoice.nationalId}</span>{o.invoice.economicCode ? <> • کد اقتصادی <span className="num sel">{o.invoice.economicCode}</span></> : null} • کد پستی <span className="num">{o.invoice.postal}</span></small>
              <small>{o.invoice.address}</small>
              <div className="fld"><label htmlFor="adm-tax">شماره منحصربه‌فرد مالیاتی (بعد از ثبت در سامانه مؤدیان)</label>
                <input id="adm-tax" className="ltr" value={taxId ?? o.taxId ?? ""} onChange={(e) => setTaxId(e.target.value)} /></div>
              <a className="link" href={`/orders/${o.code}/invoice`} target="_blank" rel="noreferrer">دیدن و چاپ فاکتور</a>
            </div>
          )}
          <div className="fld"><label htmlFor="adm-note">یادداشت داخلی</label>
            <textarea id="adm-note" rows={3} value={note ?? o.adminNote ?? ""} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="adm-actions">
            {(NEXT[o.status] ?? []).map(([s, t]) => <button key={s} className="btn btn-paper" disabled={busy} onClick={() => save({ status: s }, STATUS_TITLE[s])}>{t}</button>)}
            {dirty && <button className="btn btn-ghost" disabled={busy} onClick={() => save({}, "ذخیره شد")}>ذخیره تغییرات</button>}
            {(o.status === "paid" || o.status === "activating" || o.status === "active") && (
              <button className="link adm-danger" disabled={busy} onClick={() => { if (confirm("وجه این سفارش برگشت داده شده؟ وضعیت به «بازگشت وجه» تغییر می‌کند.")) save({ status: "refunded" }, "ثبت شد"); }}>ثبت بازپرداخت</button>
            )}
          </div>
          <small className="muted">بازپرداخت را اول به کارت مشتری واریز کن، بعد اینجا ثبت کن.</small>
        </div>
      </div>
    </>
  );
}

// ----- Gift-code stock -----
type Stock = { productId: string; plan: string; free: number; total: number; waiting: number };

export function AdminCodes() {
  const { notify } = useStore();
  const { data, setData } = useApi<{ stock: Stock[] }>("/api/admin/codes");
  const [sel, setSel] = useState("");
  const [codes, setCodes] = useState("");
  const [busy, setBusy] = useState(false);
  const stock = data?.stock ?? [];
  const key = sel || (stock[0] ? `${stock[0].productId}|${stock[0].plan}` : "");
  const n = codes.split(/[\n,]+/).map((c) => c.trim()).filter(Boolean).length;
  const add = async () => {
    const [productId, plan] = key.split("|");
    setBusy(true);
    const r = await api<{ added: number; duplicates: number; stock: Stock[] }>("/api/admin/codes", { body: { productId, plan, codes } });
    setBusy(false);
    if (r.error) { notify("اضافه نشد"); return; }
    setData({ stock: r.stock }); setCodes("");
    notify(`${fa(r.added)} کد اضافه شد${r.duplicates ? `، ${fa(r.duplicates)} تکراری بود` : ""}`);
  };
  return (
    <>
      <header className="dash-h"><h1>انبار کد</h1><p className="muted">کدهای گیفت‌کارت را اینجا وارد کن. بعد از هر پرداخت، کد خودکار به مشتری تحویل می‌شود.</p></header>
      <div className="dash-sec">
        <div className="rs-table" role="table">
          <div className="rs-tr rs-th" role="row"><span>محصول</span><span>موجود</span><span>فروخته</span><span>منتظر کد</span></div>
          {stock.map((x) => { const p = productById(x.productId); return (
            <div className="rs-tr" role="row" key={x.productId + x.plan}>
              <span className="rs-p"><span className="mono"><BrandLogo id={p.id} size={18} /></span><b className="en">{p.name}</b><small className="muted">{optionLabel(p, x.plan)}</small></span>
              <span className={`num ${x.free < 3 ? "warn" : ""}`}>{fa(x.free)}</span><span className="num muted">{fa(x.total - x.free)}</span><span className={`num ${x.waiting ? "warn" : "muted"}`}>{fa(x.waiting)}</span>
            </div>); })}
        </div>
      </div>
      <form className="dash-sec adm-form" onSubmit={(e) => { e.preventDefault(); if (n) add(); }}>
        <h2>افزودن کد</h2>
        <div className="fld"><label htmlFor="ac-p">محصول و مبلغ</label>
          <select id="ac-p" value={key} onChange={(e) => setSel(e.target.value)}>
            {stock.map((x) => { const p = productById(x.productId); return <option key={x.productId + x.plan} value={`${x.productId}|${x.plan}`}>{p.name} • {optionLabel(p, x.plan)}</option>; })}
          </select></div>
        <div className="fld"><label htmlFor="ac-c">کدها (هر خط یک کد)</label>
          <textarea id="ac-c" className="ltr" rows={6} value={codes} onChange={(e) => setCodes(e.target.value)} placeholder={"XXXX-XXXX-XXXX-XXXX\nXXXX-XXXX-XXXX-XXXX"} /></div>
        <button className="btn btn-paper" disabled={busy || !n}>{n ? `افزودن ${fa(n)} کد` : "افزودن کد"}</button>
      </form>
    </>
  );
}

// ----- Resellers -----
type ResellerRow = { mobile: string; name: string; business: string; kind: string; link: string; volume: string; note: string; status: string; createdAt: number; orders: number; spent: number; saved: number; last: number | null };
type ResellerCfg = ResellerRule & { on: boolean; at?: string };
type PreviewRow = { key: string; name: string; label: string; price: number; cost: number | null; guaranteed: boolean };
type ResellersData = { resellers: ResellerRow[]; config: ResellerCfg; rate: number; preview: PreviewRow[] };
const enNum = (s: string) => Number(s.replace(/[٬,\s]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))));

export function AdminResellers() {
  const { notify } = useStore();
  const { data, reload } = useApi<ResellersData>("/api/admin/resellers");
  const decide = async (mobile: string, status: string) => {
    const r = await api("/api/admin/resellers", { method: "PATCH", body: { mobile, status } });
    if (r.error) notify("ذخیره نشد"); else { notify(status === "approved" ? "تأیید شد" : "رد شد"); reload(); }
  };
  const T: Record<string, string> = { pending: "در حال بررسی", approved: "تأیید شده", rejected: "رد شده" };
  const approved = data?.resellers.filter((r) => r.status === "approved") ?? [];
  return (
    <>
      <header className="dash-h"><h1>نماینده‌ها</h1><p className="muted">قانون قیمت نمایندگی، درخواست‌ها و خرید هر نماینده.</p></header>
      {data && <div className="sup-top">
        <div className="dash-sec sup-stat"><small className="muted">نماینده‌های فعال</small><b className="num">{fa(approved.length)}</b></div>
        <div className="dash-sec sup-stat"><small className="muted">خرید نماینده‌ها</small><b className="num">{money(approved.reduce((s, r) => s + r.spent, 0))}</b><small className="muted">{fa(approved.reduce((s, r) => s + r.orders, 0))} سفارش پرداخت‌شده</small></div>
        <div className="dash-sec sup-stat"><small className="muted">سود داده‌شده به نماینده‌ها</small><b className="num">{money(approved.reduce((s, r) => s + r.saved, 0))}</b><small className="muted">فاصله تا قیمت سایت</small></div>
      </div>}
      {data && <ResellerRuleForm data={data} onSaved={reload} />}
      <h2 style={{ margin: "24px 0 12px" }}>درخواست‌ها و نماینده‌ها</h2>
      {!data ? <p className="muted">…</p> : !data.resellers.length ? <p className="muted">درخواستی نیست.</p> : (
        <div className="adm-cards">{data.resellers.map((r) => (
          <div className="dash-sec adm-card" key={r.mobile}>
            <div className="adm-lh"><b>{r.business}</b><span className={`chip ${r.status === "approved" ? "s2" : r.status === "pending" ? "s1" : "sx"}`}><i />{T[r.status]}</span></div>
            <p className="muted">{r.name || "بی‌نام"} • <span className="num">{fa(r.mobile)}</span> • {faDate(r.createdAt, false)}</p>
            <p>{r.kind} • {r.volume}</p>
            {r.link && <p className="en sel">{r.link}</p>}
            {r.note && <p className="muted">{r.note}</p>}
            {r.status === "approved" && <p>{fa(r.orders)} سفارش • خرید {money(r.spent)} • سود نماینده {money(r.saved)}{r.last ? ` • آخرین خرید ${faDate(r.last, false)}` : ""}</p>}
            <div className="adm-actions">
              {r.status !== "approved" && <button className="btn btn-paper" onClick={() => decide(r.mobile, "approved")}>تأیید</button>}
              {r.status !== "rejected" && <button className="btn btn-ghost" onClick={() => { if (r.status !== "approved" || confirm(`نمایندگی «${r.business}» لغو شود؟ از سفارش بعدی قیمت سایت را می‌پردازد.`)) decide(r.mobile, "rejected"); }}>{r.status === "approved" ? "لغو نمایندگی" : "رد"}</button>}
            </div>
          </div>
        ))}</div>
      )}
    </>
  );
}

/** The reseller price rule: our profit per unit in dollars, the cost threshold between the two amounts, and whether it
 *  applies to real orders, with every option's reseller price under the rule as typed (before saving). */
function ResellerRuleForm({ data, onSaved }: { data: ResellersData; onSaved: () => void }) {
  const { notify } = useStore();
  const c = data.config;
  const [low, setLow] = useState(String(c.low)), [high, setHigh] = useState(String(c.high)), [threshold, setThreshold] = useState(String(c.threshold));
  const [on, setOn] = useState(c.on);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const rule: ResellerRule = { low: enNum(low), high: enNum(high), threshold: enNum(threshold) };
  const bad = !(rule.low > 0 && rule.low <= MAX_USD) || !(rule.high > 0 && rule.high <= MAX_USD) || !(rule.threshold >= 0);
  const changed = rule.low !== c.low || rule.high !== c.high || rule.threshold !== c.threshold || on !== c.on;
  const rows = useMemo(() => data.preview.map((r) => {
    const yours = bad ? null : partnerUnit(r.price, r.cost, rule, data.rate, r.guaranteed);
    return { ...r, yours, ours: yours !== null && r.cost !== null ? yours - r.cost : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [data, low, high, threshold, bad]);
  const list = rows.filter((r) => !q || `${r.name} ${r.label}`.toLowerCase().includes(q.toLowerCase()));
  const none = rows.filter((r) => r.yours === null).length;
  const save = async () => {
    if (bad || busy) return;
    if (on && !c.on && !confirm("قیمت نمایندگی برای همه نماینده‌های تأییدشده روی سفارش‌های واقعی فعال شود؟")) return;
    setBusy(true);
    const r = await api("/api/admin/resellers", { body: { ...rule, on } });
    setBusy(false);
    if (r.error) notify("ذخیره نشد: " + r.error); else { notify("قانون قیمت نمایندگی ذخیره شد"); onSaved(); }
  };
  return (
    <section className="dash-sec">
      <h2>قانون قیمت نمایندگی</h2>
      <p className="muted">قیمت نماینده = هزینه ما + سود ما. سود ما روی محصول‌های ارزان‌تر از آستانه «سود کم» است و بقیه «سود زیاد». محصولی که گارانتی مدت‌دار دارد (اکانت و اشتراک) همیشه «سود زیاد» دارد، چون یک جایگزینی سود چند فروش را می‌برد. اگر این مبلغ کمتر از یک‌چهارم سود محصول را برای نماینده بگذارد (مثل استارز ۵۰)، سود نصف می‌شود: نصف برای ما و نصف برای نماینده. دلار با نرخ تتر امروز ({money(data.rate)} تومان) حساب می‌شود. نماینده فقط قیمت نهایی خودش را می‌بیند.</p>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); save(); }} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
        <div className="fld"><label htmlFor="rr-l">سود کم (دلار)</label><input id="rr-l" className="ltr" inputMode="decimal" value={low} onChange={(e) => setLow(e.target.value)} /><small className="muted">≈ {bad ? "—" : money(Math.round(rule.low * data.rate))} تومان</small></div>
        <div className="fld"><label htmlFor="rr-h">سود زیاد (دلار)</label><input id="rr-h" className="ltr" inputMode="decimal" value={high} onChange={(e) => setHigh(e.target.value)} /><small className="muted">≈ {bad ? "—" : money(Math.round(rule.high * data.rate))} تومان</small></div>
        <div className="fld"><label htmlFor="rr-t">آستانه هزینه (تومان)</label><input id="rr-t" className="ltr" inputMode="numeric" value={threshold} onChange={(e) => setThreshold(e.target.value)} /><small className="muted">{bad ? "—" : money(rule.threshold)} تومان</small></div>
        <label className="ap-chk"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> روی سفارش‌های واقعی اعمال شود</label>
        <button className="btn btn-ink" disabled={bad || busy || !changed}>ذخیره</button>
      </form>
      {bad && <p className="bad">هر مقدار دلاری باید بیشتر از صفر و حداکثر {fa(MAX_USD)} باشد.</p>}
      <p className="muted">{c.on ? "الان فعال است." : "الان خاموش است: نماینده‌ها قیمت سایت را می‌پردازند."}{c.at ? ` آخرین تغییر ${faDate(new Date(c.at).getTime())}.` : ""}{none ? ` ${fa(none)} گزینه قیمت نمایندگی ندارد (هزینه نامعلوم یا سود خیلی کم) و با قیمت سایت فروخته می‌شود.` : ""}</p>
      <input className="adm-in sup-q" style={{ maxWidth: 260, margin: "8px 0" }} placeholder="جست‌وجو" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="sup-tbl-w"><table className="sup-tbl">
        <thead><tr><th>گزینه</th><th>هزینه</th><th>قیمت سایت</th><th>قیمت نماینده</th><th>سود ما</th><th>سود نماینده</th></tr></thead>
        <tbody>{list.map((r) => (
          <tr key={r.key}>
            <td><b>{r.name}</b><small className="muted">{r.label}{r.guaranteed ? " • گارانتی مدت‌دار" : ""}</small></td>
            <td className="num">{r.cost === null ? "—" : money(r.cost)}</td>
            <td className="num">{money(r.price)}</td>
            <td className="num">{r.yours === null ? <small className="muted">قیمت سایت</small> : <b>{money(r.yours)}</b>}</td>
            <td className="num">{r.ours === null ? "—" : money(r.ours)}</td>
            <td className="num">{r.yours === null ? "—" : money(r.price - r.yours)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

// ----- Users -----
type UserRow = { mobile: string; name: string; email: string; blocked: boolean; orders: number; spent: number; createdAt: number };

export function AdminUsers() {
  const { notify } = useStore();
  const [q, setQ] = useState(""), [term, setTerm] = useState("");
  const { data, reload } = useApi<{ users: UserRow[] }>(`/api/admin/users?q=${encodeURIComponent(term)}`);
  const toggle = async (u: UserRow) => {
    if (!u.blocked && !confirm(`حساب ${u.mobile} مسدود شود؟`)) return;
    await api("/api/admin/users", { method: "PATCH", body: { mobile: u.mobile, blocked: !u.blocked } });
    notify(u.blocked ? "آزاد شد" : "مسدود شد"); reload();
  };
  /** Customers who lost their password get a temporary one from support; they change it in their profile. */
  const reset = async (u: UserRow) => {
    const pw = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
    if (!confirm(`برای ${u.mobile} رمز موقت ساخته شود؟ همه نشست‌های فعلی‌اش بسته می‌شود.`)) return;
    const r = await api<{ ok: boolean }>("/api/admin/users", { method: "PATCH", body: { mobile: u.mobile, password: pw } });
    if (r.ok) prompt("رمز موقت را به مشتری بده (فقط همین یک بار نمایش داده می‌شود):", pw); else notify("انجام نشد");
  };
  return (
    <>
      <header className="dash-h"><h1>کاربران</h1><p className="muted">{data ? `${fa(data.users.length)} کاربر آخر` : ""}</p></header>
      <form className="adm-bar" onSubmit={(e) => { e.preventDefault(); setTerm(q); }}><input className="adm-in" placeholder="موبایل، نام یا ایمیل" value={q} onChange={(e) => setQ(e.target.value)} /></form>
      <div className="rs-table" role="table">
        <div className="rs-tr rs-th adm-ut" role="row"><span>کاربر</span><span>خرید</span><span>مجموع</span><span /></div>
        {data?.users.map((u) => (
          <div className="rs-tr adm-ut" role="row" key={u.mobile}>
            <span className="rs-p"><b>{u.name || "بی‌نام"}</b><small className="muted num">{fa(u.mobile)}{u.email ? ` • ${u.email}` : ""}</small></span>
            <span className="num">{fa(u.orders)}</span><span className="num">{money(u.spent)}</span>
            <span><button className="link" onClick={() => reset(u)}>رمز موقت</button> <button className={`link ${u.blocked ? "" : "adm-danger"}`} onClick={() => toggle(u)}>{u.blocked ? "رفع مسدودی" : "مسدود"}</button></span>
          </div>
        ))}
      </div>
    </>
  );
}

// ----- Discounts -----
type Discount = { code: string; rate: number; active: boolean; uses: number; maxUses: number | null };

export function AdminDiscounts() {
  const { notify } = useStore();
  const { data, setData } = useApi<{ discounts: Discount[] }>("/api/admin/discounts");
  const [code, setCode] = useState(""), [pct, setPct] = useState("10"), [max, setMax] = useState("");
  const send = async (b: object, msg: string) => {
    const r = await api<{ discounts: Discount[] }>("/api/admin/discounts", { body: b });
    if (r.discounts) { setData({ discounts: r.discounts }); notify(msg); return true; }
    notify("کد باید ۳ تا ۲۴ حرف انگلیسی یا عدد باشد و درصد بین ۱ تا ۱۰۰"); return false;
  };
  return (
    <>
      <header className="dash-h"><h1>کد تخفیف</h1><p className="muted">کد بساز، سقف استفاده بگذار یا غیرفعالش کن.</p></header>
      <form className="dash-sec adm-form adm-row" onSubmit={async (e) => { e.preventDefault(); if (await send({ code, percent: Number(pct), maxUses: max ? Number(max) : null }, "ذخیره شد")) { setCode(""); setMax(""); } }}>
        <div className="fld"><label htmlFor="ad-c">کد</label><input id="ad-c" className="ltr" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="YALDA" /></div>
        <div className="fld"><label htmlFor="ad-p">درصد</label><input id="ad-p" className="ltr" inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} /></div>
        <div className="fld"><label htmlFor="ad-m">سقف استفاده (اختیاری)</label><input id="ad-m" className="ltr" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="بدون سقف" /></div>
        <button className="btn btn-paper">ساخت کد</button>
      </form>
      <div className="rs-table" role="table">
        <div className="rs-tr rs-th" role="row"><span>کد</span><span>تخفیف</span><span>استفاده</span><span /></div>
        {data?.discounts.map((d) => (
          <div className={`rs-tr ${d.active ? "" : "adm-off"}`} role="row" key={d.code}>
            <span className="en">{d.code}</span><span className="num">{fa(Math.round(d.rate * 100))}٪</span>
            <span className="num">{fa(d.uses)}{d.maxUses ? ` از ${fa(d.maxUses)}` : ""}</span>
            <span><button className="link" onClick={() => send({ code: d.code, active: !d.active }, d.active ? "غیرفعال شد" : "فعال شد")}>{d.active ? "غیرفعال کن" : "فعال کن"}</button></span>
          </div>
        ))}
      </div>
    </>
  );
}
