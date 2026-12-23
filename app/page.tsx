import type { Metadata } from "next";
import Link from "next/link";
import { brandOf, familySoldOut, listed, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { SHOP_FAQ } from "@/lib/faq";
import { fa } from "@/lib/format";
import { shelfOf, shelves, SHELF_ICON, type Shelf } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { Icon } from "@/components/brand";
import { ProductGrid } from "@/components/product-card";
import { cardHref, nameOf } from "@/lib/cards";
import { ProductLogo } from "@/components/ui";
import { TrackList } from "@/components/track";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini، اسپاتیفای و سرویس‌های جهانی با تومان" },
  alternates: { canonical: "/" },
};

/** Curated order for the shortcuts and, until there are enough real sales to rank, for the first products. */
const PICKS = ["chatgpt", "gemini", "claude-pro-renew", "canva-pro", "capcut", "spotify", "tgpremium", "perplexity", "linkedin", "microsoft-365", "duolingo", "itunes-us"];
const SHORT: Record<string, string> = { chatgpt: "ChatGPT", gemini: "Gemini", "claude-pro-renew": "Claude", "canva-pro": "Canva", capcut: "CapCut", spotify: "Spotify", tgpremium: "Telegram", "microsoft-365": "Microsoft", duolingo: "Duolingo", linkedin: "LinkedIn", perplexity: "Perplexity" };

export default async function Home() {
  await loadCatalog();
  const all = listed();
  const open = all.filter((p) => !familySoldOut(p));
  const byId = (ids: string[]) => ids.map((id) => open.find((p) => brandOf(p) === id)).filter((p): p is Product => !!p);
  const quick = byId(PICKS).slice(0, 6);
  const sold = byId(await popularIds());
  const ranked = sold.length >= 4;
  const top = [...new Set([...(ranked ? sold : byId(PICKS)), ...open])].slice(0, 8);
  const cats = shelves();
  // Two more shelves with the most products left to show, so the page keeps going with real products and not with claims.
  const rows = cats.map((c) => ({ ...c, items: open.filter((p) => shelfOf(p) === c.key && !top.includes(p)) }))
    .filter((r) => r.items.length >= 2).sort((a, b) => b.items.length - a.items.length).slice(0, 3);
  const faq = [SHOP_FAQ[0].items[0], SHOP_FAQ[1].items[0], SHOP_FAQ[1].items[1], SHOP_FAQ[2].items[0]];
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": "https://accdrop.ir/#org", name: "AccDrop", alternateName: "اک‌دراپ", url: "https://accdrop.ir/", logo: "https://accdrop.ir/brand/wordmark.svg", email: "hello@accdrop.ir" },
    { "@type": "WebSite", url: "https://accdrop.ir/", name: "اک‌دراپ", inLanguage: "fa-IR", publisher: { "@id": "https://accdrop.ir/#org" },
      potentialAction: { "@type": "SearchAction", target: "https://accdrop.ir/services?q={search_term_string}", "query-input": "required name=search_term_string" } },
  ] };
  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="wrap">
        <section className="hero3 on-dark" aria-labelledby="h1">
          <div className="hero3-t">
            <h1 id="h1">اشتراک‌های جهانی،<br />پرداخت ایرانی</h1>
            <p>خرید و تمدید اشتراک سرویس‌های محبوب با پرداخت تومانی</p>
            <Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link>
          </div>
          <div className="hero3-v" aria-hidden="true">
            {/* The three drops of the AccDrop logo, each carrying a real product. */}
            {quick.slice(0, 3).map((p) => <span key={p.id}><ProductLogo id={p.id} size={100} /></span>)}
          </div>
        </section>

        <nav className="quick" aria-label="دسترسی سریع به سرویس‌ها">
          <ul>{quick.map((p) => (
            <li key={p.id}><Link href={cardHref(p)}><ProductLogo id={p.id} size={52} /><span className="en">{SHORT[p.id] ?? nameOf(p)}</span></Link></li>
          ))}</ul>
        </nav>

        <section className="sec sec-first" aria-labelledby="top-h">
          <div className="sec-h">
            <div><h2 id="top-h">{ranked ? "محبوب‌ترین اشتراک‌ها" : "پیشنهاد اک‌دراپ"}</h2>{ranked && <p>بر اساس سفارش‌های ۹۰ روز گذشته</p>}</div>
            <Link className="more" href="/services">همه {fa(all.length)} سرویس<Icon id="left" /></Link>
          </div>
          <ProductGrid items={top.map(publicProduct)} list="home_top" />
          <TrackList name="home_top" ids={top.map((p) => p.id)} />
        </section>

        <section className="sec" aria-labelledby="cat-h">
          <div className="sec-h"><h2 id="cat-h">دسته‌بندی سرویس‌ها</h2></div>
          <ul className="cats">{cats.map((c) => (
            <li key={c.key}><Link href={`/services?c=${c.key}`}>
              <Icon id={SHELF_ICON[c.key as Shelf]} /><span><b>{c.title}</b><small>{fa(c.count)} سرویس</small></span>
            </Link></li>
          ))}</ul>
        </section>

        {rows.map((r) => (
          <section className="sec" key={r.key} aria-labelledby={`r-${r.key}`}>
            <div className="sec-h"><h2 id={`r-${r.key}`}>{r.title}</h2><Link className="more" href={`/services?c=${r.key}`}>مشاهده همه<Icon id="left" /></Link></div>
            <ProductGrid items={r.items.slice(0, 4).map(publicProduct)} list={`home_${r.key}`} />
          </section>
        ))}

        <section className="sec trust" aria-labelledby="t-h">
          <h2 id="t-h">خرید از اک‌دراپ چگونه انجام می‌شود؟</h2>
          <ol>
            <li><b>پلن را انتخاب کنید</b><p>روش تحویل، زمان تحویل و مدت گارانتی هر پلن پیش از پرداخت مشخص است.</p></li>
            <li><b>به تومان پرداخت کنید</b><p>مبلغ را کارت به کارت کنید و رسید را ثبت کنید. بررسی رسید در ساعت کاری معمولاً کمتر از یک ساعت زمان می‌برد.</p></li>
            <li><b>سفارش را تحویل بگیرید</b><p>کد، لینک یا اطلاعات ورود در صفحه سفارش قرار می‌گیرد. اگر کار نکرد، جایگزین می‌شود یا مبلغ بازمی‌گردد.</p></li>
          </ol>
          <p className="trust-l"><Link className="link" href="/guarantee">شرایط گارانتی و بازگشت وجه</Link></p>
        </section>

        <section className="sec faq2" aria-labelledby="f-h">
          <div className="sec-h"><h2 id="f-h">سؤالات متداول</h2><Link className="more" href="/faq">همه سؤالات<Icon id="left" /></Link></div>
          <div className="qa">{faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
        </section>
      </div>
    </main>
  );
}
