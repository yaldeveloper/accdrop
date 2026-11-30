"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DELIVERY, STATIC_IP, extrasLabel, ipPrice, linePrice, optionLabel, productById, deliveryOf, ownAsk, validOwn } from "@/lib/catalog";
import { emailTypo, normalizeUsername, validUsername } from "@/lib/account";
import { fa, money } from "@/lib/format";
import { BrandLogo, Dots, Icon } from "@/components/brand";
import { LoginFlow } from "@/components/login";
import { api, useAccount } from "@/components/account";
import { lineKey, useStore } from "@/components/store";
import { EMPTY_LEGAL, LegalForm, useLegal } from "@/components/legal";
import { type LegalInfo, type PayMethod } from "@/lib/billing";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { comboById } from "@/lib/combos";

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, removeLine, removeLines, updateLine, notify } = useStore();
  const { ready, user, placeOrder, pay: payOptions } = useAccount();
  const [emails, setEmails] = useState<Record<number, string>>({});
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState("");
  const [rate, setRate] = useState(0);
  const [agree, setAgree] = useState(true);
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState<PayMethod>("card");
  /** Official invoice («فاکتور رسمی»): buyer's legal details, prefilled from the profile. */
  const [wantInvoice, setWantInvoice] = useState(false);
  const saved = useLegal(!!user);
  const [legal, setLegal] = useState<LegalInfo>(EMPTY_LEGAL);
  const [badLegal, setBadLegal] = useState<keyof LegalInfo | "">("");
  useEffect(() => { if (saved) setLegal(saved); }, [saved]);
  const [usdt, setUsdt] = useState(0);
  useEffect(() => { if (method === "crypto" && !usdt) api<{ rate: number }>("/api/rate").then((r) => r.rate && setUsdt(r.rate)); }, [method, usdt]);
  const [bad, setBad] = useState<number[]>([]);
  /** Lines whose email looked like a typo and the customer said it is right. */
  const [typoOk, setTypoOk] = useState<number[]>([]);
  const typoOf = (i: number, own: boolean) => (own && !typoOk.includes(i) ? emailTypo(emails[i] ?? "") : null);
  // Keep the login form mounted until it finishes (it may still ask a new user for their name).
  const [inFlow, setInFlow] = useState(false);
  useEffect(() => { if (ready && !user) setInFlow(true); }, [ready, user]);
  /** «ادامه خرید» on a product page sends ?only=<line>: pay for that line alone and leave the rest of the cart for later. */
  const [only, setOnly] = useState<string | null>(null);
  useEffect(() => { setOnly(new URLSearchParams(location.search).get("only")); }, []);
  const indexed = cart.map((l, i) => ({ l, i }));
  // A line of a combo pack is paid together with the rest of its pack (the pack price needs every item).
  const packs = new Set(indexed.filter(({ l }) => lineKey(l) === only && l.combo).map(({ l }) => l.combo));
  const focused = only ? indexed.filter(({ l }) => lineKey(l) === only || (l.combo && packs.has(l.combo))) : [];
  const rows = focused.length ? focused : indexed;
  const others = cart.length - rows.length;
  const payAll = () => { setOnly(null); history.replaceState(null, "", "/checkout"); };
  /** Pay was pressed before signing in: continue to the gateway as soon as sign-in finishes. */
  const [wantPay, setWantPay] = useState(false);

  // Prefill activation emails from the profile.
  useEffect(() => {
    if (!user?.email) return;
    setEmails((e) => Object.fromEntries(cart.map((l, i) => [i, e[i] ?? (l.type === "own" && !productById(l.id).ask ? user.email : "")])));
  }, [user?.email, cart]);

  // Line prices already carry the combo pack discount; discount codes apply only to lines outside a pack.
  const subtotal = rows.reduce((s, { l }) => s + l.price, 0);
  const packSave = rows.reduce((s, { l }) => s + (l.combo ? linePrice(l) - l.price : 0), 0);
  const discount = Math.round((rows.reduce((s, { l }) => s + (l.combo ? 0 : l.price), 0) * rate) / 1000) * 1000;
  const total = subtotal - discount;
  const due = total;

  const apply = async () => {
    const c = code.trim().toUpperCase();
    if (!c) return;
    const r = await api<{ rate: number }>(`/api/discount?code=${encodeURIComponent(c)}`);
    if (r.rate) { setApplied(c); setRate(r.rate); notify(`کد ${c} اعمال شد`); } else { setApplied(""); setRate(0); notify("این کد معتبر نیست"); }
  };

  const pay = async () => {
    const ok = (id: string, t: string, v: string) => (t === "own" ? validOwn(productById(id), v) : t === "username" ? validUsername(v) : true);
    const missing = rows.map(({ l, i }) => (!ok(l.id, l.type, emails[i] ?? "") ? i : -1)).filter((i) => i >= 0);
    if (missing.length) {
      setBad(missing);
      notify(cart[missing[0]]?.type === "username" ? "یوزرنیم تلگرام را درست وارد کن" : "ایمیل اکانت را درست وارد کن");
      document.getElementById(`co-em-${missing[0]}`)?.focus();
      return;
    }
    const typo = rows.find(({ l, i }) => l.type === "own" && typoOf(i, !productById(l.id).ask));
    if (typo) {
      setBad([typo.i]);
      notify("ایمیل را یک بار دیگر چک کن؛ اشتراک روی همین ایمیل فعال می‌شود");
      document.getElementById(`co-em-${typo.i}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!agree) { notify("قوانین را بپذیر"); return; }
    if (!user || inFlow) {
      // Sign-in is the last step: ask for the mobile number now, then go straight on to the gateway.
      setWantPay(true);
      notify("برای پرداخت، شماره موبایلت را وارد کن");
      document.getElementById("co-account")?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => document.getElementById("lg-m")?.focus(), 350);
      return;
    }
    setPaying(true);
    const r = await placeOrder(rows.map(({ l, i }) => ({ id: l.id, plan: l.plan, type: l.type,
      email: l.type === "own" ? emails[i]?.trim() : undefined,
      username: l.type === "username" ? normalizeUsername(emails[i] ?? "") : undefined,
      seats: l.seats, ip: l.ip, combo: l.combo })), applied, method, wantInvoice ? legal : null);
    if ("error" in r) {
      setPaying(false);
      if (r.error === "bad_legal") {
        setBadLegal((r.field as keyof LegalInfo) ?? "name");
        notify("اطلاعات فاکتور رسمی را کامل کن");
        document.getElementById(`leg-${r.field ?? "name"}`)?.focus();
        return;
      }
      if (r.index !== undefined && (r.error === "bad_email" || r.error === "bad_username")) { setBad([r.index]); document.getElementById(`co-em-${r.index}`)?.focus(); }
      notify(r.error === "crypto_unavailable" ? "پرداخت با ارز دیجیتال فعلاً فعال نیست؛ کارت به کارت را انتخاب کن." : r.error === "rate_unavailable" ? "نرخ تتر همین الان در دسترس نیست؛ چند دقیقه دیگر دوباره امتحان کن." : r.error === "card_unavailable" ? "پرداخت کارت به کارت هنوز راه‌اندازی نشده؛ به پشتیبانی پیام بده."
        : r.error === "bad_item" ? "یکی از اقلام سبد دیگر موجود نیست. حذفش کن و دوباره امتحان کن." : r.error === "number_unavailable" ? "شماره این کشور همین الان تمام شد. از صفحه شماره مجازی کشور دیگری انتخاب کن." : r.error === "out_of_stock" ? "موجودی یکی از اقلام سبد همین الان تمام شد. حذفش کن یا کمی بعد دوباره امتحان کن." : r.error === "unauthorized" ? "اول وارد حسابت شو" : "ثبت سفارش انجام نشد. دوباره امتحان کن.");
      return;
    }
    removeLines(rows.map(({ i }) => i));
    if (r.payUrl.startsWith("/")) router.push(r.payUrl); else window.location.href = r.payUrl;
  };

  useEffect(() => {
    if (!wantPay || !user || inFlow) return;
    setWantPay(false);
    pay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantPay, user, inFlow]);

  if (!cart.length && !paying) {
    return (
      <div className="wrap co-empty">
        <Dots size={8} />
        <h1>سبد خرید خالی است</h1>
        <p className="muted">یک ابزار انتخاب کن تا اینجا برگردیم.</p>
        <Link className="btn btn-paper" href="/services">دیدن همه سرویس‌ها <Icon id="arrow" className="arrow" /></Link>
      </div>
    );
  }

  const signedIn = !!user && !inFlow;
  const hasIp = rows.some(({ l }) => ipPrice(productById(l.id), l.plan) > 0);
  const n = (k: number) => fa(k);
  return (
    <div className="wrap co">
      <nav className="crumbs" aria-label="مسیر"><Link href="/">اک‌دراپ</Link><span>/</span><span>تسویه حساب</span></nav>
      <h1 className="co-h">تسویه حساب</h1>
      <div className="co-g">
        <div className="co-steps">
          {others > 0 && (
            <p className="co-only"><span>{fa(others)} مورد دیگر هم در سبدت هست که در این پرداخت نیست.</span> <button type="button" className="link" onClick={payAll}>همه را با هم پرداخت کن</button></p>
          )}
          {signedIn && user && (
            <section className="co-step done" id="co-account">
              <header><span className="co-n">✓</span><h2>حساب کاربری</h2></header>
              <p className="co-who"><span>{user.name || "کاربر اک‌دراپ"}</span><span className="num muted">{fa(user.mobile)}</span></p>
            </section>
          )}

          <section className="co-step on">
            <header><span className="co-n">{n(1)}</span><h2>{rows.some(({ l }) => l.type === "own" || l.type === "username") ? "اطلاعات فعال‌سازی" : "چه چیزی تحویل می‌گیری"}</h2></header>
            <div className="co-lines">
              {rows.map(({ l, i }) => {
                const p = productById(l.id);
                return (
                  <div className="co-act" key={i}>
                    <div className="co-act-h"><span className="mono"><BrandLogo id={p.id} size={22} /></span><b className="en">{p.name}</b><small className="muted">{deliveryOf(p, l.type).title}</small></div>
                    {l.type === "own" ? (
                      <div className="fld">
                        <label htmlFor={`co-em-${i}`}>{ownAsk(p).label}</label>
                        <input id={`co-em-${i}`} type={p.ask ? "text" : "email"} className={`ltr ${bad.includes(i) ? "bad" : ""}`} placeholder={ownAsk(p).placeholder}
                          value={emails[i] ?? ""} onChange={(e) => { setEmails({ ...emails, [i]: e.target.value }); setBad(bad.filter((x) => x !== i)); setTypoOk(typoOk.filter((x) => x !== i)); }} />
                        {(() => {
                          const fix = typoOf(i, !p.ask);
                          return fix ? (
                            <p className="co-typo" role="alert">
                              <span>منظورت <b className="ltr">{fix}</b> بود؟</span>
                              <button type="button" className="link" onClick={() => { setEmails({ ...emails, [i]: fix }); setBad(bad.filter((x) => x !== i)); }}>بله، اصلاح کن</button>
                              <button type="button" className="link" onClick={() => { setTypoOk([...typoOk, i]); setBad(bad.filter((x) => x !== i)); }}>نه، درست است</button>
                            </p>
                          ) : <small className="muted">{ownAsk(p).hint}</small>;
                        })()}
                      </div>
                    ) : l.type === "username" ? (
                      <div className="fld">
                        <label htmlFor={`co-em-${i}`}>یوزرنیم تلگرام گیرنده</label>
                        <input id={`co-em-${i}`} type="text" autoCapitalize="off" spellCheck={false} className={`ltr ${bad.includes(i) ? "bad" : ""}`} placeholder="@username"
                          value={emails[i] ?? ""} onChange={(e) => { setEmails({ ...emails, [i]: e.target.value }); setBad(bad.filter((x) => x !== i)); }} />
                        <small className="muted">می‌توانی آیدی خودت یا دوستت را بزنی. کد ورود و رمز نمی‌خواهیم.</small>
                      </div>
                    ) : (
                      <p className="muted co-note"><b>{receiveOf(p, l.type).title}</b>، {whenOf(p, l.type)}. {receiveOf(p, l.type).detail}؛ در صفحه سفارش. چیزی لازم نیست وارد کنی.</p>
                    )}
                    {(() => { const w = warrantyOf(p, l.plan); return <p className={`co-war w-${w.level}`}><Icon id="shield" /><span><b>{w.label}</b> {w.level === "none" || w.level === "short" ? w.note : ""}</span></p>; })()}
                  </div>
                );
              })}
            </div>
          </section>

          {hasIp && (
            <section className="co-step on">
              <header><span className="co-n">{n(2)}</span><h2>افزودنی‌ها <small className="muted">اختیاری</small></h2></header>
              <div className="co-addons">
                {rows.map(({ l, i }) => {
                  const p = productById(l.id), cost = ipPrice(p, l.plan);
                  if (!cost) return null;
                  return (
                    <div key={i} className={`co-ad ${l.ip ? "on" : ""}`}>
                      <label className="co-ad-h">
                        <input type="checkbox" checked={!!l.ip} onChange={(e) => updateLine(i, { ip: e.target.checked ? "de" : undefined })} />
                        <span className="co-ck" aria-hidden="true"><Icon id="check" /></span>
                        <span><b>{STATIC_IP.title} برای <span className="en">{p.name}</span></b><small>یک آی‌پی خارج فقط برای تو؛ ورود پایدار و کمتر بسته شدن اکانت. مشخصات اتصال بعد از فعال‌سازی در صفحه سفارش.</small></span>
                        <span className="num co-ad-p">+{money(cost)}</span>
                      </label>
                      {l.ip && (
                        <div className="co-ip" role="radiogroup" aria-label="کشور">
                          {Object.entries(STATIC_IP.countries).map(([k, v]) => (
                            <button key={k} type="button" role="radio" aria-checked={l.ip === k} className={l.ip === k ? "on" : ""} onClick={() => updateLine(i, { ip: k })}>{v}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="co-step on">
            <header><span className="co-n">{n(hasIp ? 3 : 2)}</span><h2>روش پرداخت</h2></header>
            <div className="opts v co-pay">
              <button className={`opt ${method === "card" ? "on" : ""}`} type="button" aria-pressed={method === "card"} onClick={() => setMethod("card")}><span className="opt-logo ic"><Icon id="lock" /></span><b>کارت به کارت</b><small>واریز به کارت اک‌دراپ و ثبت شماره پیگیری؛ بعد از تأیید، سفارش تحویل می‌شود</small></button>
              {payOptions.crypto && <button className={`opt ${method === "crypto" ? "on" : ""}`} type="button" aria-pressed={method === "crypto"} onClick={() => setMethod("crypto")}>
                <span className="opt-logo ic usdt">₮</span><b>ارز دیجیتال</b><small>تتر، بیت‌کوین و بیشتر{method === "crypto" && usdt ? <> • <span className="num">{fa(Math.ceil((due / usdt) * 100) / 100)}</span> تتر (هر تتر <span className="num">{money(usdt)}</span> تومان)</> : null}</small>
              </button>}
            </div>
          </section>
          {!signedIn && ready && (
            <section className={`co-step on ${wantPay ? "co-ask" : ""}`} id="co-account">
              <header><span className="co-n">{n(hasIp ? 4 : 3)}</span><h2>شماره موبایل</h2></header>
              <p className="muted co-why">با شماره موبایل و رمز عبور وارد شو یا حساب بساز؛ سفارش‌ها و تحویل‌ها در حسابت می‌ماند.</p>
              <LoginFlow compact onDone={() => { setInFlow(false); notify("وارد شدی"); }} />
            </section>
          )}
          <section className={`co-step co-inv on ${wantInvoice ? "open" : ""}`}>
            <label className="co-inv-h">
              <input type="checkbox" checked={wantInvoice} onChange={(e) => setWantInvoice(e.target.checked)} />
              <span className="co-ck" aria-hidden="true"><Icon id="check" /></span>
              <span><b>فاکتور رسمی می‌خواهم</b><small>به نام شرکت یا شخص، با کد اقتصادی، برای حسابداری</small></span>
            </label>
            {wantInvoice && <LegalForm value={legal} onChange={(v) => { setLegal(v); setBadLegal(""); }} bad={badLegal} />}
          </section>
        </div>

        <aside className="co-sum">
          <h2>سفارش تو</h2>
          <ul className="co-items">
            {rows.map(({ l, i }) => {
              const p = productById(l.id);
              return (
                <li key={i}>
                  <span className="mono"><BrandLogo id={p.id} size={20} /></span>
                  <div><b className="en">{p.name}</b><small>{optionLabel(p, l.plan)} • {deliveryOf(p, l.type).title}</small>{extrasLabel(l) && <small className="co-x">{extrasLabel(l)}</small>}{l.combo && <small className="co-x co-pack">{comboById(l.combo)?.name}</small>}</div>
                  <div className="r"><span className="num">{money(l.price)}</span><button className="rm" onClick={() => removeLine(i)} aria-label={`حذف ${p.name}`}>حذف</button></div>
                </li>
              );
            })}
          </ul>
          <div className="co-code">
            <input placeholder="کد تخفیف" value={code} onChange={(e) => setCode(e.target.value)} aria-label="کد تخفیف" className="ltr" />
            <button onClick={apply} type="button">اعمال</button>
          </div>
          <dl className="co-totals">
            <div><dt>جمع</dt><dd className="num">{money(subtotal + packSave)}</dd></div>
            {packSave > 0 && <div className="disc"><dt>تخفیف پک</dt><dd className="num">−{money(packSave)}</dd></div>}
            {discount > 0 && <div className="disc"><dt>تخفیف ({applied})</dt><dd className="num">−{money(discount)}</dd></div>}
            <div className="tot"><dt>قابل پرداخت</dt><dd><b className="num">{money(due)}</b> <small>تومان</small></dd></div>
          </dl>
          <label className="co-agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span><Link className="link" href="/terms">قوانین</Link> و <Link className="link" href="/guarantee">گارانتی هر محصول</Link> را خواندم و می‌پذیرم.</span></label>
          <button className="btn btn-paper btn-block co-btn" onClick={pay} disabled={paying}>
            {paying ? "در حال ثبت سفارش…" : method === "crypto" ? <>پرداخت با ارز دیجیتال</> : <>ثبت سفارش و کارت به کارت <span className="num">{money(due)}</span> تومان</>}
          </button>
          <div className="co-bar" aria-hidden="true">
            <div><small>قابل پرداخت</small><b className="num">{money(due)} <small>تومان</small></b></div>
            <button className="btn btn-paper" onClick={pay} disabled={paying} tabIndex={-1}>{paying ? "…" : "پرداخت"}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
