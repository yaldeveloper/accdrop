"use client";

import type React from "react";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { CATEGORIES, DELIVERY, PRODUCTS, listed, familySoldOut, soldOut, tiersLabel, variantsOf, minPrice, optionLabel, productById, type Category, type Product, deliveryOf } from "@/lib/catalog";
import { duration, fa, money, pad2 } from "@/lib/format";
import { BrandLogo, Dots, Eyebrow, Glyph, Icon, Wordmark } from "./brand";
import { ProofStrip } from "./proof";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { productHref } from "@/lib/content";
import { splitName } from "./pass";
import { useStore } from "./store";
import { useAccount } from "./account";
import { ServiceBrowser } from "./browser";
import { MegaMenu, MobileMenu } from "./mega";
import { openChat } from "./chat";
import { searchProducts } from "@/lib/search";
import { themeOf } from "@/lib/theme";
import { cardWarranty, whenShort } from "@/lib/facts";

/** Fades sections in on scroll. */
export function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }),
      { threshold: 0.12 },
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

export function Header() {
  const { cart, openSearch, setView } = useStore();
  const { user } = useAccount();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 20);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`hd ${scrolled ? "s" : ""}`}>
      <div className="wrap">
        <a href="/" aria-label="اک‌دراپ، صفحه اصلی"><Wordmark /></a>
        <nav aria-label="منوی اصلی">
          <MegaMenu /><Link href="/guarantee">گارانتی</Link><Link href="/account/orders">پیگیری سفارش</Link><Link href="/contact">پشتیبانی</Link>
        </nav>
        <div className="sp" />
        <div className="tools">
          <button onClick={openSearch} aria-label="جست‌وجو"><Icon id="search" /><span className="tx">جست‌وجو</span></button>
          <Link href={user ? "/account" : "/login"} aria-label={user ? "داشبورد" : "ورود"}><Icon id="user" /><span className="tx">{user ? (user.name.split(" ")[0] || "حساب من") : "ورود / ثبت‌نام"}</span></Link>
          <button onClick={() => setView("cart")} aria-label="سبد خرید"><Icon id="bag" /><span className="num">({fa(cart.length)})</span></button>
          <button className="hd-burger" onClick={() => setMenu(true)} aria-label="منو" aria-expanded={menu}><span /><span /><span /></button>
        </div>
      </div>
      <MobileMenu open={menu} onClose={closeMenu} onSearch={openSearch} onChat={openChat} />
    </header>
  );
}

/** One product card: brand mark, name, what it is for, starting price. */
export function ToolCard({ p }: { p: Product }) {
  const tiers = tiersLabel(p);
  const [tool, tier] = splitName(p.name);
  const out = familySoldOut(p);
  return (
    <Link className={out ? "tile tile-out" : "tile"} href={productHref(p)} style={{ "--b": themeOf(p.id).c } as React.CSSProperties}>
      <span className="tile-top">
        <span className="tile-logo"><BrandLogo id={p.id} size={26} /></span>
        {out ? <span className="tile-drop tile-badge">ناموجود</span> : p.badge ? <span className="tile-drop tile-badge">{p.badge}</span> : null}
      </span>
      <b className="en tile-tool">{tiers ? tool : <>{tool}{tier && <small> {tier}</small>}</>}</b>
      <span className="tile-use">{tiers ? <span className="en tile-tiers">{tiers}</span> : p.use}</span>
      <span className="tile-meta">
        <span>{whenShort(p)}</span>
        <span className={`w-${cardWarranty(p).level}`}>{cardWarranty(p).text}</span>
      </span>
      <span className="tile-foot">
        {out ? <span>فعلاً ناموجود</span> : <span>از <b className="num">{money(Math.min(...variantsOf(p).filter((v) => !soldOut(v)).map(minPrice)))}</b> تومان</span>}
        <Icon id="arrow" className="arrow" style={{ width: 16, height: 16 }} />
      </span>
    </Link>
  );
}

/** Preferred order of the hero chips and the orbit; anything hidden is skipped and the rest of the catalog fills in. */
const PREFERRED = ["chatgpt", "gemini", "spotify", "capcut", "perplexity", "linkedin", "duolingo", "canva-pro", "microsoft-365", "gamma"];
const CHIP: Record<string, string> = { linkedin: "LinkedIn" };
function orbitIds() {
  const shown = [...listed()].sort((a, b) => Number(familySoldOut(a)) - Number(familySoldOut(b))).map((p) => p.id); // sold-out last
  const ids = [...PREFERRED.filter((id) => shown.includes(id)), ...shown.filter((id) => !PREFERRED.includes(id))].slice(0, 18);
  const inner = ids.slice(0, Math.min(6, Math.ceil(ids.length / 2)));
  return { featured: ids.slice(0, 6), inner, outer: ids.slice(inner.length) };
}

const fromPrice = (p: Product) => minPrice(p);

/** Every tool on two slow, counter-rotating rings; the selected one sits in the centre. */
function Orbit({ active, onPick, onHover }: { active: string; onPick: (id: string) => void; onHover: (v: boolean) => void }) {
  const { inner: INNER, outer: OUTER } = orbitIds();
  const p = productById(active);
  const [tool, tier] = splitName(p.name);
  const ring = (ids: string[], cls: string) => (
    <div className={`orb-ring ${cls}`}>
      {ids.map((id, i) => (
        <button key={id} className={`orb-i ${id === active ? "on" : ""}`} style={{ "--a": `${(360 / ids.length) * i}deg` } as React.CSSProperties}
          onClick={() => onPick(id)} aria-label={productById(id).name} aria-pressed={id === active}>
          <span><BrandLogo id={id} size={cls === "in" ? 24 : 22} /></span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="orbit" onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <div className="orb-glow" aria-hidden />
      {ring(OUTER, "out")}
      {ring(INNER, "in")}
      <Link className="orb-core" href={productHref(p)} key={active}>
        <span className="orb-logo"><BrandLogo id={p.id} size={34} /></span>
        <b className="en">{tool}{tier && <i> {tier}</i>}</b>
        <small>از <span className="num">{money(fromPrice(p))}</span> تومان</small>
      </Link>
      <span className="orb-count"><b>{fa(listed().length)}</b> سرویس، یک فروشگاه</span>
    </div>
  );
}

export function Hero() {
  const { featured: FEATURED, inner, outer } = orbitIds();
  const ORBIT = [...inner, ...outer];
  const [active, setActive] = useState(ORBIT[0]);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setActive((a) => ORBIT[(ORBIT.indexOf(a) + 1) % ORBIT.length]), 3000);
    return () => clearInterval(t);
  }, [paused, ORBIT.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="hero2">
      <div className="wrap hero2-g">
        <div className="hero2-copy">
          <Eyebrow>{`${fa(listed().length)} سرویس، پرداخت با تومان`}</Eyebrow>
          <h1>اشتراک خارجی،<br /><b>بدون کارت ارزی.</b></h1>
          <p className="lead">ChatGPT، Gemini، Perplexity و ده‌ها سرویس دیگر را کارت به کارت و با تومان بخر. بعد از تأیید پرداخت، کد یا اکانت در صفحه سفارش آماده است.</p>
          <HeroSearch />
          <div className="hero-cta"><a className="btn btn-paper" href="#collection">دیدن همه سرویس‌ها <Icon id="arrow" className="arrow" /></a><Link className="link" href="/guarantee">گارانتی چطور است؟</Link></div>
          <HeroCats />
          <div className="pick" aria-label="پرطرفدارها">
            <span className="muted">پرطرفدار:</span>
            {FEATURED.map((id) => (
              <Link key={id} className="en" href={productHref(productById(id))} onMouseEnter={() => { setActive(id); setPaused(true); }} onMouseLeave={() => setPaused(false)}>
                <BrandLogo id={id} size={15} />{CHIP[id] ?? splitName(productById(id).name)[0]}
              </Link>
            ))}
          </div>
        </div>
        <Orbit active={active} onPick={(id) => { setActive(id); setPaused(true); }} onHover={setPaused} />
      </div>
      <LogoMarquee />
      <div className="wrap">
        <ul className="assure-row">
          <li><Dots size={3} />پرداخت کارت به کارت، بدون کارت ارزی</li>
          <li><Dots size={3} /><Link href="/guarantee">گارانتی هر محصول، قبل از خرید معلوم</Link></li>
          <li><Dots size={3} />تحویل در صفحه سفارش، بدون نیاز به پیام دادن</li>
          <li><Dots size={3} />پشتیبانی فارسی، ۹ صبح تا ۱۲ شب</li>
        </ul>
      </div>
    </section>
  );
}

/** Every brand we sell, drifting by in one endless line; each one opens its product page. */
function LogoMarquee() {
  const items = listed();
  const row = (hidden: boolean) => (
    <ul className="mq-row" aria-hidden={hidden || undefined}>
      {items.map((p) => (
        <li key={p.id}>
          <Link href={productHref(p)} tabIndex={hidden ? -1 : undefined} style={{ "--b": themeOf(p.id).c } as React.CSSProperties}>
            <BrandLogo id={p.id} size={18} /><span className="en">{splitName(p.name)[0]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <nav className="mq" aria-label="همه سرویس‌ها">
      <div className="mq-track">{row(false)}{row(true)}</div>
    </nav>
  );
}

/** Mobile only: the categories as big buttons, so the store is one tap away instead of below a decorative ring. */
function HeroCats() {
  const cats = (Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).filter((c): c is Category => c !== "all" && listed().some((p) => p.category === c));
  return (
    <nav className="hcats" aria-label="دسته‌ها">
      {cats.map((c) => {
        const items = listed().filter((p) => p.category === c);
        return (
          <Link key={c} href={`/services?c=${c}`}>
            <span className="hcats-l">{items.slice(0, 3).map((p) => <BrandLogo key={p.id} id={p.id} size={14} />)}</span>
            <b>{CATEGORIES[c]}</b><small className="num">{fa(items.length)}</small>
          </Link>
        );
      })}
    </nav>
  );
}

/** The hero's search: suggestions as you type, Enter opens the best match or the full list. */
function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(0);
  const found = q.trim() ? searchProducts(q).slice(0, 5) : [];
  const go = () => {
    if (found[act]) router.push(productHref(found[act]));
    else router.push(q.trim() ? `/services?q=${encodeURIComponent(q.trim())}` : "/services");
  };
  return (
    <form className="hs" role="search" onSubmit={(e) => { e.preventDefault(); go(); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <label className="hs-in">
        <Icon id="search" />
        <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); setAct(0); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setAct((a) => Math.min(a + 1, found.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setAct((a) => Math.max(a - 1, 0)); } if (e.key === "Escape") setOpen(false); }}
          placeholder="دنبال چه سرویسی هستی؟ مثلاً ChatGPT یا فتوشاپ" aria-label="جست‌وجوی سرویس" autoComplete="off"
          role="combobox" aria-expanded={open && found.length > 0} aria-controls="hs-list" />
        <button className="btn btn-paper" type="submit">جست‌وجو</button>
      </label>
      {open && found.length > 0 && (
        <ul className="hs-list" id="hs-list" role="listbox">
          {found.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === act}>
              <Link href={productHref(p)} className={i === act ? "act" : ""} onMouseEnter={() => setAct(i)}>
                <span className="mono"><BrandLogo id={p.id} size={20} /></span>
                <span><b className="en">{p.name}</b><small className="muted">{p.description}</small></span>
                {familySoldOut(p) ? <span className="muted">ناموجود</span> : <span className="num muted">از {money(fromPrice(p))}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function Steps() {
  const steps: [string, string][] = [
    ["انتخاب کن", "نسخه، مدت یا مبلغ؛ گارانتی‌اش را همان‌جا می‌بینی"],
    ["با تومان بپرداز", "کارت به کارت یا ارز دیجیتال؛ بدون کارت ارزی"],
    ["تحویل بگیر", "بعد از تأیید پرداخت، کد یا اکانت در صفحه سفارش آماده است"],
  ];
  return (
    <section className="steps3">
      <div className="wrap">
        <ol>
          {steps.map(([t, d], i) => (
            <li key={t} className="reveal"><span className="en n">0{i + 1}</span><b>{t}</b><span className="muted">{d}</span></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Collection() {
  return (
    <section className="light" id="collection">
      <div className="wrap">
        <div className="head reveal">
          <div>
            <Eyebrow dotColor="var(--ink)">همه سرویس‌ها</Eyebrow>
            <h2>به چه چیزی<br /><b>نیاز داری؟</b></h2>
          </div>
          <p className="muted">اسمش را بنویس، دسته را انتخاب کن، یا بگو برای چه کاری می‌خواهی‌اش.</p>
        </div>
        <Suspense fallback={<div className="sb-wait" />}><ServiceBrowser /></Suspense>
      </div>
    </section>
  );
}

export function Shield() {
  const [tracked, setTracked] = useState<string | null>(null);
  const router = useRouter();
  const promises: [string, string][] = [
    ["تحویلی کار نکرد؟", "جایگزین می‌کنیم یا کل مبلغ برمی‌گردد."],
    ["مدت گارانتی شفاف است.", "از «تحویل سالم» تا یک سال؛ روی کارت و صفحه هر محصول، قبل از پرداخت."],
    ["همه‌چیز در صفحه سفارش.", "کد یا اطلاعات ورود، راهنمای فعال‌سازی و تاریخ پایان گارانتی."],
  ];
  return (
    <section className="light" id="shield">
      <div className="wrap shield-g">
        <div className="reveal">
          <Eyebrow dotColor="var(--ink)">ضمانت اک‌دراپ</Eyebrow>
          <p className="big-quote" style={{ marginTop: 28 }}>گارانتی هر محصول،<br /><b>قبل از خرید معلوم است.</b></p>
          <p className="muted" style={{ marginTop: 18, fontSize: 14 }}>تحویلی کار نکرد؟ جایگزین یا بازگشت کامل وجه. بعد از تحویل، هر محصول مدت گارانتی خودش را دارد. <Link className="link" href="/guarantee">گارانتی همه محصولات</Link></p>
          <form className="track" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("code") || "").trim().toUpperCase(); if (/^AD-\d{5,6}$/.test(v)) { router.push(`/orders/${v}`); return; } setTracked(v || "AD-482137"); }}>
            <input name="code" placeholder="AD-48213" aria-label="کد سفارش" />
            <button>پیگیری <Icon id="arrow" className="arrow" style={{ width: 14, height: 14, verticalAlign: -2 }} /></button>
          </form>
          <div className={`status ${tracked ? "on" : ""}`}><span className="pulse" /><span>کد <b className="en">{tracked}</b> درست نیست. کد سفارش مثل AD-482137 است. <Link className="link" href="/login?next=/account/orders">وارد حسابت شو</Link></span></div>
        </div>
        <div className="reveal">
        <ol className="promises">
          {promises.map(([h, p], i) => (
            <li key={h}><span className="k">{String(i + 1).padStart(2, "0")}</span><div><h4>{h}</h4><p>{p}</p></div></li>
          ))}
        </ol>
        <ProofStrip />
        </div>
      </div>
    </section>
  );
}

const TIERS = [
  { key: "MEMBER", title: "عضو", perks: ["امتیاز هر خرید", "تمدید یک‌کلیکی"], req: "خرید اول" },
  { key: "INSIDER", title: "اینسایدر", perks: ["دراپ‌ها زودتر", "۵٪ تخفیف تمدید"], req: "خرید سوم" },
  { key: "PRIME", title: "پرایم", perks: ["دراپ‌های اختصاصی", "کارشناس شخصی"], req: "خرید دهم" },
];

const FAQ: [string, string][] = [
  ["چطور پرداخت کنم؟", "دو راه داری: کارت به کارت (مبلغ دقیق را به کارت بزن و عکس رسید را بفرست) یا ارز دیجیتال. بدون کارت ارزی، بدون ساخت حساب خارجی. بعد از تأیید، سفارش در صفحه‌اش تحویل می‌شود."],
  ["بعد از پرداخت چه چیزی می‌گیرم؟", "بسته به محصول: کد رسمی که روی اکانت خودت وارد می‌کنی، اکانت آماده با ایمیل و رمز، لینک فعال‌سازی یا کلید API. روی صفحه هر محصول، کنار دکمه خرید، دقیق نوشته شده."],
  ["چقدر طول می‌کشد؟", "بعد از تأیید پرداخت، تحویل خودکار در صفحه سفارش انجام می‌شود. پرداخت با ارز دیجیتال بلافاصله تأیید می‌شود و کارت به کارت معمولاً کمتر از یک ساعت (در ساعت کاری ۹ صبح تا ۱۲ شب) طول می‌کشد. زمان تحویل هر محصول روی صفحه‌اش نوشته شده."],
  ["گارانتی چطور است؟", "اگر چیزی که تحویل گرفتی کار نکرد، جایگزین می‌کنیم یا کل مبلغ برمی‌گردد. بعد از آن، هر محصول مدت خودش را دارد (مثلاً ۲۵ روز یا یک سال). چند محصول ارزان گارانتی کوتاه دارند یا بدون گارانتی‌اند؛ این‌ها قبل از پرداخت با رنگ زرد مشخص شده‌اند."],
  ["از داخل ایران کار می‌کند؟", "بیشتر سرویس‌های خارجی کاربران ایران را محدود کرده‌اند و برای استفاده به اینترنت بدون محدودیت نیاز داری. راهنمای فعال‌سازی هر محصول کنار تحویلی‌اش در صفحه سفارش است."],
];

export function Concierge() {
  return (
    <section id="concierge">
      <div className="wrap faq-g">
        <div className="reveal">
          <Eyebrow>پشتیبانی</Eyebrow>
          <h2 style={{ fontWeight: 300, fontSize: "clamp(32px,4vw,56px)", lineHeight: 1.2, letterSpacing: "-.025em", marginTop: 22 }}>
            سؤال داری؟<br /><b style={{ fontWeight: 600 }}>یک آدم جواب می‌دهد.</b>
          </h2>
          <div className="concierge">
            <p>هر روز، ۹ صبح تا ۱۲ شب، همین‌جا در چت آنلاین.</p>
            <button className="btn btn-paper" onClick={openChat}>شروع گفت‌وگو <Icon id="arrow" className="arrow" /></button>
          </div>
        </div>
        <div className="faq reveal">
          {FAQ.map(([q, a], i) => (
            <details key={q} open={i === 0}><summary>{q}<span className="pm" /></summary><p>{a}</p></details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Support hours are 9:00–24:00 Tehran time; the footer shows a live dot while someone is at the desk. */
function useSupportOnline() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => {
      const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Tehran" }).format(new Date()));
      setOn(h >= 9 && h < 24);
    };
    check();
    const t = setInterval(check, 60_000);
    return () => clearInterval(t);
  }, []);
  return on;
}

/** Social pages, shown only once they exist (NEXT_PUBLIC_TELEGRAM_URL, NEXT_PUBLIC_INSTAGRAM_URL). */
const SOCIAL = { telegram: process.env.NEXT_PUBLIC_TELEGRAM_URL ?? "", instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "" };
const TelegramIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.1 1.8 11.6c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3Z" /></svg>
);
const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>
);

export function Footer() {
  const { notify } = useStore();
  const online = useSupportOnline();
  const popular = listed().slice(0, 8);
  const toTop = () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <footer className="ft">
      <div className="ft-aura" aria-hidden />
      <div className="wrap">
        <div className="ft-cta">
          <div className="ft-cta-t">
            <span className={`ft-live ${online ? "on" : online === false ? "off" : ""}`}>
              <i />{online === false ? "پاسخ‌گویی از ساعت ۹ صبح" : "پشتیبانی آنلاین است"}
            </span>
            <b>سؤالی داری؟<br /><em>یک آدم جواب می‌دهد.</em></b>
            <small>هر روز ۹ صبح تا ۱۲ شب، در چت آنلاین یا تیکت.</small>
          </div>
          <div className="ft-cta-a">
            <button className="btn ft-chat" onClick={openChat}><Icon id="chat" />چت با پشتیبانی</button>
          </div>
        </div>

        <ul className="ft-trust">
          <li><Icon id="clock" /><span><b>تحویل در صفحه سفارش</b><small>بعد از تأیید پرداخت، بدون پیام دادن</small></span></li>
          <li><Icon id="shield" /><span><b>گارانتی شفاف</b><small>مدتش قبل از خرید معلوم است</small></span></li>
          <li><Icon id="lock" /><span><b>پرداخت تومانی</b><small>کارت بانکی یا ارز دیجیتال</small></span></li>
          <li><Icon id="chat" /><span><b>پشتیبانی فارسی</b><small>یک آدم واقعی، نه ربات</small></span></li>
        </ul>

        <div className="ft-g">
          <div className="ft-brand">
            <Wordmark className="ft-wm" />
            <p>اکانت و اشتراک خارجی، با تومان. تحویل خودکار، گارانتی شفاف برای هر محصول و پشتیبانی فارسی.</p>
            <div className="ft-social">
              {SOCIAL.telegram && <a href={SOCIAL.telegram} aria-label="تلگرام" rel="noopener"><TelegramIcon /></a>}
              {SOCIAL.instagram && <a href={SOCIAL.instagram} aria-label="اینستاگرام" rel="noopener"><InstagramIcon /></a>}
              <a href="mailto:hello@accdrop.ir" className="en ft-mail">hello@accdrop.ir</a>
            </div>
          </div>
          <nav aria-label="دسته‌ها"><h5>دسته‌ها</h5><ul>{(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).filter((c) => c !== "all" && listed().some((p) => p.category === c)).map((c) => <li key={c}><Link href={`/services?c=${c}`}>{CATEGORIES[c]}</Link></li>)}</ul></nav>
          <nav aria-label="پرفروش‌ها"><h5>پرفروش‌ها</h5><ul>{popular.map((p) => <li key={p.id}><Link href={productHref(p)} className="en"><BrandLogo id={p.id} size={14} />{p.name}</Link></li>)}</ul></nav>
          <nav aria-label="راهنما"><h5>راهنما</h5><ul><li><Link href="/account/orders">پیگیری سفارش</Link></li><li><Link href="/guarantee">گارانتی همه محصولات</Link></li><li><Link href="/#concierge">سؤالات پرتکرار</Link></li><li><Link href="/account/tickets">تیکت پشتیبانی</Link></li><li><Link href="/terms">قوانین و مقررات</Link></li></ul></nav>
          <nav aria-label="اک‌دراپ"><h5>اک‌دراپ</h5><ul><li><Link href="/blog">بلاگ</Link></li><li><Link href="/reseller">نمایندگی فروش</Link></li><li><Link href="/contact">تماس با ما</Link></li></ul></nav>
        </div>

        <div className="ft-pay">
          <span>روش‌های پرداخت:</span><i>کارت به کارت</i><i className="en">USDT · BTC · TRX</i>
          <button type="button" className="ft-top" onClick={toTop}>بازگشت به بالا<Icon id="arrow" /></button>
        </div>
      </div>

      <div className="ft-giant" aria-hidden>
        <Wordmark className="ft-giant-wm" />
      </div>
      <div className="wrap">
        <div className="legal"><span>© ۱۴۰۵ اک‌دراپ · همه حقوق محفوظ است.</span><span className="en">accdrop.ir</span></div>
      </div>
    </footer>
  );
}

export function MobileBar() {
  const { cart, openSearch, setView } = useStore();
  const { user } = useAccount();
  // Checkout has its own sticky pay bar.
  if (usePathname() === "/checkout") return null;
  return (
    <nav className="mbar" aria-label="ناوبری موبایل">
      <Link href="/services"><Icon id="grid" />سرویس‌ها</Link>
      <button onClick={openSearch}><Icon id="search" />جست‌وجو</button>
      <Link href={user ? "/account" : "/login"}><Icon id="user" />{user ? "حساب من" : "ورود"}</Link>
      <button onClick={() => setView("cart")}><Icon id="bag" /><span>سبد <span className="num">({fa(cart.length)})</span></span></button>
    </nav>
  );
}
