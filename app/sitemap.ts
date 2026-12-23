import { loadCatalog } from "@/lib/server/catalog";
import { allPosts } from "@/lib/server/blog";
import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/catalog";
import { productHref } from "@/lib/content";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await loadCatalog();
  const base = "https://accdrop.ir";
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/services`, changeFrequency: "daily", priority: 0.95 },
    { url: `${base}/reseller`, changeFrequency: "monthly", priority: 0.6 },
    ...["about", "faq", "guarantee", "terms", "privacy", "contact"].map((s) => ({ url: `${base}/${s}`, changeFrequency: "monthly" as const, priority: 0.3 })),
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.5 },
    ...(await allPosts()).map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: new Date(p.updatedAt), changeFrequency: "monthly" as const, priority: 0.5 })),
    ...PRODUCTS.map((p) => ({ url: `${base}${productHref(p)}`, changeFrequency: "daily" as const, priority: 0.9 })),
  ];
}
