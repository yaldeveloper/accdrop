import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { CSSProperties } from "react";
import { loadCatalog } from "@/lib/server/catalog";
import { PRICES_UPDATED, PRODUCTS, brandOf, variantsOf, deliveryOf, deliveryTypes, familySoldOut, isOut, isSub, listed, minPrice, optionLabel, planKeys, priceOf, soldOut, type DeliveryType, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { seoOf } from "@/lib/seo";
import { CONTENT, contentOf, productByOldSlug, productBySlug, productHref } from "@/lib/content";
import { fa, money } from "@/lib/format";
import { SHELVES, shelfOf } from "@/lib/shelves";
import { daysOf, termOf } from "@/lib/terms";
import { versionsOf } from "@/lib/versions";
import { needOf, receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { logoOf } from "@/lib/logos";
import { lookOf } from "@/lib/looks";
import { Icon, ProductMark } from "@/components/brand";
import { ProductWall } from "@/components/product-wall";
import { Configurator } from "@/components/configurator";
import { ProductGrid } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { Crumbs } from "@/components/ui";
import { shelfHref } from "@/lib/shelf-pages";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";
import { reviewSnippet } from "@/lib/server/reviews";

export const dynamicParams = true;
export const revalidate = 60;

const bySlug = (slug: string) => productBySlug(PRODUCTS, slug);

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
  return pageMeta({ title, description, path: `/${c.slug}`, image: `/og/${c.slug}.png` });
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

/** Services known to refuse Iranian internet, so their pages say what using them from Iran takes. */
const IRAN_BLOCKED = /chatgpt|openai|gemini|google|claude|anthropic|grok|xai|perplexity|cursor|copilot|github|canva|figma|grammarly|spotify|netflix|youtube|coursera|zoom|elevenlabs|adobe/i;

const blocked = (p: Product) => IRAN_BLOCKED.test(`${p.maker} ${p.name}`);

/** What to have ready before paying, so nobody buys something they can't activate. */
function needsFor(p: Product, extra: string[] | undefined, known: boolean): string[] {
  // A product with no copy of its own may not be an account at all: nothing is said about one.
  const types = deliveryTypes(p).filter((t) => known || t !== "ready");
  return [
    ...(extra ?? types.map((t) => (types.length > 1 ? `${deliveryOf(p, t).title}: ` : "") + needOf(p, t))),
    ...(blocked(p) ? [`اینترنت بدون محدودیت، چون ${p.maker || p.name} اینترنت ایران را محدود کرده است.`] : []),
    "کارت بانکی خودتان، برای پرداخت کارت به کارت.",
  ];
}

function faqFor(p: Product): [string, string][] {
  const w = warrantyOf(p), t = deliveryTypes(p)[0], months = planKeys(p);
  return [
    [`تحویل ${p.name} چقدر زمان می‌برد؟`, `${whenOf(p, t)}، پس از تأیید پرداخت. رسیدها هر روز از ۹ صبح تا ۱۲ شب بررسی می‌شوند و وضعیت سفارش در حساب کاربری شما نمایش داده می‌شود.`],
    ["اگر محصول تحویل‌شده کار نکند چه می‌شود؟", `عوضش می‌کنیم یا کل پولتان را برمی‌گردانیم. گارانتی این محصول: ${w.label}. ${w.note}`],
    ...(blocked(p) ? [[`برای استفاده از ${p.name} در ایران چه لازم است؟`, `${p.maker || p.name} اینترنت ایران را محدود کرده است، پس موقع استفاده به اینترنت بدون محدودیت نیاز دارید. برای اینکه حساب سالم بماند، همیشه با لوکیشن یک کشور ثابت وارد شوید و مدام کشور عوض نکنید.`] as [string, string]] : []),
    ...(isSub(p) && daysOf(p, months[0]) !== null ? [["چگونه تمدید کنم؟", `در پایان دوره، از بخش «اشتراک‌های من» در حساب کاربری روی «تمدید» بزنید${months.length > 1 ? "؛ می‌توانید مدت دیگری هم انتخاب کنید" : ""}. تمدید خودکار وجود ندارد و بدون سفارش شما مبلغی کسر نمی‌شود.`] as [string, string]] : []),
    ["پرداخت چگونه انجام می‌شود؟", "با همان کارت بانکی خودتان، کارت به کارت: مبلغ را به کارت اک‌دراپ واریز و شماره پیگیری را ثبت می‌کنید. کارت ارزی، پی‌پال یا حساب خارجی لازم نیست."],
  ];
}

/** How large the name can be set without running into the mark beside it. */
function nameSize(name: string) {
  const word = Math.max(...name.split(/\s+/).map((w) => w.length));
  return word <= 8 && name.length <= 18 ? "s" : word <= 11 && name.length <= 28 ? "m" : "l";
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  await loadCatalog();
  const slug = (await params).slug, p = bySlug(slug);
  if (!p) {
    // An imported product's first address was its id (/kp-692); after its slug is renamed, that address moves with it.
    const moved = productByOldSlug(PRODUCTS, slug);
    if (moved) permanentRedirect(productHref(moved));
    notFound();
  }
  const c = contentOf(p), shelf = shelfOf(p), seo = seoOf(p.id), logo = logoOf(p), [bg, ink, mark] = lookOf(shelf);
  const months = planKeys(p), types = deliveryTypes(p), versions = versionsOf(p);
  const rows = versions.flatMap((v) => v.offers.map((o) => ({ v, o })));
  // Delivery speed is stated once, from the measured time (whenOf), not as a slogan in the list.
  const included = p.includes.map((x) => x.replace(/،?\s*تحویل (خودکار|فوری)( و فوری)?/, "").trim()).filter(Boolean);
  const asked = new Set<string>();
  const faq = [...(seo?.faq ?? []), ...faqFor(p)].filter(([q]) => !asked.has(q) && asked.add(q));
  const others = listed().filter((x) => brandOf(x) !== brandOf(p) && !familySoldOut(x));
  const needs = needsFor(p, seo?.needs, !!seo), fit = seo?.fit ?? [];
  const dir = /[آ-ی]/.test(p.name) ? "rtl" : undefined; // «iTunes ترکیه» reads from the right
  const jump = ([
    fit.length > 0 && ["s-fit", "به درد شما می‌خورد؟"], seo && ["s-ftr", "امکانات"], rows.length > 1 && ["s-cmp", "پلن‌ها"],
    ["s-need", "قبل از خرید"], ["s-del", "بعد از پرداخت"], ["s-war", "گارانتی"], ["s-faq", "سؤالات"],
  ] as (false | undefined | [string, string])[]).filter((x) => !!x);
  const related = [...others.filter((x) => shelfOf(x) === shelf), ...others.filter((x) => shelfOf(x) !== shelf)].slice(0, 4);

  const url = abs(`/${c.slug}`), image = abs(`/og/${c.slug}.png`);
  const options = months.flatMap((m) => types.filter((t) => p.plans[m]?.[t]).map((t) => ({ m, t, price: priceOf({ id: p.id, plan: m, type: t }).price, out: isOut(p, m, t) })));
  const open = options.filter((o) => !o.out), shown = open.length ? open : options;
  const stock = (out: boolean) => `https://schema.org/${out ? "OutOfStock" : "InStock"}`;
  // Prices are checked against the supplier every day; a month ahead is the longest a listed price is promised.
  const validUntil = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  // Delivered online to the order page: no shipping cost, and the time is the product's own delivery time.
  const shipping = {
    "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "IRR" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "IR" },
    deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: p.etaMinutes > 1440 ? Math.ceil(p.etaMinutes / 1440) : 1, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" } },
  };
  const rated = await reviewSnippet(variantsOf(p).map((x) => x.id));
  const jsonLd = [
    {
      "@type": "Product", "@id": `${url}#product`, name: c.faName ? `${p.name} (${c.faName})` : p.name, alternateName: [p.name, c.faName].filter(Boolean),
      description: [p.description || c.intro, seo?.about[0]].filter(Boolean).join(" "), image: [image], url,
      brand: { "@type": "Brand", name: p.maker || p.name }, sku: p.id, mpn: p.id, category: SHELVES[shelf],
      ...(rated ? {
        aggregateRating: { "@type": "AggregateRating", ratingValue: rated.avg, reviewCount: rated.count, bestRating: 5, worstRating: 1 },
        review: rated.reviews.map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: new Date(r.at).toISOString().slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 } })),
      } : {}),
      offers: {
        "@type": "AggregateOffer", priceCurrency: "IRR", lowPrice: Math.min(...shown.map((o) => o.price)) * 10, highPrice: Math.max(...shown.map((o) => o.price)) * 10,
        offerCount: shown.length, availability: stock(!open.length), url, seller: { "@id": ORG_ID },
        offers: options.map((o) => ({
          "@type": "Offer", name: `${[p.name, isSub(p) ? termOf(p, o.m) : optionLabel(p, o.m), deliveryOf(p, o.t).title].filter(Boolean).join("، ")}`, priceCurrency: "IRR", price: o.price * 10,
          priceValidUntil: validUntil, itemCondition: "https://schema.org/NewCondition", availability: stock(o.out), url: `${url}?plan=${o.m}&type=${o.t}`, seller: { "@id": ORG_ID },
          shippingDetails: shipping,
        })),
      },
    },
    breadcrumbLd([[SHELVES[shelf], shelfHref(shelf)], [p.name, `/${c.slug}`]]),
    { "@type": "WebPage", "@id": `${url}#page`, url, name: keywordOf(p), inLanguage: "fa-IR", dateModified: PRICES_UPDATED.iso, isPartOf: { "@id": WEBSITE_ID }, mainEntity: { "@id": `${url}#product` }, primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 } },
    { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <main className="wrap pdp">
      <JsonLd nodes={jsonLd} />
      {/* The page's header and the site's read as one surface, from the first paint. */}
      <style>{`:root{--hd-bg:${bg};--hd-ink:${ink}}`}</style>
      <div className="pdp-g">
        <header className="pdp-h" data-l={nameSize(p.name)} style={{ "--b": bg, "--i": ink, "--m": mark } as CSSProperties}>
          {logo ? <ProductWall logo={logo} color={mark} /> : <ProductMark id={p.id} className="pdp-m" />}
          <Crumbs items={[[SHELVES[shelf], shelfHref(shelf)], [p.name]]} />
          <h1><bdi dir={dir}>{p.name}</bdi></h1>
          <p>{p.description || c.intro}</p>
          {included.length > 0 && <>
            <h2 className="sr">آنچه دریافت می‌کنید</h2>
            <ul>{included.map((x) => <li key={x}><Icon id="check" /><span>{x}</span></li>)}</ul></>}
        </header>
        <Configurator key={p.id} product={publicProduct(p)} />

        <div className="pdp-b" style={{ "--b": bg, "--i": ink, "--m": mark } as CSSProperties}>
          <nav className="jump" aria-label="بخش‌های این صفحه"><ul>{jump.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ul></nav>

          {fit.length > 0 && (
            <section aria-labelledby="s-fit">
              <h2 id="s-fit">به درد شما می‌خورد؟</h2>
              <div className="fit">
                <div className="yes"><h3>بخرید، اگر</h3><ul>{fit.map((x) => <li key={x}><Icon id="check" /><span>{x}</span></li>)}</ul></div>
                {!!seo?.unfit?.length && <div><h3>نخرید، اگر</h3><ul>{seo.unfit.map((x) => <li key={x}><Icon id="x" /><span>{x}</span></li>)}</ul></div>}
              </div>
            </section>
          )}

          {seo && (
            <section aria-labelledby="s-ftr">
              <h2 id="s-ftr">چه امکاناتی می‌گیرید؟</h2>
              <dl className="feat">{seo.features.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
              <div className="plat"><h3>کجا کار می‌کند؟</h3><ul>{seo.platforms.map((x) => <li key={x}>{x}</li>)}</ul></div>
            </section>
          )}

          {!!seo?.freeVsPaid.length && (
            <section aria-labelledby="s-fvp">
              <h2 id="s-fvp">چه فرقی با نسخه رایگان دارد؟</h2>
              <table className="fvp">
                <thead><tr><th scope="col"><span className="sr">ویژگی</span></th><th scope="col">رایگان</th><th scope="col"><bdi>{p.name}</bdi></th></tr></thead>
                <tbody>{seo.freeVsPaid.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
              </table>
            </section>
          )}

          {seo && (
            <section className="uses" aria-labelledby="s-use">
              <h2 id="s-use">با آن چه کار می‌کنید؟</h2>
              <dl>{seo.uses.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
            </section>
          )}

          {rows.length > 1 && (
            <section aria-labelledby="s-cmp">
              <h2 id="s-cmp">همه پلن‌ها کنار هم</h2>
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

          <section aria-labelledby="s-need">
            <h2 id="s-need">قبل از خرید، این‌ها را آماده کنید</h2>
            <ul className="need">{needs.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>

          <section aria-labelledby="s-del">
            <h2 id="s-del">بعد از پرداخت چه اتفاقی می‌افتد؟</h2>
            {types.map((t) => (
              <div key={t} className="way">
                {types.length > 1 && <h3>{deliveryOf(p, t).title}</h3>}
                <ol>{stepsFor(p, t).map((x) => <li key={x}>{x}</li>)}</ol>
              </div>
            ))}
          </section>

          <section className="war" aria-labelledby="s-war">
            <h2 id="s-war">گارانتی: اگر کار نکرد چه می‌شود؟</h2>
            <b>{warrantyOf(p).label}</b>
            <p>{warrantyOf(p).note}</p>
            <p>منصرف شدید؟ تا وقتی چیزی تحویل نگرفته‌اید، سفارش را لغو کنید تا کل مبلغ برگردد. <Link className="link" href="/guarantee">شرایط کامل گارانتی</Link></p>
          </section>

          {(seo || c.intro) && (
            <section aria-labelledby="s-abt">
              <h2 id="s-abt">درباره <bdi dir={dir}>{p.name}</bdi></h2>
              {(seo?.about ?? [c.intro]).map((t) => <p key={t}>{t}</p>)}
            </section>
          )}

          <Reviews productId={p.id} name={p.name} />

          <section aria-labelledby="s-faq">
            <h2 id="s-faq">سؤالات متداول</h2>
            <div className="qa">{faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
          </section>
        </div>
      </div>

      <section className="sec" aria-labelledby="s-rel">
        <div className="sec-h"><h2 id="s-rel">شاید این‌ها را هم بخواهید</h2></div>
        <ProductGrid items={related.map(publicProduct)} list="related" />
      </section>
    </main>
  );
}
