import type { Metadata } from "next";
import Link from "next/link";
import { brandOf, familySoldOut, kindOf, listed, planKeys, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { SHOP_FAQ } from "@/lib/faq";
import { fa, money } from "@/lib/format";
import { logoOf } from "@/lib/logos";
import { shelfOf, shelves, SHELF_ICON } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { Icon } from "@/components/brand";
import { BudgetFinder } from "@/components/budget-finder";
import { GiftPicker } from "@/components/gift-picker";
import { HeroSlides } from "@/components/hero-slides";
import { ProductGrid } from "@/components/product-card";
import { ProductLogo } from "@/components/ui";
import { untimed } from "@/lib/terms";
import { cardPrice } from "@/lib/versions";
import { TrackList } from "@/components/track";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini، اسپاتیفای و سرویس‌های جهانی با تومان" },
  alternates: { canonical: "/" },
};

/** Curated order of the first products until there are enough real sales to rank. */
const PICKS = ["chatgpt", "gemini", "claude-pro-renew", "canva-pro", "capcut", "spotify", "tgpremium", "perplexity", "linkedin", "microsoft-365", "duolingo", "itunes-us"];

export default async function Home() {
  await loadCatalog();
  const open = listed().filter((p) => !familySoldOut(p) && shelfOf(p) !== "vpn");
  const byId = (ids: string[]) => ids.map((id) => open.find((p) => brandOf(p) === id)).filter((p): p is Product => !!p);
  const sold = byId(await popularIds());
  const ranked = sold.length >= 4;
  // Imported products still under the supplier's own title are sold on their shelf, not shown off here.
  const titled = open.filter((p) => !untimed(p, planKeys(p)[0]));
  const top = [...new Set([...(ranked ? sold : byId(PICKS)), ...titled])].slice(0, 8);
  // Categories with what they start at and the marks of the products in stock.
  const cats = shelves().filter((c) => c.key !== "vpn").map((c) => {
    const items = titled.filter((p) => shelfOf(p) === c.key);
    return { ...c, from: items.length ? Math.min(...items.map((p) => cardPrice(p).price)) : null, marks: items.filter((p, i) => logoOf(p) && items.findIndex((x) => logoOf(x) === logoOf(p)) === i).slice(0, 3) };
  });
  // One slide per kind of service, so the hero shows how wide the shop is.
  const slides = [...top, ...titled].filter((p, i, a) => a.findIndex((x) => shelfOf(x) === shelfOf(p)) === i && !["gift", "other"].includes(shelfOf(p)) && logoOf(p)).slice(0, 3);
  const gifts = open.filter((p) => kindOf(p) === "gift");
  const budget = titled.filter((p) => kindOf(p) !== "gift");
  const faq = [SHOP_FAQ[0].items[0], SHOP_FAQ[1].items[0], SHOP_FAQ[1].items[1], SHOP_FAQ[2].items[0]];
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": "https://accdrop.ir/#org", name: "AccDrop", alternateName: "اک‌دراپ", url: "https://accdrop.ir/", logo: "https://accdrop.ir/brand/wordmark.svg", email: "hello@accdrop.ir" },
    { "@type": "WebSite", url: "https://accdrop.ir/", name: "اک‌دراپ", inLanguage: "fa-IR", publisher: { "@id": "https://accdrop.ir/#org" },
      potentialAction: { "@type": "SearchAction", target: "https://accdrop.ir/services?q={search_term_string}", "query-input": "required name=search_term_string" } },
  ] };
  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <HeroSlides ids={slides.map((p) => p.id)} />
      <div className="wrap">
        <section className="sec sec-first" aria-labelledby="cat-h">
          <div className="sec-h"><h2 id="cat-h">چه سرویسی لازم دارید؟</h2><Link className="more" href="/services">همه سرویس‌ها</Link></div>
          <ul className={`cats ${cats.length % 2 ? "cats-odd" : ""}`}>{cats.map((c) => (
            <li key={c.key}><Link href={`/services?c=${c.key}`}>
              <span className="cat-m" aria-hidden="true">{c.marks.length ? c.marks.map((p) => <ProductLogo key={p.id} id={p.id} size={34} />) : <Icon id={SHELF_ICON[c.key]} />}</span>
              <b>{c.title}</b>
              <small>{c.from !== null ? <>از <span className="price"><b>{money(c.from)}</b></span> تومان</> : `${fa(c.count)} سرویس`}</small>
            </Link></li>
          ))}</ul>
        </section>

        <section className="sec" aria-labelledby="top-h">
          <div className="sec-h">
            <div><h2 id="top-h">{ranked ? "محبوب‌ترین اشتراک‌ها" : "پیشنهاد اک‌دراپ"}</h2>{ranked && <p>بر اساس سفارش‌های ۹۰ روز گذشته</p>}</div>
            <Link className="more" href="/services">همه</Link>
          </div>
          <ProductGrid items={top.map(publicProduct)} list="home_top" />
          <TrackList name="home_top" ids={top.map((p) => p.id)} />
        </section>

        {gifts.length > 0 && <GiftPicker ids={gifts.map((p) => p.id)} />}
        {budget.length > 3 && <BudgetFinder ids={budget.map((p) => p.id)} />}

        <section className="sec trust trust-lime" aria-labelledby="t-h">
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
