"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { productById, variantsOf } from "@/lib/catalog";
import type { Order } from "@/lib/account";
import { productHref } from "@/lib/content";
import { fa, faDate } from "@/lib/format";
import { api, useAccount } from "./account";
import { BrandLogo, Icon } from "./brand";
import { ProductLogo } from "./ui";
import { useStore } from "./store";

type Review = { id: number; productId: string; name: string; rating: number; body: string; verified: boolean; reply: string; at: number; status: string; mobile?: string };
type Data = { reviews: Review[]; count: number; avg: number; dist: Record<number, number>; mine: Review | null };

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" style={{ "--s": `${size}px`, "--v": `${(value / 5) * 100}%` } as React.CSSProperties} aria-label={`${fa(value)} از ۵`} role="img">
      <span>★★★★★</span><span aria-hidden="true">★★★★★</span>
    </span>
  );
}

/** Reviews section on a product page: summary, list, and a form for signed-in customers. */
export function Reviews({ productId, name }: { productId: string; name: string }) {
  const { user } = useAccount();
  const { notify } = useStore();
  const path = usePathname();
  const [d, setD] = useState<Data | null>(null);
  const [rating, setRating] = useState(5);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => { const r = await api<Data>(`/api/reviews?p=${productId}`); if (r.reviews) setD(r); }, [productId]);
  useEffect(() => { load(); }, [load, user?.mobile]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 5) { notify("لطفاً چند کلمه درباره تجربه خود بنویسید."); return; }
    setBusy(true);
    const r = await api("/api/reviews", { body: { product: productId, rating, body: text } });
    setBusy(false);
    if (r.error) { notify("نظر ثبت نشد. دوباره تلاش کنید."); return; }
    setSent(true); setText(""); load();
  };

  const count = d?.count ?? 0;
  if (!d) return null;
  return (
    <section id="reviews" className="rv2" aria-labelledby="s-rv">
      <h2 id="s-rv">نظر خریداران</h2>
      {count > 0 ? (
        <div className="rv2-s"><b className="num">{fa(d.avg)}</b><div><Stars value={d.avg} size={20} /><small className="muted">از {fa(count)} نظر</small></div></div>
      ) : <p className="muted">هنوز نظری برای این محصول ثبت نشده است.</p>}
      {count > 0 && <ol className="rv2-l">{d.reviews.map((r) => (
        <li key={r.id}>
          <div className="rv2-h"><b>{r.name}</b>{r.verified && <span className="bdg brand"><Icon id="check" />خرید تأییدشده</span>}<Stars value={r.rating} /></div>
          <small className="muted">{faDate(r.at, false)}{r.productId !== productId ? <>، <bdi className="en">{productById(r.productId).name}</bdi></> : null}</small>
          <p>{r.body}</p>
          {r.reply && <div className="rv2-r"><b>پاسخ اک‌دراپ</b><p>{r.reply}</p></div>}
        </li>
      ))}</ol>}
      {sent ? <p className="note ok" role="status"><Icon id="check" />نظر شما ثبت شد و پس از بررسی منتشر می‌شود.</p>
        : !user ? <Link className="btn btn-line btn-sm" href={`/login?next=${encodeURIComponent(path + "#reviews")}`}>برای ثبت نظر وارد شوید</Link>
        : !writing ? <button type="button" className="btn btn-line btn-sm" onClick={() => setWriting(true)}>{d.mine ? `ویرایش نظر من (${d.mine.status === "approved" ? "منتشرشده" : "در انتظار بررسی"})` : `ثبت نظر درباره ${name}`}</button>
        : (
          <form className="rv2-f" onSubmit={submit}>
            <RatePicker value={rating} onChange={setRating} name="rating" />
            <div className="fld"><label htmlFor="rv-t">نظر شما درباره {name}</label><textarea id="rv-t" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1200} /></div>
            <button className="btn btn-dark btn-sm" data-busy={busy} disabled={busy}>ثبت نظر</button>
          </form>
        )}
    </section>
  );
}

/** Star picker shared by the review forms. */
function RatePicker({ value, onChange, name }: { value: number; onChange: (n: number) => void; name: string }) {
  return (
    <fieldset><legend className="lbl">امتیاز شما</legend>
      <div className="rv2-rate">{[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={value >= n ? "on" : ""}><input type="radio" name={name} className="sr" checked={value === n} onChange={() => onChange(n)} /><span aria-hidden="true">★</span><span className="sr">{fa(n)} از ۵</span></label>
      ))}</div></fieldset>
  );
}

/** One product of a delivered order: the buyer's review if they wrote one, else a short form. */
function OrderReviewItem({ id }: { id: string }) {
  const { notify } = useStore();
  const p = productById(id);
  const [mine, setMine] = useState<Review | null | undefined>(undefined);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Data>(`/api/reviews?p=${id}`).then((r) => setMine(r.reviews ? r.mine : null)); }, [id]);
  if (mine === undefined) return <li className="orv-i" aria-busy="true"><ProductLogo id={id} size={40} /><b><bdi>{p.name}</bdi></b></li>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 5) { notify("لطفاً چند کلمه درباره تجربه خود بنویسید."); return; }
    setBusy(true);
    const r = await api<{ review: Review }>("/api/reviews", { body: { product: id, rating, body: text } });
    setBusy(false);
    if (!r.review) { notify("نظر ثبت نشد. دوباره تلاش کنید."); return; }
    setMine(r.review);
  };
  return (
    <li className="orv-i">
      <div className="orv-h"><ProductLogo id={id} size={40} /><b><bdi>{p.name}</bdi></b>{mine && <Stars value={mine.rating} size={14} />}</div>
      {mine ? (
        <p className="note ok" role="status"><Icon id="check" /><span>{mine.status === "approved" ? <>نظر شما با برچسب «خرید تأییدشده» در <Link className="link" href={`${productHref(p)}#reviews`}>صفحه محصول</Link> منتشر شده است.</> : "نظر شما ثبت شد و پس از بررسی با برچسب «خرید تأییدشده» منتشر می‌شود."}</span></p>
      ) : (
        <form className="rv2-f" onSubmit={submit}>
          <RatePicker value={rating} onChange={setRating} name={`orv-${id}`} />
          <div className="fld"><label htmlFor={`orv-t-${id}`}>تجربه شما از {p.name}</label><textarea id={`orv-t-${id}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1200} placeholder="مثلاً تحویل چقدر طول کشید و الان درست کار می‌کند؟" /></div>
          <button className="btn btn-dark btn-sm" data-busy={busy} disabled={busy}>ثبت نظر</button>
        </form>
      )}
    </li>
  );
}

/**
 * On a delivered order's page: asks the buyer what they think of each product they received. Saved reviews are verified
 * purchases and appear on the product page after the admin approves them. The Telegram reminder links to #review.
 */
export function OrderReviews({ order }: { order: Order }) {
  // One form per product family: a review covers all versions (ChatGPT Go, Plus and Pro share one list).
  const ids = [...new Map(order.lines.map((l) => [variantsOf(productById(l.id))[0]?.id ?? l.id, l.id])).values()];
  useEffect(() => {
    if (window.location.hash !== "#review") return;
    const t = setTimeout(() => document.getElementById("review")?.scrollIntoView({ block: "start" }), 400);
    return () => clearTimeout(t);
  }, []);
  if (order.status !== "active" || order.cancelRequestedAt) return null;
  return (
    <section id="review" className="panel orv" aria-labelledby="orv-h">
      <h2 id="orv-h">تجربه‌تان را بنویسید</h2>
      <p className="muted">نظر شما با برچسب «خرید تأییدشده» کنار محصول منتشر می‌شود و به خریدار بعدی کمک می‌کند. فقط نام کوچک و حرف اول نام خانوادگی شما نمایش داده می‌شود. اگر چیزی درست کار نمی‌کند، به‌جای نظر <Link className="link" href={`/account/tickets/new?topic=order&order=${order.code}`}>تیکت بزنید</Link> تا همین حالا رسیدگی شود.</p>
      <ul>{ids.map((id) => <OrderReviewItem key={id} id={id} />)}</ul>
    </section>
  );
}

/** Home page: the newest reviews from verified buyers (lib/server/reviews.ts › recentReviews), never typed in by hand. */
export function RecentReviews({ data }: { data: { count: number; avg: number; reviews: Review[] } }) {
  return (
    <section className="sec rv-home" aria-labelledby="rvh-h">
      <div className="sec-h"><div><h2 id="rvh-h">نظر خریداران</h2><p>میانگین <span className="num">{fa(data.avg)}</span> از ۵، از {fa(data.count)} نظر با خرید تأییدشده</p></div></div>
      <ul className="rvh-l">{data.reviews.map((r) => {
        const p = productById(r.productId);
        return (
          <li key={r.id}>
            <div className="rv2-h"><Stars value={r.rating} size={14} /><span className="bdg brand"><Icon id="check" />خرید تأییدشده</span></div>
            <p>{r.body}</p>
            <small className="muted"><b>{r.name}</b>، {p ? <Link className="link" href={`${productHref(p)}#reviews`}><bdi className="en">{p.name}</bdi></Link> : null}، {faDate(r.at, false)}</small>
          </li>
        );
      })}</ul>
    </section>
  );
}

// ----- Admin moderation -----
export function AdminReviews() {
  const { notify } = useStore();
  const [status, setStatus] = useState("pending");
  const [list, setList] = useState<Review[] | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const load = useCallback(async () => { const r = await api<{ reviews: Review[] }>(`/api/admin/reviews?status=${status}`); if (r.reviews) setList(r.reviews); }, [status]);
  useEffect(() => { load(); }, [load]);
  const act = async (id: number, patch: object, msg: string) => { await api("/api/admin/reviews", { body: { id, ...patch } }); notify(msg); load(); };
  const T: Record<string, string> = { pending: "در انتظار", approved: "منتشرشده", rejected: "ردشده", all: "همه" };
  return (
    <>
      <header className="dash-h"><h1>نظرات</h1><p className="muted">نظرها بعد از تأیید روی صفحه محصول نمایش داده می‌شوند.</p></header>
      <div className="ap-cats" style={{ marginBottom: 18 }}>{Object.keys(T).map((k) => <button key={k} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>{T[k]}</button>)}</div>
      {!list ? <p className="muted">…</p> : !list.length ? <p className="muted">موردی نیست.</p> : (
        <div className="adm-cards">{list.map((r) => {
          const p = productById(r.productId);
          return (
            <div key={r.id} className="dash-sec adm-card">
              <div className="adm-lh"><span className="mono"><BrandLogo id={r.productId} size={16} /></span><b className="en">{p?.name ?? r.productId}</b><Stars value={r.rating} size={13} /></div>
              <small className="muted">{r.name} • <span className="num">{fa(r.mobile ?? "")}</span> • {faDate(r.at, false)}{r.verified ? " • خریدار" : ""} • {T[r.status]}</small>
              <p>{r.body}</p>
              <textarea className="adm-in" rows={2} placeholder="پاسخ عمومی (اختیاری)" defaultValue={r.reply} onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })} style={{ height: "auto", padding: 10 }} />
              <div className="adm-actions">
                {r.status !== "approved" && <button className="btn btn-paper" onClick={() => act(r.id, { status: "approved", reply: replies[r.id] }, "منتشر شد")}>تأیید و انتشار</button>}
                {r.status !== "rejected" && <button className="btn btn-ghost" onClick={() => act(r.id, { status: "rejected" }, "رد شد")}>رد</button>}
                {replies[r.id] !== undefined && r.status === "approved" && <button className="link" onClick={() => act(r.id, { reply: replies[r.id] }, "پاسخ ذخیره شد")}>ذخیره پاسخ</button>}
              </div>
            </div>
          );
        })}</div>
      )}
    </>
  );
}
