import type { Metadata } from "next";
import { abs, JsonLd, organizationLd, pageMeta, websiteLd } from "@/lib/site";
import { contentOf, productHref } from "@/lib/content";
import Link from "next/link";
import { brandOf, familySoldOut, listed, planKeys, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { SHOP_FAQ } from "@/lib/faq";
import { fa, money } from "@/lib/format";
import { heroSlides } from "@/lib/hero";
import { aiJobs } from "@/lib/ai-jobs";
import { logoOf } from "@/lib/logos";
import { shelfOf, shelves, SHELF_ICON } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { Icon } from "@/components/brand";
import { BrandDrop } from "@/components/brand-drop";
import { AiJobs } from "@/components/ai-jobs";
import { HeroWall } from "@/components/hero-wall";
import { ProductGrid } from "@/components/product-card";
import { ProductLogo } from "@/components/ui";
import { untimed } from "@/lib/terms";
import { cardPrice } from "@/lib/versions";
import { TrackList } from "@/components/track";
import { RecentReviews } from "@/components/reviews";
import { recentReviews } from "@/lib/server/reviews";
import { shelfHref } from "@/lib/shelf-pages";
import { HOME_GUIDE } from "@/lib/shelf-guides";
import { Rich } from "@/components/rich";
import { allPosts } from "@/lib/server/blog";
import { HomeBlog } from "@/components/post-card";

export const revalidate = 60;
export const metadata: Metadata = pageMeta({
  title: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini، اسپاتیفای و سرویس‌های جهانی با تومان", absolute: true, path: "/",
  description: "خرید اکانت ChatGPT Plus، Gemini، Claude، اسپاتیفای، CapCut، LinkedIn Premium، تلگرام پرمیوم و گیفت کارت با تومان؛ بدون کارت ارزی، تحویل در صفحه سفارش، گارانتی مشخص و پشتیبانی فارسی.",
});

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
  const logos = [...new Set(open.map(logoOf).filter((l): l is string => !!l))].slice(0, 24);
  const jobs = aiJobs(open);
  const reviews = await recentReviews();
  const guides = (await allPosts()).slice(0, 4);
  const faq = [SHOP_FAQ[0].items[0], SHOP_FAQ[1].items[2], SHOP_FAQ[1].items[1], SHOP_FAQ[2].items[0]];
  const ld = [organizationLd(), websiteLd(),
    { "@type": "ItemList", "@id": `${abs("/")}#top`, name: "پیشنهاد اک‌دراپ", itemListElement: top.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(productHref(p)), name: contentOf(p).faName ? `${p.name} (${contentOf(p).faName})` : p.name })) },
    { "@type": "FAQPage", "@id": `${abs("/")}#faq`, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }];
  return (
    <main className="home">
      <JsonLd nodes={ld} />
      <HeroWall slides={heroSlides([...new Set([...top, ...titled])])} />
      <div className="wrap">
        <section className="sec sec-first" aria-labelledby="cat-h">
          <div className="sec-h"><h2 id="cat-h">دنبال چه سرویسی هستید؟</h2><Link className="more" href="/services">همه سرویس‌ها</Link></div>
          <ul className={`cats ${cats.length % 2 ? "cats-odd" : ""}`}>{cats.map((c) => (
            <li key={c.key}><Link href={shelfHref(c.key)}>
              <span className="cat-m" aria-hidden="true">{c.marks.length ? c.marks.map((p) => <ProductLogo key={p.id} id={p.id} size={34} />) : <Icon id={SHELF_ICON[c.key]} />}</span>
              <b>{c.title}</b>
              <small>{c.from !== null ? <>از <span className="price"><b>{money(c.from)}</b></span> تومان</> : `${fa(c.count)} سرویس`}</small>
            </Link></li>
          ))}</ul>
        </section>

        <section className="sec" aria-labelledby="top-h">
          <div className="sec-h">
            <div><h2 id="top-h">{ranked ? "محبوب‌ترین اشتراک‌ها" : "پیشنهاد اک‌دراپ"}</h2><p>{ranked ? "بر اساس سفارش‌های ۹۰ روز گذشته" : "قیمت‌ها به تومان و به‌روز با نرخ امروز دلار"}</p></div>
            <Link className="more" href="/services">همه سرویس‌ها</Link>
          </div>
          <ProductGrid items={top.map(publicProduct)} list="home_top" />
          <TrackList name="home_top" ids={top.map((p) => p.id)} />
        </section>

        {jobs.length > 0 && <AiJobs jobs={jobs} />}

      </div>

      <BrandDrop logos={logos} />

      <div className="wrap">
        <section className="sec trust trust-lime" aria-labelledby="t-h">
          <h2 id="t-h">سه قدم تا اشتراک، بدون کارت ارزی</h2>
          <ol>
            <li><b>انتخاب کنید</b><p>قبل از پرداخت دقیقاً می‌بینید چه می‌گیرید: اکانت آماده، کد، یا فعال‌سازی روی حساب خودتان. زمان تحویل و گارانتی هم همان‌جا نوشته شده.</p></li>
            <li><b>کارت به کارت کنید</b><p>با هر کارت بانکی، مبلغ دقیق را واریز و شماره پیگیری را ثبت کنید. رسیدها هر روز از ۹ صبح تا ۱۲ شب، معمولاً در کمتر از یک ساعت تأیید می‌شوند.</p></li>
            <li><b>تحویل بگیرید</b><p>کد، لینک یا اطلاعات ورود در صفحه سفارش ظاهر می‌شود. کار نکرد؟ عوضش می‌کنیم یا کل پولتان را برمی‌گردانیم.</p></li>
          </ol>
          <p className="trust-l"><Link className="link" href="/guarantee">شرایط گارانتی و بازگشت وجه</Link></p>
        </section>

        {reviews && <RecentReviews data={reviews} />}

        <HomeBlog posts={guides} />

        <section className="sec hg" aria-labelledby="g-h">
          <div className="hg-h">
            <h2 id="g-h">{HOME_GUIDE.h2}</h2>
            <div>{HOME_GUIDE.intro.map((t) => <p key={t}>{t}</p>)}</div>
          </div>
          <ul className="hg-g">{HOME_GUIDE.parts.map((g) => (
            <li key={g.h3}>
              <span className="hg-i" aria-hidden="true"><Icon id={SHELF_ICON[g.shelf]} /></span>
              <h3><Link href={shelfHref(g.shelf)}>{g.h3}</Link></h3>
              <Rich text={g.p} />
              <Link className="hg-m" href={shelfHref(g.shelf)}>مقایسه قیمت‌ها<Icon id="left" /></Link>
            </li>
          ))}</ul>
        </section>

        <section className="sec faq2" aria-labelledby="f-h">
          <div className="sec-h"><h2 id="f-h">سؤالات متداول</h2><Link className="more" href="/faq">همه سؤالات<Icon id="left" /></Link></div>
          <div className="qa">{faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
        </section>
      </div>
    </main>
  );
}
