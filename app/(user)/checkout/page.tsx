"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STATIC_IP, deliveryOf, extrasLabel, ipPrice, ownAsk, productById, validOwn, type Product, type Selection } from "@/lib/catalog";
import { emailTypo, normalizeUsername, validEmail, validUsername } from "@/lib/account";
import { itemOf, track } from "@/lib/analytics";
import { cleanLegal, type LegalInfo, type PayMethod } from "@/lib/billing";
import { clearDraft, readDraft, saveDraft } from "@/lib/draft";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { fa, money } from "@/lib/format";
import { optionKey, partnerLinePrice } from "@/lib/reseller";
import { termOf } from "@/lib/terms";
import { Icon } from "@/components/brand";
import { LoginFlow } from "@/components/login";
import { api, useAccount } from "@/components/account";
import { EMPTY_LEGAL, LegalForm, useLegal } from "@/components/legal";
import { lineKey, useStore, type CartLine } from "@/components/store";
import { Crumbs, EmptyState, Price, ProductLogo } from "@/components/ui";

type Row = { l: CartLine; i: number; key: string; p: Product };
type Field = "main" | "pass";
const needsInput = (l: Selection) => l.type === "own" || l.type === "username";
const asksPassword = (l: Selection, p: Product) => l.type === "own" && !!p.ask?.password;
const inputId = (r: Row, f: Field = "main") => `co-${f}-${r.i}`;

const FAILED: Record<string, string> = {
  crypto_unavailable: "پرداخت با ارز دیجیتال در حال حاضر فعال نیست. لطفاً کارت به کارت را انتخاب کنید.",
  card_unavailable: "پرداخت کارت به کارت در حال حاضر فعال نیست. لطفاً به پشتیبانی پیام دهید.",
  bad_item: "یکی از موارد سفارش دیگر موجود نیست. لطفاً آن را حذف کنید و دوباره ادامه دهید.",
  network: "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
};

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, cartReady, removeLine, removeLines, updateLine } = useStore();
  const { ready, user, placeOrder, pay: payOptions, partner: partnerInfo, credit } = useAccount();

  /** «خرید و ادامه» on a product page sends ?only=<line>: that line is paid alone and the rest of the cart stays. */
  const [only, setOnly] = useState<string | null>(null);
  const rows = useMemo(() => {
    const seen: Record<string, number> = {};
    const all: Row[] = cart.map((l, i) => { const k = lineKey(l); seen[k] = (seen[k] ?? 0) + 1; return { l, i, key: `${k}#${seen[k]}`, p: productById(l.id) }; });
    const one = only ? all.filter(({ l }) => lineKey(l) === only) : [];
    return one.length ? one : all;
  }, [cart, only]);
  const others = cart.length - rows.length;

  // ----- what the customer types -----
  const [values, setValues] = useState<Record<string, string>>({});
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  /** Lines whose email looked like a typo and the customer said it is right. */
  const [typoOk, setTypoOk] = useState<Record<string, string>>({});
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<{ code: string; rate: number } | null>(null);
  const [codeErr, setCodeErr] = useState("");
  const [agree, setAgree] = useState(false);
  const [method, setMethod] = useState<PayMethod>("card");
  /** Pay part (or all) of the order with the account's store credit. On by default when there is any. */
  const [useCredit, setUseCredit] = useState(true);
  const [wantInvoice, setWantInvoice] = useState(false);
  const saved = useLegal(!!user);
  const [legal, setLegal] = useState<LegalInfo>(EMPTY_LEGAL);
  const [badLegal, setBadLegal] = useState<keyof LegalInfo | "">("");
  const [failed, setFailed] = useState("");
  const [moved, setMoved] = useState<{ prices: number[]; rate: number; partner: number[] | null; was: number; sig: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const busy = useRef(false);
  const [usdt, setUsdt] = useState(0);
  useEffect(() => { if (saved) setLegal(saved); }, [saved]);
  useEffect(() => { if (method === "crypto" && !usdt) api<{ rate: number }>("/api/rate").then((r) => r.rate && setUsdt(r.rate)); }, [method, usdt]);

  const checkCode = async (raw: string, quiet = false) => {
    const c = raw.trim().toUpperCase();
    if (!c) return;
    const r = await api<{ rate: number }>(`/api/discount?code=${encodeURIComponent(c)}`);
    if (r.rate) { setApplied({ code: c, rate: r.rate }); setCodeErr(""); } else { setApplied(null); if (!quiet) setCodeErr(r.error === "too_many" ? "تعداد تلاش‌ها زیاد بود. کمی بعد دوباره امتحان کنید." : r.error === "network" ? FAILED.network : "این کد تخفیف معتبر نیست یا منقضی شده است."); }
  };

  const [restored, setRestored] = useState(false);
  useEffect(() => {
    setOnly(new URLSearchParams(location.search).get("only"));
    const d = readDraft();
    if (d.values) setValues(d.values);
    if (d.invoice) setWantInvoice(true);
    if (d.code) { setCode(d.code); checkCode(d.code, true); }
    setRestored(true);
  }, []);
  useEffect(() => { if (restored) saveDraft({ values, code: applied?.code ?? "", invoice: wantInvoice }); }, [restored, values, applied, wantInvoice]);

  // The profile's email is offered for plain-email activations until the customer types something else.
  const valueOf = (r: Row) => values[r.key] ?? (r.l.type === "own" && !r.p.ask ? user?.email ?? "" : "");
  const typoOf = (r: Row) => { const v = valueOf(r); return r.l.type === "own" && (!r.p.ask || r.p.ask.password) && typoOk[r.key] !== v ? emailTypo(v) : null; };
  const problem = (r: Row, f: Field): string => {
    const v = valueOf(r).trim();
    if (f === "pass") return asksPassword(r.l, r.p) && !(passwords[r.key] ?? "").trim() ? `رمز حساب ${r.p.maker} را وارد کنید.` : "";
    if (r.l.type === "username") return validUsername(v) ? "" : v ? "نام کاربری تلگرام باید با حرف انگلیسی شروع شود و دست‌کم ۵ نویسه داشته باشد." : "نام کاربری تلگرام گیرنده را وارد کنید.";
    if (r.l.type !== "own") return "";
    if (!v) return !r.p.ask || r.p.ask.password ? "ایمیل حساب را وارد کنید." : `${r.p.ask.short} را وارد کنید.`;
    if (r.p.ask?.password ? validEmail(v) : validOwn(r.p, v)) return "";
    return !r.p.ask || r.p.ask.password || /ایمیل/.test(r.p.ask.short) ? "ایمیل را کامل وارد کنید؛ مانند name@gmail.com" : `${r.p.ask.short} درست به نظر نمی‌رسد. قالب آن را بررسی کنید.`;
  };
  const setErr = (k: string, m: string) => setErrs((e) => { const n = { ...e }; if (m) n[k] = m; else delete n[k]; return n; });
  const check = (r: Row, f: Field) => { const filled = f === "pass" ? passwords[r.key] : valueOf(r); if (filled) setErr(`${r.key}/${f}`, problem(r, f)); };

  // ----- money -----
  const sig = JSON.stringify(rows.map(({ l }) => [l.id, l.plan, l.type, l.seats, l.ip]));
  const live = moved?.sig === sig ? moved : null; // the prices the server answered with, for exactly these lines
  const priceAt = (n: number) => live?.prices[n] ?? rows[n].l.price;
  const subtotal = rows.reduce((s, _, n) => s + priceAt(n), 0);
  // Same rule as the server: an approved reseller pays the reseller price of each line, unless the entered code takes off more.
  const units = partnerInfo?.on ? partnerInfo.prices : null;
  const partnerLines = live ? live.partner : units ? rows.map(({ l }) => partnerLinePrice(l, units[optionKey(l)])) : null;
  const partnerOff = partnerLines ? subtotal - partnerLines.reduce((s, n) => s + n, 0) : 0;
  const rate = applied?.rate ?? 0;
  const codeOff = Math.round((subtotal * rate) / 1000) * 1000;
  const partner = partnerOff > 0 && partnerOff >= codeOff;
  const discount = partner ? partnerOff : codeOff;
  const total = subtotal - discount;

  const items = () => rows.map(({ l }, n) => itemOf({ ...l, price: priceAt(n) }));
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current || !cartReady || !restored || !rows.length) return;
    begun.current = true;
    track("begin_checkout", { currency: "IRT", value: total, items: items() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartReady, restored, rows]);

  // Keep the login form mounted until it finishes.
  const [inFlow, setInFlow] = useState(false);
  useEffect(() => { if (ready && !user) setInFlow(true); }, [ready, user]);
  const signedIn = !!user && !inFlow;
  // Same rule as the server: credit pays as much of the total as it covers.
  const creditUse = signedIn && useCredit ? Math.min(credit, total) : 0;
  const due = total - creditUse;
  /** The order button was pressed before signing in: the order goes on by itself once sign-in finishes. */
  const [wantPay, setWantPay] = useState(false);

  const goTo = (id: string) => { const el = document.getElementById(id); el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); };

  const submit = async () => {
    if (busy.current || !rows.length) return;
    setFailed("");
    const found: [string, string, string][] = [];
    for (const r of rows) for (const f of ["main", "pass"] as Field[]) { const m = problem(r, f); if (m) found.push([`${r.key}/${f}`, m, inputId(r, f)]); }
    if (found.length) { setErrs(Object.fromEntries(found.map(([k, m]) => [k, m]))); goTo(found[0][2]); return; }
    const typo = rows.find(typoOf);
    if (typo) { setErr(`${typo.key}/main`, "لطفاً نشانی ایمیل را یک بار دیگر بررسی کنید."); goTo(inputId(typo)); return; }
    if (wantInvoice) { const c = cleanLegal(legal); if ("error" in c) { setBadLegal(c.error); goTo(`leg-${c.error}`); return; } }
    if (!agree) { setErr("agree", "برای ثبت سفارش، پذیرش قوانین و شرایط گارانتی لازم است."); goTo("co-agree"); return; }
    if (!signedIn) { setWantPay(true); goTo("lg-m"); return; }

    busy.current = true;
    setPaying(true);
    track("add_payment_info", { currency: "IRT", value: total, payment_type: method, items: items() });
    const r = await placeOrder(rows.map((x) => ({ id: x.l.id, plan: x.l.plan, type: x.l.type, seats: x.l.seats, ip: x.l.ip,
      email: x.l.type === "own" ? (asksPassword(x.l, x.p) ? `${valueOf(x).trim()} ${passwords[x.key].trim()}` : valueOf(x).trim()) : undefined,
      username: x.l.type === "username" ? normalizeUsername(valueOf(x)) : undefined })), applied?.code ?? "", method, wantInvoice ? legal : null, total, creditUse > 0);
    if (!("error" in r)) {
      clearDraft();
      if (r.payUrl.startsWith("/")) router.push(r.payUrl); else window.location.href = r.payUrl;
      setTimeout(() => removeLines(rows.map((x) => x.i)), 0);
      return;
    }
    busy.current = false;
    setPaying(false);
    if (r.error === "price_changed" && r.prices) {
      const was = total;
      setMoved({ prices: r.prices, rate: r.rate ?? 0, partner: r.partner ?? null, was, sig });
      if (!r.rate && applied) { setApplied(null); setCodeErr("این کد تخفیف دیگر معتبر نیست."); }
      goTo("co-moved");
      return;
    }
    if (r.error === "bad_legal") { const f = (r.field as keyof LegalInfo) ?? "name"; setBadLegal(f); goTo(`leg-${f}`); return; }
    const bad = r.index === undefined ? undefined : rows[r.index];
    if (bad && (r.error === "bad_email" || r.error === "bad_username")) { setErr(`${bad.key}/main`, "این مقدار پذیرفته نشد. لطفاً آن را بررسی کنید."); goTo(inputId(bad)); return; }
    if (r.error === "unauthorized") { setInFlow(true); setWantPay(true); setFailed("ورود شما منقضی شده است. لطفاً دوباره وارد شوید."); return; }
    setFailed(FAILED[r.error] ?? "ثبت سفارش انجام نشد. اطلاعات شما حفظ شده است؛ لطفاً دوباره تلاش کنید.");
  };

  useEffect(() => {
    if (!wantPay || !signedIn) return;
    setWantPay(false);
    submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantPay, signedIn]);

  if (!cartReady || !restored) return <div className="wrap co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;
  if (!cart.length && !paying) {
    return (
      <div className="wrap narrow">
        <h1 className="sr">تسویه حساب</h1>
        <EmptyState icon="bag" title="سبد خرید شما خالی است" text="برای ادامه، سرویس مورد نظرتان را انتخاب کنید.">
          <Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link>
        </EmptyState>
      </div>
    );
  }

  const withInput = rows.filter(({ l }) => needsInput(l)), without = rows.filter(({ l }) => !needsInput(l));
  const ipRows = rows.filter(({ l, p }) => ipPrice(p, l.plan) > 0);
  let step = 0;
  const head = (t: string, extra?: string) => <header><span className="co-n" aria-hidden="true">{fa(++step)}</span><h2>{t}{extra && <small> {extra}</small>}</h2></header>;
  const label = paying ? "در حال ثبت سفارش" : "ثبت سفارش و پرداخت";
  return (
    <div className="wrap co2">
      <header className="band"><Crumbs items={[["تسویه حساب"]]} /><h1>تسویه حساب</h1></header>
      <div className="co-g">
        <aside className="co-sum panel" aria-label="خلاصه سفارش">
          <h2>خلاصه سفارش</h2>
          <ul>
            {rows.map(({ l, i, p, key }, n) => {
              const w = warrantyOf(p, l.plan);
              return (
                <li key={key}>
                  <ProductLogo id={p.id} size={44} />
                  <div><b><bdi>{p.name}</bdi></b><small>{[termOf(p, l.plan), deliveryOf(p, l.type).title].filter(Boolean).join("، ")}</small>{extrasLabel(l) && <small>{extrasLabel(l)}</small>}
                    <small className={`w-${w.level}`}>{w.label}{w.level === "none" || w.level === "short" ? `: ${w.note}` : ""}</small></div>
                  <div className="r"><Price value={priceAt(n)} /><button type="button" className="icon-btn" onClick={() => removeLine(i)} aria-label={`حذف ${p.name}`}><Icon id="trash" /></button></div>
                </li>
              );
            })}
          </ul>
          {others > 0 && <p className="note"><Icon id="bag" /><span>{fa(others)} مورد دیگر در سبد خرید شما می‌ماند. <button type="button" className="link" onClick={() => { setOnly(null); history.replaceState(null, "", "/checkout"); }}>پرداخت همه با هم</button></span></p>}
          {applied ? (
            <p className="co-applied"><Icon id="tag" /><span>کد <bdi className="en">{applied.code}</bdi> اعمال شد{partner ? "، اما قیمت نمایندگی شما ارزان‌تر است" : ""}.</span>
              <button type="button" className="link" onClick={() => { setApplied(null); setCode(""); }}>حذف</button></p>
          ) : (
            <details className="co-code" open={!!codeErr || undefined}>
              <summary>کد تخفیف دارید؟<Icon id="down" /></summary>
              <form className="fld" onSubmit={(e) => { e.preventDefault(); checkCode(code); }}>
                <label className="sr" htmlFor="co-code">کد تخفیف</label>
                <div><input id="co-code" className={`ltr ${codeErr ? "bad" : ""}`} autoComplete="off" autoCapitalize="characters" value={code} aria-invalid={!!codeErr} aria-describedby={codeErr ? "co-code-e" : undefined}
                  onChange={(e) => { setCode(e.target.value); setCodeErr(""); }} /><button className="btn btn-line">اعمال کد</button></div>
                {codeErr && <small className="err" id="co-code-e" role="alert">{codeErr}</small>}
              </form>
            </details>
          )}
          <dl className="tot">
            {discount > 0 && <><div><dt>جمع</dt><dd><Price value={subtotal} /></dd></div>
              <div className="off"><dt>{partner ? "قیمت نمایندگی" : `تخفیف (${fa(Math.round(rate * 100))}٪)`}</dt><dd><Price value={-discount} /></dd></div></>}
            {creditUse > 0 && <><div><dt>{discount > 0 ? "پس از تخفیف" : "جمع"}</dt><dd><Price value={total} /></dd></div>
              <div className="off"><dt>اعتبار حساب</dt><dd><Price value={-creditUse} /></dd></div></>}
            <div className="sum"><dt>مبلغ قابل پرداخت</dt><dd><Price value={due} /></dd></div>
          </dl>
          {signedIn && credit > 0 && (
            <label className="ckb co-credit"><input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} />
              <span>پرداخت با اعتبار حساب <span className="muted">(موجودی {money(credit)} تومان)</span>{useCredit && credit >= total && <small>اعتبار شما کل مبلغ را پوشش می‌دهد و پرداخت دیگری لازم نیست.</small>}</span></label>
          )}
        </aside>

        <div className="co-steps">
          {live && live.was !== total && (
            <div className="note warn" id="co-moved" tabIndex={-1} role="alert"><Icon id="alert" /><span><b>قیمت به‌روز شده است.</b> مبلغ سفارش از {money(live.was)} به {money(total)} تومان تغییر کرد. در صورت تأیید، دوباره دکمه ثبت سفارش را بزنید.</span></div>
          )}
          {(withInput.length > 0 || ipRows.length > 0) && (
            <section className="panel">
              {head("اطلاعات فعال‌سازی")}
              {withInput.map((r) => {
                const { l, p } = r, id = inputId(r), err = errs[`${r.key}/main`], fix = typoOf(r), withPass = asksPassword(l, p), perr = errs[`${r.key}/pass`];
                const mail = l.type === "own" && (!p.ask || withPass);
                return (
                  <div className="co-act" key={r.key}>
                    {rows.length > 1 && <p className="co-for"><ProductLogo id={p.id} size={32} /><b><bdi>{p.name}</bdi></b></p>}
                    <div className="fld">
                      <label htmlFor={id}>{l.type === "username" ? "نام کاربری تلگرام گیرنده" : mail ? `ایمیل حساب ${p.maker}` : ownAsk(p).label}</label>
                      <input id={id} type={mail ? "email" : "text"} inputMode={mail ? "email" : undefined} autoComplete={mail ? "email" : "off"} autoCapitalize="off" spellCheck={false}
                        className={`ltr ${err ? "bad" : ""}`} placeholder={l.type === "username" ? "@username" : mail ? "you@gmail.com" : ownAsk(p).placeholder} value={valueOf(r)} aria-invalid={!!err} aria-describedby={`${id}-h`}
                        onChange={(e) => { setValues({ ...values, [r.key]: e.target.value }); setErr(`${r.key}/main`, ""); }} onBlur={() => check(r, "main")} />
                      <div id={`${id}-h`}>
                        {err && <small className="err" role="alert">{err}</small>}
                        {!err && !fix && <small>{l.type === "username" ? "نام کاربری خودتان یا گیرنده هدیه. کد ورود و رمز لازم نیست." : withPass ? `اشتراک روی همین حساب ${p.maker} فعال می‌شود.` : p.ask ? ownAsk(p).hint : "اشتراک روی همین حساب فعال می‌شود. رمز حساب لازم نیست."}</small>}
                      </div>
                      {fix && (
                        <div className="note warn" role="alert"><Icon id="alert" /><span>منظور شما <bdi className="en">{fix}</bdi> است؟
                          <span className="co-fix"><button type="button" className="btn btn-sm btn-dark" onClick={() => { setValues({ ...values, [r.key]: fix }); setErr(`${r.key}/main`, ""); }}>بله، اصلاح شود</button>
                            <button type="button" className="btn btn-sm btn-line" onClick={() => { setTypoOk({ ...typoOk, [r.key]: valueOf(r) }); setErr(`${r.key}/main`, ""); }}>نشانی درست است</button></span></span></div>
                      )}
                    </div>
                    {withPass && (
                      <div className="fld">
                        <label htmlFor={inputId(r, "pass")}>رمز حساب {p.maker}</label>
                        <input id={inputId(r, "pass")} type="password" autoComplete="off" className={`ltr ${perr ? "bad" : ""}`} value={passwords[r.key] ?? ""} aria-invalid={!!perr} aria-describedby={`${inputId(r, "pass")}-h`}
                          onChange={(e) => { setPasswords({ ...passwords, [r.key]: e.target.value }); setErr(`${r.key}/pass`, ""); }} />
                        <small id={`${inputId(r, "pass")}-h`} className={perr ? "err" : ""}>{perr || "فعال‌سازی این سرویس فقط با ورود به حساب ممکن است. پس از تحویل، رمز را تغییر دهید."}</small>
                      </div>
                    )}
                  </div>
                );
              })}
              {ipRows.map(({ l, i, p, key }) => (
                <div className="co-ip" key={`ip${key}`}>
                  <label className="ckb"><input type="checkbox" checked={!!l.ip} onChange={(e) => updateLine(i, { ip: e.target.checked ? Object.keys(STATIC_IP.countries)[0] : undefined })} />
                    <span><b>{STATIC_IP.title} برای <bdi>{p.name}</bdi></b> <span className="muted">(اختیاری، {money(ipPrice(p, l.plan))} تومان)</span><small>یک آی‌پی خارجی اختصاصی برای ورود پایدارتر. مشخصات اتصال در صفحه سفارش نمایش داده می‌شود.</small></span></label>
                  {l.ip && <div className="fld"><label htmlFor={`ip-${i}`}>کشور آی‌پی</label><select id={`ip-${i}`} value={l.ip} onChange={(e) => updateLine(i, { ip: e.target.value })}>{Object.entries(STATIC_IP.countries).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
                </div>
              ))}
            </section>
          )}
          {without.length > 0 && (
            <section className="panel">
              {head("آنچه دریافت می‌کنید")}
              <ul className="co-get">{without.map(({ l, p, key }) => (
                <li key={key}><Icon id="box" /><div><b>{receiveOf(p, l.type).title}{rows.length > 1 && <> برای <bdi>{p.name}</bdi></>}</b><small>{whenOf(p, l.type)}، پس از تأیید پرداخت در صفحه سفارش نمایش داده می‌شود.</small></div></li>
              ))}</ul>
            </section>
          )}

          <section className="panel">
            {head("روش پرداخت")}
            {due === 0 && creditUse > 0 ? <p className="note ok"><Icon id="coin" /><span>کل مبلغ با اعتبار حسابتان پرداخت می‌شود و پرداخت دیگری لازم نیست.</span></p> : <div className="co-pay">
              {payOptions.card && <label className={`optn ${method === "card" ? "on" : ""}`}><input type="radio" name="pay" checked={method === "card"} onChange={() => setMethod("card")} /><span className="dot" aria-hidden="true" />
                <span className="tx"><b>کارت به کارت</b><small>شماره کارت و مبلغ دقیق در مرحله بعد نمایش داده می‌شود. پس از واریز، رسید را همان‌جا ثبت می‌کنید.</small></span></label>}
              {payOptions.crypto && <label className={`optn ${method === "crypto" ? "on" : ""}`}><input type="radio" name="pay" checked={method === "crypto"} onChange={() => setMethod("crypto")} /><span className="dot" aria-hidden="true" />
                <span className="tx"><b>ارز دیجیتال</b><small>تتر، بیت‌کوین و چند ارز دیگر{method === "crypto" && usdt ? <>؛ حدود <span className="num">{fa(Math.ceil((due / usdt) * 100) / 100)}</span> تتر</> : null}</small></span></label>}
              {!payOptions.card && !payOptions.crypto && <p className="note warn"><Icon id="alert" /><span>در حال حاضر هیچ روش پرداختی فعال نیست. لطفاً <Link className="link" href="/contact">با پشتیبانی تماس بگیرید</Link>.</span></p>}
            </div>}
            <label className="ckb"><input type="checkbox" checked={wantInvoice} onChange={(e) => setWantInvoice(e.target.checked)} /><span>فاکتور رسمی به نام شرکت یا شخص نیاز دارم</span></label>
            {wantInvoice && <LegalForm value={legal} onChange={(v) => { setLegal(v); setBadLegal(""); }} bad={badLegal} />}
          </section>

          {!ready ? null : signedIn && user ? (
            <section className="panel co-me"><Icon id="user" /><p><b>{user.name || "حساب شما"}</b><small className="num">{fa(user.mobile)}</small></p><span className="bdg ok"><Icon id="check" />وارد شده‌اید</span></section>
          ) : (
            <section className="panel" id="co-account">
              {head("حساب کاربری")}
              <p className="muted co-why">{wantPay ? "برای تکمیل سفارش وارد شوید یا حساب بسازید؛ سفارش پس از ورود خودکار ثبت می‌شود." : "سفارش و اطلاعات تحویل در حساب شما نگهداری می‌شود."}</p>
              <LoginFlow compact onDone={() => setInFlow(false)} />
            </section>
          )}

          <div className="co-end">
            <label className="ckb"><input id="co-agree" type="checkbox" checked={agree} aria-invalid={!!errs.agree} aria-describedby={errs.agree ? "co-agree-e" : undefined} onChange={(e) => { setAgree(e.target.checked); setErr("agree", ""); }} />
              <span><Link className="link" href="/terms" target="_blank">قوانین</Link> و <Link className="link" href="/guarantee" target="_blank">شرایط گارانتی</Link> را خوانده‌ام و می‌پذیرم.</span></label>
            {errs.agree && <small className="err" id="co-agree-e" role="alert">{errs.agree}</small>}
            {failed && <p className="note bad" role="alert"><Icon id="alert" /><span>{failed}</span></p>}
            <button type="button" className="btn btn-main btn-block co-btn" onClick={submit} disabled={paying} data-busy={paying}>{label}</button>
            <p className="co-safe"><Icon id="shield" />تا پیش از تحویل می‌توانید سفارش را لغو کنید و کل مبلغ را پس بگیرید.</p>
          </div>
        </div>
      </div>
      <div className="co-bar2" role="region" aria-label="ثبت سفارش">
        <div><small>مبلغ قابل پرداخت</small><Price value={due} /></div>
        <button type="button" className="btn btn-main" onClick={submit} disabled={paying} data-busy={paying}>{paying ? "در حال ثبت" : "ثبت سفارش"}</button>
      </div>
    </div>
  );
}
