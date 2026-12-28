import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ALL_PRODUCTS, brandOf, deliveryOf, deliveryTypes, familySoldOut, listed, minPrice, soldOut } from "@/lib/catalog";
import { warrantyOf, whenOf } from "@/lib/facts";
import { SHELF_GUIDES } from "@/lib/shelf-guides";
import { Rich } from "@/components/rich";
import { Icon } from "@/components/brand";
import { contentOf, productHref } from "@/lib/content";
import { fa, money } from "@/lib/format";
import { SHELF_PAGES } from "@/lib/shelf-pages";
import { shelfOf, shelves, SHELVES, type Shelf } from "@/lib/shelves";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { allPosts } from "@/lib/server/blog";
import { PostCard } from "@/components/post-card";
import { ServiceBrowser, ServiceBrowserShell } from "@/components/browser";
import { Crumbs } from "@/components/ui";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  await loadCatalog();
  return shelves().filter((s) => SHELF_PAGES[s.key]).map((s) => ({ shelf: s.key }));
}

/** The shelf's products in stock first, one per brand, for titles and the structured list. */
function itemsOf(shelf: Shelf) {
  const all = listed().filter((p) => shelfOf(p) === shelf);
  return [...all.filter((p) => !familySoldOut(p)), ...all.filter((p) => familySoldOut(p))];
}
const brandNames = (shelf: Shelf, n: number) =>
  itemsOf(shelf).filter((p, i, a) => a.findIndex((x) => brandOf(x) === brandOf(p)) === i).slice(0, n).map((p) => p.name);

async function pageOf(key: string) {
  await loadCatalog();
  const shelf = key as Shelf, page = SHELF_PAGES[shelf];
  return page && shelves().some((s) => s.key === shelf) ? { shelf, page } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ shelf: string }> }): Promise<Metadata> {
  const x = await pageOf((await params).shelf);
  if (!x) return {};
  const names = brandNames(x.shelf, 3), items = itemsOf(x.shelf), open = items.filter((p) => !soldOut(p));
  const from = open.length ? Math.min(...open.map(minPrice)) : 0;
  return pageMeta({
    title: `${x.page.h1}${names.length ? `: ${names.join("، ")}` : ""}`,
    description: `${x.page.intro}${from ? ` ${fa(items.length)} سرویس، از ${money(from)} تومان.` : ""}`,
    path: `/services/${x.shelf}`,
  });
}

export default async function ShelfPage({ params }: { params: Promise<{ shelf: string }> }) {
  const x = await pageOf((await params).shelf);
  if (!x) notFound();
  const popular = await popularIds();
  const items = itemsOf(x.shelf), path = `/services/${x.shelf}`;
  // Buying guides about this category's products: the category page links down to them, and they link back up.
  const guides = (await allPosts()).filter((g) => g.products.some((id) => { const p = ALL_PRODUCTS.find((x) => x.id === id); return !!p && shelfOf(p) === x.shelf; })).slice(0, 3);
  const others = shelves().filter((s) => s.key !== x.shelf && SHELF_PAGES[s.key]);
  const guide = SHELF_GUIDES[x.shelf];
  // One row per brand: where it starts, how it arrives and what the warranty covers, side by side.
  const compare = items.filter((p, i, a) => a.findIndex((y) => brandOf(y) === brandOf(p)) === i).map((p) => {
    const t = deliveryTypes(p)[0], fa = contentOf(p).faName;
    return { p, name: p.name, fa: fa && fa !== p.name ? fa : "", from: soldOut(p) ? null : minPrice(p), way: `${deliveryOf(p, t).title}، ${whenOf(p, t)}`, warranty: warrantyOf(p).label };
  });
  return (
    <main className="wrap cat-pg">
      <JsonLd nodes={[
        { "@type": "CollectionPage", "@id": `${abs(path)}#page`, url: abs(path), name: x.page.h1, description: x.page.intro, inLanguage: "fa-IR", isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID },
          mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(productHref(p)), name: contentOf(p).faName ? `${p.name} (${contentOf(p).faName})` : p.name })) } },
        breadcrumbLd([["سرویس‌ها", "/services"], [SHELVES[x.shelf], path]]),
        ...(guide ? [{ "@type": "FAQPage", "@id": `${abs(path)}#faq`, mainEntity: guide.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] : []),
      ]} />
      <header className="band">
        <Crumbs items={[["سرویس‌ها", "/services"], [SHELVES[x.shelf]]]} />
        <h1>{x.page.h1}</h1>
        <p>{x.page.intro}</p>
      </header>
      <Suspense fallback={<ServiceBrowserShell popular={popular} shelf={x.shelf} />}><ServiceBrowser popular={popular} shelf={x.shelf} /></Suspense>
      {compare.length > 1 && (
        <section className="sec" aria-labelledby="s-cmp">
          <div className="sec-h"><h2 id="s-cmp">مقایسه قیمت {x.page.h1.replace(/^خرید /, "")}</h2></div>
          <div className="cmp-w"><table className="cmp">
            <thead><tr><th scope="col">سرویس</th><th scope="col">شروع قیمت</th><th scope="col">تحویل</th><th scope="col">گارانتی</th></tr></thead>
            <tbody>{compare.map((r) => (
              <tr key={r.p.id}>
                <th scope="row"><Link className="link" href={productHref(r.p)}><bdi>{r.name}</bdi></Link>{r.fa && <small>{r.fa}</small>}</th>
                <td className="num" data-h="شروع قیمت">{r.from === null ? "ناموجود" : <>{money(r.from)} <small>تومان</small></>}</td>
                <td data-h="تحویل">{r.way}</td>
                <td data-h="گارانتی">{r.warranty}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
      {guide && (
        <section className="sec seo-t" aria-labelledby="s-guide">
          <h2 id="s-guide">{guide.h2}</h2>
          {guide.parts.map((g) => <div key={g.h3}><h3>{g.h3}</h3>{g.p.map((t) => <Rich key={t} text={t} />)}</div>)}
        </section>
      )}
      {guide && guide.faq.length > 0 && (
        <section className="sec faq2" aria-labelledby="s-faq">
          <div className="sec-h"><h2 id="s-faq">سؤالات متداول {x.page.h1}</h2></div>
          <div className="qa">{guide.faq.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
        </section>
      )}
      {guides.length > 0 && (
        <section className="sec" aria-labelledby="s-guides">
          <div className="sec-h"><h2 id="s-guides">راهنمای خرید</h2><Link className="more" href="/blog">همه مطالب</Link></div>
          <ul className="bl-g">{guides.map((g) => <li key={g.slug}><PostCard p={g} /></li>)}</ul>
        </section>
      )}
      {others.length > 0 && (
        <nav className="sec" aria-labelledby="s-oth">
          <div className="sec-h"><h2 id="s-oth">دسته‌بندی‌های دیگر</h2></div>
          <p className="cat-oth">{others.map((s, i) => <span key={s.key}>{i > 0 && "، "}<Link className="link" href={`/services/${s.key}`}>{SHELF_PAGES[s.key]!.h1}</Link></span>)}</p>
        </nav>
      )}
    </main>
  );
}
