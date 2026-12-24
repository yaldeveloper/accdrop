import type { Metadata } from "next";
import { Suspense } from "react";
import { familySoldOut, listed } from "@/lib/catalog";
import { fa } from "@/lib/format";
import { shelves } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { ServiceBrowser, ServiceBrowserShell } from "@/components/browser";
import { Crumbs } from "@/components/ui";
import { contentOf, productHref } from "@/lib/content";
import { SHELF_PAGES } from "@/lib/shelf-pages";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  await loadCatalog();
  return pageMeta({
    title: "همه سرویس‌ها: خرید اشتراک، اکانت و گیفت کارت با تومان",
    description: `${fa(listed().length)} سرویس با پرداخت تومانی: ${shelves().map((s) => s.title).join("، ")}. مقایسه قیمت، مدت و نحوه تحویل.`,
    path: "/services",
  });
}

export default async function ServicesPage() {
  await loadCatalog();
  const popular = await popularIds();
  const items = listed().filter((p) => !familySoldOut(p));
  return (
    <main className="wrap cat-pg">
      <JsonLd nodes={[
        { "@type": "CollectionPage", "@id": `${abs("/services")}#page`, url: abs("/services"), name: "همه سرویس‌ها", inLanguage: "fa-IR", isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID },
          hasPart: shelves().filter((s) => SHELF_PAGES[s.key]).map((s) => ({ "@type": "CollectionPage", name: SHELF_PAGES[s.key]!.h1, url: abs(`/services/${s.key}`) })),
          mainEntity: { "@type": "ItemList", itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(productHref(p)), name: contentOf(p).faName ? `${p.name} (${contentOf(p).faName})` : p.name })) } },
        breadcrumbLd([["سرویس‌ها", "/services"]]),
      ]} />
      <header className="band"><Crumbs items={[["سرویس‌ها"]]} /><h1>همه سرویس‌ها</h1></header>
      <Suspense fallback={<ServiceBrowserShell popular={popular} />}><ServiceBrowser popular={popular} /></Suspense>
    </main>
  );
}
