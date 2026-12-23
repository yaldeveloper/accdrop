import type { Metadata } from "next";
import { Suspense } from "react";
import { listed } from "@/lib/catalog";
import { fa } from "@/lib/format";
import { shelves } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { popularIds } from "@/lib/server/popular";
import { ServiceBrowser } from "@/components/browser";
import { ProductGrid } from "@/components/product-card";
import { Crumbs } from "@/components/ui";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  await loadCatalog();
  return {
    title: "همه سرویس‌ها: خرید اشتراک، اکانت و گیفت کارت با تومان",
    description: `${fa(listed().length)} سرویس با پرداخت تومانی: ${shelves().map((s) => s.title).join("، ")}. مقایسه قیمت، مدت و نحوه تحویل.`,
    alternates: { canonical: "/services" },
  };
}

export default async function ServicesPage() {
  await loadCatalog();
  const popular = await popularIds();
  return (
    <main className="wrap cat-pg">
      <Crumbs items={[["سرویس‌ها"]]} />
      <h1>همه سرویس‌ها</h1>
      {/* The plain list is what crawlers and visitors without JavaScript get. */}
      <Suspense fallback={<ProductGrid items={listed()} list="services" />}><ServiceBrowser popular={popular} /></Suspense>
    </main>
  );
}
