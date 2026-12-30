import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { loadCatalog } from "@/lib/server/catalog";
import { PRICES_UPDATED, PRODUCTS, brandOf, variantsOf, deliveryOf, deliveryTypes, familySoldOut, isOut, isSub, listed, minPrice, optionLabel, planKeys, priceOf, soldOut, type DeliveryType, type Product } from "@/lib/catalog";
import { publicProduct } from "@/lib/catalog/public";
import { buyingOf, chooseOf } from "@/lib/buying";
import { allPosts } from "@/lib/server/blog";
import { CONTENT, contentOf, productByOldSlug, productBySlug, productHref, searchPageOf } from "@/lib/content";
import { money } from "@/lib/format";
import { SHELVES, shelfOf } from "@/lib/shelves";
import { daysOf, termOf } from "@/lib/terms";
import { familyTitle } from "@/lib/cards";
import { versionsOf } from "@/lib/versions";
import { receiveOf, warrantyOf, whenOf } from "@/lib/facts";
import { logoOf } from "@/lib/logos";
import { Icon, ProductMark } from "@/components/brand";
import { ProductWall } from "@/components/product-wall";
import { Configurator } from "@/components/configurator";
import { ProductGrid } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { DeliverySample } from "@/components/orders";
import { Crumbs } from "@/components/ui";
import { SHELF_PAGES, shelfHref } from "@/lib/shelf-pages";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";
import { reviewSnippet } from "@/lib/server/reviews";

export const dynamicParams = true;
export const revalidate = 60;

const bySlug = (slug: string) => productBySlug(PRODUCTS, slug);

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: CONTENT[p.id].slug }));
}

const keywordOf = (p: Product) => contentOf(p).keyword ?? `خرید اکانت ${p.name}`;

/** The options a page is about, with price and stock: the product's own while any is in stock; otherwise those of
 *  the other versions its price list offers, so a sold-out Gemini Plus page still says Gemini Family is for sale. */
function pageOffers(p: Product) {
  const all = versionsOf(p).flatMap((v) => v.offers.flatMap((o) => planKeys(o.p).filter((m) => o.p.plans[m]?.[o.type])
    .map((m) => ({ p: o.p, m, t: o.type, price: o.p.plans[m]![o.type]!, out: isOut(o.p, m, o.type) }))));
  const own = all.filter((o) => o.p.id === p.id);
  return own.some((o) => !o.out) || !all.some((o) => !o.out) ? (own.length ? own : all) : all;
}
/** The lowest price in stock on the page, or null when nothing on it can be bought. */
const fromPrice = (offers: ReturnType<typeof pageOffers>) => {
  const open = offers.filter((o) => !o.out);
  return open.length ? Math.min(...open.map((o) => o.price)) : null;
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await loadCatalog();
  const p = bySlug((await params).slug);
  if (!p) return {};
  const c = contentOf(p), kw = keywordOf(p), offers = pageOffers(p), from = fromPrice(offers);
  // The option the price is from tells how it is delivered; with nothing in stock, the product's own first way.
  const lead = offers.find((o) => !o.out && o.price === from) ?? { p, t: deliveryTypes(p)[0] };
  const title = `${kw.includes(c.faName) ? kw : `${kw} (${c.faName})`}، ${from === null ? "مشخصات و گارانتی" : `از ${money(from)} تومان`}`;
  const description = `${kw} با پرداخت تومانی${from === null ? "" : `، از ${money(from)} تومان`}. ${deliveryOf(lead.p, lead.t).title}، تحویل ${whenOf(lead.p, lead.t)}، ${warrantyOf(lead.p).label}.`;
  const meta = pageMeta({ title, description, path: `/${c.slug}`, image: `/og/${c.slug}.png`, noindex: !buyingOf(p.id) && from === null }); // nothing to say and nothing to sell
  return { ...meta, alternates: { ...meta.alternates, canonical: productHref(searchPageOf(p, PRODUCTS)) } };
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


/** «Go از ۱٬۴۱۰٬۰۰۰، Plus از ۳٬۵۷۰٬۰۰۰ تومان»: the lowest price of each version (or duration) still on sale. */
function priceLine(rows: { name: string; price: number; out: boolean }[]): string | undefined {
  const min = new Map<string, number>();
  for (const r of rows) if (!r.out) min.set(r.name, Math.min(r.price, min.get(r.name) ?? Infinity));
  if (!min.size) return undefined;
  const all = [...min].slice(0, 5).map(([n, v]) => `${n} از ${money(v)}`);
  return `${all.length > 1 ? `${all.slice(0, -1).join("، ")} و ${all.at(-1)}` : all[0]} تومان`;
}

function faqFor(p: Product, fa: string, prices: string | undefined): [string, string][] {
  const t = deliveryTypes(p)[0], months = planKeys(p);
  return [
    ...(prices ? [[`قیمت ${fa} چقدر است؟`, `${prices}. قیمت‌ها با نرخ روز دلار به‌روز می‌شوند (آخرین به‌روزرسانی: ${PRICES_UPDATED.fa}) و همان مبلغ صفحه، مبلغ نهایی است.`] as [string, string]] : []),
    [`تحویل ${fa} چقدر زمان می‌برد؟`, `${whenOf(p, t)}، پس از تأیید پرداخت. رسیدها هر روز از ۹ صبح تا ۱۲ شب بررسی می‌شوند و وضعیت سفارش در حساب کاربری شما نمایش داده می‌شود.`],
    ...(isSub(p) && daysOf(p, months[0]) !== null ? [[`چگونه ${fa} را تمدید کنم؟`, `در پایان دوره، از بخش «اشتراک‌های من» در حساب کاربری روی «تمدید» بزنید${months.length > 1 ? "؛ می‌توانید مدت دیگری هم انتخاب کنید" : ""}. تمدید خودکار وجود ندارد و بدون سفارش شما مبلغی کسر نمی‌شود.`] as [string, string]] : []),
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
  const c = contentOf(p), shelf = shelfOf(p), buying = buyingOf(p.id), logo = logoOf(p), fa = c.faName || p.name;
  const family = familyTitle(p), title = family?.name ?? p.name, titleFa = family?.fa ?? fa;
  const months = planKeys(p), types = deliveryTypes(p), versions = versionsOf(p);
  // Every option with its own price: version, way of delivery and duration (or card amount).
  const rows = versions.flatMap((v) => v.offers.flatMap((o) => planKeys(o.p).filter((m) => o.p.plans[m]?.[o.type]).map((m) => {
    const term = isSub(o.p) ? termOf(o.p, m) : optionLabel(o.p, m), many = versions.length > 1;
    return {
      key: `${o.p.id}|${m}|${o.type}`, here: o.p.id === p.id, href: `${productHref(o.p)}?plan=${m}&type=${o.type}`, out: isOut(o.p, m, o.type), price: o.p.plans[m]![o.type]!,
      name: many ? v.name : family ? o.title : term || o.title, info: [many || (!family && term && types.length > 1) ? o.title : "", many || family ? term : "", `تحویل ${whenOf(o.p, o.type)}`, warrantyOf(o.p, m).label].filter(Boolean).join("، "),
    };
  })));
  const guides = (await allPosts()).filter((x) => x.products.includes(p.id) || (p.family && x.products.includes(p.family)));
  // The header says how the purchase goes, not what the service does.
  const first = types.find((t) => months.some((m) => p.plans[m]?.[t] && !isOut(p, m, t))) ?? types[0];
  const terms = [`تحویل ${whenOf(p, first)}`, warrantyOf(p).label, "پرداخت کارت به کارت"];
  const asked = new Set<string>();
  const prices = priceLine(rows);
  const faq = [...(buying?.faq ?? []), ...faqFor(p, titleFa, prices)].filter(([q]) => !asked.has(q) && asked.add(q));
  const others = listed().filter((x) => brandOf(x) !== brandOf(p) && !familySoldOut(x));
  // Only what is not obvious and not already in the steps (an account that never had Premium, a region, 2FA on…).
  const needs = buying?.needs ?? [], choose = chooseOf(p.id);
  // Jump links to the sections below; search engines also show them under the result.
  // A family page explains each version in its own words: «ChatGPT Go», «ChatGPT Plus», «ChatGPT Business».
  const kinds = versions.length > 1 ? versions.map((v) => {
    const o = v.offers.find((x) => !x.out) ?? v.offers[0];
    return { name: `${title} ${v.name}`, intro: contentOf(o.p).intro, price: v.price, out: v.out, href: productHref(o.p) };
  }) : [];
  const toc: [string, string][] = [["s-price", "قیمت"], ...(c.intro || kinds.length > 1 ? [["s-about", "درباره"] as [string, string]] : []), ...(choose ? [["s-pick", "کدام را بخرم"] as [string, string]] : []), ["s-how", "مراحل خرید"], ["s-war", "گارانتی"], ["s-faq", "سؤال‌ها"], ...(guides.length ? [["s-guide", "راهنما"] as [string, string]] : [])];
  const dir = /[آ-ی]/.test(title) ? "rtl" : undefined; // «iTunes ترکیه» reads from the right
  const related = [...others.filter((x) => shelfOf(x) === shelf), ...others.filter((x) => shelfOf(x) !== shelf)].slice(0, 4);

  const url = abs(`/${c.slug}`), image = abs(`/og/${c.slug}.png`);
  const options = months.flatMap((m) => types.filter((t) => p.plans[m]?.[t]).map((t) => ({ m, t, price: priceOf({ id: p.id, plan: m, type: t }).price, out: isOut(p, m, t) })));
  const open = options.filter((o) => !o.out);
  // The delivery sample shows the option the purchase panel opens on.
  const sample = open.find((o) => o.t === first) ?? open[0] ?? options[0];
  // Structured offers are what the price list shows: every version of a family, so one version out of stock never marks the page so.
  const all = pageOffers(p), sold = all.filter((o) => !o.out), shown = sold.length ? sold : all;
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
      description: c.intro || p.description, image: [image], url,
      brand: { "@type": "Brand", name: p.maker || p.name }, sku: p.id, mpn: p.id, category: SHELVES[shelf],
      ...(rated ? {
        aggregateRating: { "@type": "AggregateRating", ratingValue: rated.avg, reviewCount: rated.count, bestRating: 5, worstRating: 1 },
        review: rated.reviews.map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: new Date(r.at).toISOString().slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 } })),
      } : {}),
      offers: {
        "@type": "AggregateOffer", priceCurrency: "IRR", lowPrice: Math.min(...shown.map((o) => o.price)) * 10, highPrice: Math.max(...shown.map((o) => o.price)) * 10,
        offerCount: shown.length, availability: stock(!sold.length), url, seller: { "@id": ORG_ID },
        offers: all.map((o) => ({
          "@type": "Offer", name: `${[o.p.name, isSub(o.p) ? termOf(o.p, o.m) : optionLabel(o.p, o.m), deliveryOf(o.p, o.t).title].filter(Boolean).join("، ")}`, priceCurrency: "IRR", price: o.price * 10,
          priceValidUntil: validUntil, itemCondition: "https://schema.org/NewCondition", availability: stock(o.out), url: `${abs(productHref(o.p))}?plan=${o.m}&type=${o.t}`, seller: { "@id": ORG_ID },
          shippingDetails: shipping,
        })),
      },
    },
    breadcrumbLd([[SHELVES[shelf], shelfHref(shelf)], [title, `/${c.slug}`]]),
    { "@type": "WebPage", "@id": `${url}#page`, url, name: keywordOf(p), inLanguage: "fa-IR", dateModified: PRICES_UPDATED.iso, isPartOf: { "@id": WEBSITE_ID }, mainEntity: { "@id": `${url}#product` }, primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 } },
    { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <main className="wrap pdp">
      <JsonLd nodes={jsonLd} />
      <div className="pdp-g">
        <header className="pdp-h" data-l={nameSize(title)}>
          {logo ? <ProductWall logo={logo} /> : <ProductMark id={p.id} className="pdp-m" />}
          <Crumbs items={[[SHELVES[shelf], shelfHref(shelf)], [title]]} />
          <h1><small>خرید {titleFa}</small> <bdi dir={dir}>{title}</bdi>{family && family.versions.length > 0 && <> <span>{family.versions.map((v, i, l) => <Fragment key={v}>{i > 0 && (i === l.length - 1 ? " و " : "، ")}<bdi>{v}</bdi></Fragment>)}</span></>}</h1>
          <p>{family?.ways ? `به انتخاب شما: ${family.ways}` : p.description || c.intro}</p>
          <ul>{terms.map((x) => <li key={x}><Icon id="check" /><span>{x}</span></li>)}</ul>
        </header>
        <Configurator key={p.id} product={publicProduct(p)} />

        <div className="pdp-b">
          <nav className="pdp-toc" aria-label="در این صفحه"><ul>{toc.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ul></nav>

          <section aria-labelledby="s-price">
            <h2 id="s-price">قیمت {titleFa}</h2>
            <p className="pl-up">به تومان، به‌روزشده در <time dateTime={PRICES_UPDATED.iso}>{PRICES_UPDATED.fa}</time></p>
            <ul className="pl">{rows.map((r) => {
              const tx = <><span><b><bdi>{r.name}</bdi></b><small>{r.info}</small></span><span className="num">{r.out ? "ناموجود" : <>{money(r.price)} <small>تومان</small></>}</span></>;
              // An option of this very page is opened afresh, so the purchase panel starts from it.
              return <li key={r.key} className={`${r.here && rows.some((x) => !x.here) ? "on" : ""} ${r.out ? "off" : ""}`}>{r.here ? <a href={`${r.href}#buy`}>{tx}</a> : <Link href={r.href}>{tx}</Link>}</li>;
            })}</ul>
            {SHELF_PAGES[shelf] && <Link className="link" href={shelfHref(shelf)}>مقایسه قیمت {SHELF_PAGES[shelf]!.h1.replace(/^خرید /, "")}</Link>}
          </section>

          {(c.intro || kinds.length > 1) && (
            <section aria-labelledby="s-about">
              <h2 id="s-about">درباره {titleFa}</h2>
              {kinds.length > 1
                ? <ul className="pdp-vs">{kinds.map((k) => (
                    <li key={k.name} className={k.out ? "off" : ""}>
                      <h3><bdi>{k.name}</bdi></h3>
                      {k.intro && <p>{k.intro}</p>}
                      <Link href={k.href}><span>{k.out ? "ناموجود" : <>از <b className="num">{money(k.price)}</b> تومان</>}</span><Icon id="left" /></Link>
                    </li>))}</ul>
                : <p>{c.intro}</p>}
              {c.forWho?.length ? <><h3>مناسب برای</h3><ul className="pdp-for">{c.forWho.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
            </section>
          )}

          {choose && (
            <section aria-labelledby="s-pick">
              <h2 id="s-pick">کدام {titleFa} را بخرم؟</h2>
              {choose.map((x) => <p key={x}>{x}</p>)}
            </section>
          )}

          <section aria-labelledby="s-how">
            <h2 id="s-how">چطور {titleFa} بخریم؟</h2>
            {needs.length > 0 && <><h3>پیش از خرید</h3>
            <ul className="need">{needs.map((x) => <li key={x}>{x}</li>)}</ul></>}
            {types.map((t) => (
              <div key={t} className="way">
                <h3>بعد از پرداخت{types.length > 1 ? `: ${deliveryOf(p, t).title}` : ""}</h3>
                <ol>{stepsFor(p, t).map((x) => <li key={x}>{x}</li>)}</ol>
              </div>
            ))}
            {sample && <DeliverySample id={p.id} plan={sample.m} type={sample.t} price={sample.price} at={Math.floor(Date.now() / 3_600_000) * 3_600_000} />}
          </section>

          <section className="war" aria-labelledby="s-war">
            <h2 id="s-war">گارانتی: اگر کار نکرد چه می‌شود؟</h2>
            <b>{warrantyOf(p).label}</b>
            <p>{warrantyOf(p).note}</p>
            <p>منصرف شدید؟ تا وقتی چیزی تحویل نگرفته‌اید، سفارش را لغو کنید تا کل مبلغ برگردد. <Link className="link" href="/guarantee">شرایط کامل گارانتی</Link></p>
          </section>

          <Reviews productId={p.id} name={p.name} />

          <section aria-labelledby="s-faq">
            <h2 id="s-faq">سؤال‌های خرید {titleFa}</h2>
            <div className="qa">{faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
          </section>

          {guides.length > 0 && (
            <section aria-labelledby="s-guide">
              <h2 id="s-guide">راهنمای خرید {titleFa}</h2>
              <ul className="pdp-gd">{guides.map((g) => <li key={g.slug}><Link href={`/blog/${g.slug}`}><span><b>{g.title}</b>{g.excerpt && <small>{g.excerpt}</small>}</span><Icon id="left" /></Link></li>)}</ul>
            </section>
          )}
        </div>
      </div>

      <section className="sec" aria-labelledby="s-rel">
        <div className="sec-h"><h2 id="s-rel">شاید این‌ها را هم بخواهید</h2></div>
        <ProductGrid items={related.map(publicProduct)} list="related" />
      </section>
    </main>
  );
}
