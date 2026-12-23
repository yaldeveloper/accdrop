import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { loadCatalog } from "@/lib/server/catalog";
import { PRICES_UPDATED, PRODUCTS, brandOf, deliveryOf, deliveryTypes, familySoldOut, isOut, isSub, listed, minPrice, optionLabel, planKeys, priceOf, soldOut, type DeliveryType, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { seoOf } from "@/lib/seo";
import { CONTENT, contentOf, productHref } from "@/lib/content";
import { fa, money } from "@/lib/format";
import { SHELVES, shelfOf } from "@/lib/shelves";
import { termOf } from "@/lib/terms";
import { versionsOf } from "@/lib/versions";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { logoOf } from "@/lib/logos";
import { lookOf } from "@/lib/looks";
import { Icon, ProductMark } from "@/components/brand";
import { ProductWall } from "@/components/product-wall";
import { Configurator } from "@/components/configurator";
import { ProductGrid } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { Crumbs } from "@/components/ui";

export const dynamicParams = true;
export const revalidate = 60;

const bySlug = (slug: string) => PRODUCTS.find((p) => CONTENT[p.id]?.slug === slug);

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: CONTENT[p.id].slug }));
}

const keywordOf = (p: Product) => contentOf(p).keyword ?? `خرید اکانت ${p.name}`;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await loadCatalog();
  const p = bySlug((await params).slug);
  if (!p) return {};
  const c = contentOf(p), kw = keywordOf(p), t = deliveryTypes(p)[0];
  const title = `${kw.includes(c.faName) ? kw : `${kw} (${c.faName})`}، ${soldOut(p) ? "مشخصات و گارانتی" : `از ${money(minPrice(p))} تومان`}`;
  const description = `${kw} با پرداخت تومانی${soldOut(p) ? "" : `، از ${money(minPrice(p))} تومان`}. ${deliveryOf(p, t).title}، تحویل ${whenOf(p, t)}، ${warrantyOf(p).label}.`;
  return {
    title, description,
    alternates: { canonical: `/${c.slug}` },
    openGraph: { title, description, url: `/${c.slug}`, type: "website", locale: "fa_IR", siteName: "AccDrop" },
  };
}

/** What happens after payment, for one delivery method. */
function stepsFor(p: Product, t: DeliveryType): string[] {
  const when = whenOf(p, t);
  const got = p.types?.[t]?.title ?? receiveOf(p, t).title;
  switch (t) {
    case "own": return [
      p.ask?.password ? `هنگام تسویه حساب، ایمیل و رمز حساب ${p.maker} خود را وارد می‌کنید؛ فعال‌سازی این محصول فقط با ورود به حساب ممکن است.` : `هنگام تسویه حساب، ${p.ask?.short ?? "ایمیل"} حساب ${p.maker} خود را وارد می‌کنید. رمز لازم نیست.`,
      `پس از تأیید پرداخت، اشتراک روی همان حساب فعال می‌شود (${when}).`,
      p.howTo ?? "نتیجه را در صفحه سفارش می‌بینید."];
    case "username": return ["هنگام تسویه حساب، نام کاربری تلگرام گیرنده را وارد می‌کنید. کد ورود یا رمز لازم نیست.", `پس از تأیید پرداخت، روی همان حساب فعال می‌شود (${when}).`];
    default: return [
      `پس از تأیید پرداخت، «${got}» در صفحه سفارش و حساب کاربری شما قرار می‌گیرد (${when}).`,
      p.howTo ?? (t === "code" ? `کد را روی حساب ${p.maker} خود وارد می‌کنید.` : "با اطلاعات تحویل‌شده وارد حساب می‌شوید."),
      ...(t === "shared" ? ["این حساب با چند نفر مشترک است؛ رمز آن را تغییر ندهید."] : [])];
  }
}

function faqFor(p: Product): [string, string][] {
  const w = warrantyOf(p), t = deliveryTypes(p)[0], months = planKeys(p);
  return [
    [`تحویل ${p.name} چقدر زمان می‌برد؟`, `${whenOf(p, t)}، پس از تأیید پرداخت. رسیدها هر روز از ۹ صبح تا ۱۲ شب بررسی می‌شوند و وضعیت سفارش در حساب کاربری شما نمایش داده می‌شود.`],
    ["اگر محصول تحویل‌شده کار نکند چه می‌شود؟", `آن را جایگزین می‌کنیم یا کل مبلغ را بازمی‌گردانیم. گارانتی این محصول: ${w.label}. ${w.note}`],
    ...(isSub(p) ? [["چگونه تمدید کنم؟", `در پایان دوره، از بخش «اشتراک‌های من» در حساب کاربری روی «تمدید» بزنید${months.length > 1 ? "؛ می‌توانید مدت دیگری هم انتخاب کنید" : ""}. تمدید خودکار وجود ندارد و بدون سفارش شما مبلغی کسر نمی‌شود.`] as [string, string]] : []),
    ["پرداخت چگونه انجام می‌شود؟", "به تومان و کارت به کارت: مبلغ را به کارت اک‌دراپ واریز و رسید را ثبت می‌کنید. به کارت بانکی ارزی یا حساب خارجی نیازی نیست."],
  ];
}

/** How large the name can be set without running into the mark beside it. */
function nameSize(name: string) {
  const word = Math.max(...name.split(/\s+/).map((w) => w.length));
  return word <= 8 && name.length <= 18 ? "s" : word <= 11 && name.length <= 28 ? "m" : "l";
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  await loadCatalog();
  const p = bySlug((await params).slug);
  if (!p) notFound();
  const c = contentOf(p), shelf = shelfOf(p), seo = seoOf(p.id), logo = logoOf(p), [bg, ink, mark] = lookOf(shelf);
  const months = planKeys(p), types = deliveryTypes(p), versions = versionsOf(p);
  const rows = versions.flatMap((v) => v.offers.map((o) => ({ v, o })));
  // Delivery speed is stated once, from the measured time (whenOf), not as a slogan in the list.
  const included = p.includes.map((x) => x.replace(/،?\s*تحویل (خودکار|فوری)( و فوری)?/, "").trim()).filter(Boolean);
  const asked = new Set<string>();
  const faq = [...(seo?.faq ?? []), ...faqFor(p)].filter(([q]) => !asked.has(q) && asked.add(q));
  const others = listed().filter((x) => brandOf(x) !== brandOf(p) && !familySoldOut(x));
  const related = [...others.filter((x) => shelfOf(x) === shelf), ...others.filter((x) => shelfOf(x) !== shelf)].slice(0, 4);

  const url = `https://accdrop.ir/${c.slug}`;
  const options = months.flatMap((m) => types.filter((t) => p.plans[m]?.[t]).map((t) => ({ m, t, price: priceOf({ id: p.id, plan: m, type: t }).price, out: isOut(p, m, t) })));
  const open = options.filter((o) => !o.out), shown = open.length ? open : options;
  const stock = (out: boolean) => `https://schema.org/${out ? "OutOfStock" : "InStock"}`;
  const jsonLd = [
    {
      "@context": "https://schema.org", "@type": "Product", name: c.faName ? `${p.name} (${c.faName})` : p.name, description: c.intro,
      brand: { "@type": "Brand", name: p.maker }, sku: p.id, category: SHELVES[shelf],
      offers: {
        "@type": "AggregateOffer", priceCurrency: "IRR", lowPrice: Math.min(...shown.map((o) => o.price)) * 10, highPrice: Math.max(...shown.map((o) => o.price)) * 10,
        offerCount: shown.length, availability: stock(!open.length), url, seller: { "@type": "Organization", name: "AccDrop" },
        offers: options.map((o) => ({
          "@type": "Offer", name: `${[p.name, isSub(p) ? termOf(p, o.m) : optionLabel(p, o.m), deliveryOf(p, o.t).title].filter(Boolean).join("، ")}`, priceCurrency: "IRR", price: o.price * 10,
          availability: stock(o.out), url: `${url}?plan=${o.m}&type=${o.t}`,
        })),
      },
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [["خانه", "https://accdrop.ir/"], [SHELVES[shelf], `https://accdrop.ir/services?c=${shelf}`], [p.name, url]]
        .map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
    },
    { "@context": "https://schema.org", "@type": "WebPage", name: keywordOf(p), inLanguage: "fa-IR", dateModified: PRICES_UPDATED.iso, url },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <main className="wrap pdp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* The page's header and the site's read as one surface, from the first paint. */}
      <style>{`:root{--hd-bg:${bg};--hd-ink:${ink}}`}</style>
      <div className="pdp-g">
        <header className="pdp-h" data-l={nameSize(p.name)} style={{ "--b": bg, "--i": ink, "--m": mark } as CSSProperties}>
          {logo ? <ProductWall logo={logo} color={mark} /> : <ProductMark id={p.id} className="pdp-m" />}
          <Crumbs items={[[SHELVES[shelf], `/services?c=${shelf}`], [p.name]]} />
          <h1><bdi>{p.name}</bdi></h1>
          <p>{p.description || c.intro}</p>
          {included.length > 0 && <>
            <h2 className="sr">آنچه دریافت می‌کنید</h2>
            <ul>{included.map((x) => <li key={x}><Icon id="check" /><span>{x}</span></li>)}</ul></>}
        </header>
        <Configurator key={p.id} product={publicProduct(p)} />

        <div className="pdp-b">
          <section aria-labelledby="s-del">
            <h2 id="s-del">نحوه تحویل و فعال‌سازی</h2>
            {types.map((t) => (
              <div key={t} className="way">
                {types.length > 1 && <h3>{deliveryOf(p, t).title}</h3>}
                <ol>{stepsFor(p, t).map((x) => <li key={x}>{x}</li>)}</ol>
              </div>
            ))}
          </section>

          {rows.length > 1 && (
            <section aria-labelledby="s-cmp">
              <h2 id="s-cmp">مقایسه پلن‌ها</h2>
              <table className="cmp">
                <thead><tr><th scope="col">پلن</th><th scope="col">مدت</th><th scope="col">زمان تحویل</th><th scope="col">گارانتی</th><th scope="col">قیمت</th></tr></thead>
                <tbody>{rows.map(({ v, o }) => {
                  const terms = planKeys(o.p).filter((m) => o.p.plans[m]?.[o.type]).map((m) => termOf(o.p, m)), here = o.p.id === p.id;
                  return (
                    <tr key={`${o.p.id}|${o.type}`} className={here ? "on" : ""}>
                      <th scope="row"><Link href={`${productHref(o.p)}?type=${o.type}`} aria-current={here && types.length === 1 ? "page" : undefined}>{versions.length > 1 && <bdi className="en">{v.name}</bdi>}<span>{o.title}</span></Link></th>
                      <td data-l="مدت">{terms.length > 4 ? `${fa(terms.length)} گزینه` : terms.join("، ")}</td>
                      <td data-l="زمان تحویل">{whenOf(o.p, o.type)}</td>
                      <td data-l="گارانتی">{warrantyOf(o.p).label}</td>
                      <td data-l="قیمت" className="num">{o.out ? "ناموجود" : <>{terms.length > 1 && <small>از </small>}{money(o.price)} <small>تومان</small></>}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </section>
          )}

          <section className="war" aria-labelledby="s-war">
            <h2 id="s-war">گارانتی و بازگشت وجه</h2>
            <b>{warrantyOf(p).label}</b>
            <p>{warrantyOf(p).note}</p>
            <p>تا پیش از تحویل می‌توانید انصراف دهید و کل مبلغ بازمی‌گردد. <Link className="link" href="/guarantee">شرایط کامل گارانتی</Link></p>
          </section>

          {seo && (
            <section aria-labelledby="s-abt">
              <h2 id="s-abt">درباره <bdi>{p.name}</bdi></h2>
              {seo.about.map((t) => <p key={t}>{t}</p>)}
              <h3>امکانات</h3>
              <dl className="feat">{seo.features.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
              {seo.freeVsPaid.length > 0 && <>
                <h3>تفاوت با نسخه رایگان</h3>
                <table className="fvp">
                  <thead><tr><th scope="col"><span className="sr">ویژگی</span></th><th scope="col">رایگان</th><th scope="col"><bdi>{p.name}</bdi></th></tr></thead>
                  <tbody>{seo.freeVsPaid.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
                </table></>}
              <p className="plat"><b>پلتفرم‌ها:</b> {seo.platforms.join("، ")}</p>
            </section>
          )}
          {!seo && c.intro && (
            <section aria-labelledby="s-abt"><h2 id="s-abt">درباره <bdi>{p.name}</bdi></h2><p>{c.intro}</p>
              {c.forWho.length > 0 && <p><b>مناسب برای:</b> {c.forWho.join("، ")}</p>}</section>
          )}

          <Reviews productId={p.id} name={p.name} />

          <section aria-labelledby="s-faq">
            <h2 id="s-faq">سؤالات متداول</h2>
            <div className="qa">{faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
          </section>
        </div>
      </div>

      <section className="sec" aria-labelledby="s-rel">
        <div className="sec-h"><h2 id="s-rel">سرویس‌های مشابه</h2></div>
        <ProductGrid items={related.map(publicProduct)} list="related" />
      </section>
    </main>
  );
}
