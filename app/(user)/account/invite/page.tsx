"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, useAccount } from "@/components/account";
import { Icon } from "@/components/brand";
import { useStore } from "@/components/store";
import { fa, faDate, money } from "@/lib/format";
import { rewardText, type CreditItem, type Invitee, type ReferralView } from "@/lib/referral";

const STATE: Record<Invitee["state"], [string, string]> = {
  joined: ["حساب ساخت", ""],
  ordered: ["سفارش داد، منتظر تحویل", "info"],
  waiting: ["تحویل گرفت، پاداش در راه", "warn"],
  rewarded: ["پاداش گرفتید", "ok"],
};

const ITEM: Record<CreditItem["kind"], string> = {
  referral: "پاداش دعوت", adjust: "اعتبار از پشتیبانی", order: "خرید با اعتبار", held: "رزرو برای سفارش در انتظار پرداخت", returned: "برگشت اعتبار سفارش لغوشده",
};

export default function InvitePage() {
  const { reload } = useAccount();
  const { notify } = useStore();
  const [v, setV] = useState<ReferralView | null | undefined>(undefined);
  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setOrigin(location.origin);
    setCanShare(typeof navigator.share === "function");
    api<ReferralView>("/api/referral").then((r) => { setV(r.error ? null : r); if (!r.error) reload(); });
  }, [reload]);

  if (v === undefined) return <div className="co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;
  if (v === null) return <p className="note bad"><Icon id="alert" /><span>اطلاعات دعوت بارگیری نشد. لطفاً صفحه را دوباره باز کنید.</span></p>;

  const link = `${origin}/?ref=${v.code}`;
  const c = v.config;
  const message = `من از اک‌دراپ اشتراک هوش مصنوعی و نرم‌افزار می‌خرم. با این لینک حساب بساز:\n${link}`;
  const copy = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); notify(msg); } catch { notify("کپی نشد؛ لینک را انتخاب و کپی کنید."); }
  };
  const share = async () => { try { await navigator.share({ title: "اک‌دراپ", text: message }); } catch { /* closed by the user */ } };
  const rules = [
    c.minOrder > 0 ? `اولین خرید دوستتان دست‌کم ${money(c.minOrder)} تومان باشد.` : null,
    c.holdDays > 0 ? `پاداش ${fa(c.holdDays)} روز پس از تحویل سفارش دوستتان، اگر لغو یا مرجوع نشده باشد، به حسابتان اضافه می‌شود.` : "پاداش همان لحظه‌ای که سفارش دوستتان تحویل شود، به حسابتان اضافه می‌شود.",
    "فقط حساب‌هایی که با لینک شما تازه ساخته شوند حساب می‌شوند؛ دعوت از حساب خودتان پاداشی ندارد.",
    "اعتبار در تسویه حساب از مبلغ خرید کم می‌شود و قابل برداشت نقدی نیست.",
  ].filter(Boolean) as string[];

  return (
    <>
      <header className="pg-h"><h1>دعوت از دوستان</h1>
        <p>{v.on ? <>لینک خودتان را برای دوستانتان بفرستید. وقتی دوستتان اولین خریدش را تحویل گرفت، <b>{rewardText(c)}</b> اعتبار خرید هدیه می‌گیرید.</> : "برنامه دعوت از دوستان به‌زودی فعال می‌شود."}</p></header>

      <dl className="inv-stats">
        <div className="on"><dt>اعتبار قابل استفاده</dt><dd><b className="num">{money(v.balance)}</b> <small>تومان</small></dd></div>
        <div><dt>دوستان دعوت‌شده</dt><dd><b className="num">{fa(v.invitees.length)}</b></dd></div>
        <div><dt>پاداش گرفته‌اید</dt><dd><b className="num">{money(v.earned)}</b> <small>تومان</small></dd></div>
      </dl>
      {v.balance > 0 && <p className="note ok"><Icon id="coin" /><span>اعتبارتان در تسویه حساب خودکار از مبلغ خرید کم می‌شود. <Link className="link" href="/services">خرید کنید</Link></span></p>}

      {v.on && (
        <section className="panel inv-link">
          <h2>لینک دعوت شما</h2>
          <div className="inv-url">
            <input className="ltr" readOnly value={link} aria-label="لینک دعوت" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-main" onClick={() => copy(link, "لینک کپی شد.")}><Icon id="copy" />کپی لینک</button>
          </div>
          <div className="acts">
            {canShare && <button type="button" className="btn btn-sm btn-dark" onClick={share}>ارسال برای دوستان</button>}
            <a className="btn btn-sm btn-line" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("اشتراک هوش مصنوعی و نرم‌افزار از اک‌دراپ")}`} target="_blank" rel="noreferrer">تلگرام</a>
            <a className="btn btn-sm btn-line" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">واتس‌اپ</a>
            <button type="button" className="btn btn-sm btn-line" onClick={() => copy(message, "متن دعوت کپی شد.")}>کپی متن دعوت</button>
          </div>
          <small className="muted">کد دعوت شما: <bdi className="en sel">{v.code}</bdi></small>
        </section>
      )}

      {v.on && (
        <section>
          <div className="sec-h"><h2>چطور کار می‌کند</h2></div>
          <ol className="inv-how">
            <li><b>لینک را بفرستید</b><small>در تلگرام، واتس‌اپ یا هر جای دیگر.</small></li>
            <li><b>دوستتان حساب می‌سازد و خرید می‌کند</b><small>با همان لینک، تا ۳۰ روز پس از باز کردنش.</small></li>
            <li><b>شما اعتبار می‌گیرید</b><small>{rewardText(c)}، پس از تحویل اولین سفارش دوستتان.</small></li>
          </ol>
        </section>
      )}

      <section>
        <div className="sec-h"><h2>دوستان شما</h2></div>
        {v.invitees.length ? (
          <ul className="inv-list">{v.invitees.map((f, i) => {
            const [label, tone] = STATE[f.state];
            return (
              <li key={i}>
                <span><b className="num" dir="ltr">{fa(f.mobile)}</b><small>عضویت {faDate(f.joinedAt, false)}{f.state === "waiting" && f.readyAt ? ` • پاداش از ${faDate(f.readyAt, false)}` : ""}</small></span>
                <span className={`bdg ${tone}`}>{label}</span>
                {f.reward ? <b className="num inv-plus">+{money(f.reward)}</b> : <span />}
              </li>
            );
          })}</ul>
        ) : <p className="muted">{v.on ? "هنوز کسی با لینک شما حساب نساخته است." : "هنوز دوستی دعوت نکرده‌اید."}</p>}
      </section>

      {v.history.length > 0 && (
        <section>
          <div className="sec-h"><h2>گردش اعتبار</h2></div>
          <ul className="inv-list">{v.history.map((h, i) => (
            <li key={i}>
              <span><b>{h.kind === "adjust" && h.amount < 0 ? "کسر اعتبار از سوی پشتیبانی" : ITEM[h.kind]}</b><small>{faDate(h.at)}{h.ref ? <> • سفارش <Link className="link en" href={`/orders/${h.ref}`}>{h.ref}</Link></> : null}{h.note ? ` • ${fa(h.note)}` : ""}</small></span>
              <span />
              <b className={`num ${h.amount > 0 ? "inv-plus" : ""}`} dir="ltr">{h.amount > 0 ? "+" : "−"}{money(Math.abs(h.amount))}</b>
            </li>
          ))}</ul>
        </section>
      )}

      {v.on && (
        <section className="panel">
          <h2>شرایط</h2>
          <ul className="inv-rules">{rules.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      )}
    </>
  );
}
