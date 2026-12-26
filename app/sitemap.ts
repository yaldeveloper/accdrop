import { loadCatalog } from "@/lib/server/catalog";
import { allPosts } from "@/lib/server/blog";
import type { MetadataRoute } from "next";
import { PRICES_UPDATED, PRODUCTS, soldOut } from "@/lib/catalog";
import { buyingOf } from "@/lib/buying";
import { productHref, searchPageOf } from "@/lib/content";
import { SHELF_PAGES } from "@/lib/shelf-pages";
import { shelves } from "@/lib/shelves";
import { abs, ogPath } from "@/lib/site";

// Rebuilt hourly, so products added from the admin panel are listed without a new deploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await loadCatalog();
  const prices = new Date(PRICES_UPDATED.iso);
  const posts = await allPosts();
  const page = (path: string, changeFrequency: "daily" | "weekly" | "monthly", priority: number, lastModified?: Date) =>
    ({ url: abs(path), changeFrequency, priority, ...(lastModified ? { lastModified } : {}), images: [abs(ogPath(path))] });
  return [
    page("/", "daily", 1, prices),
    page("/services", "daily", 0.95, prices),
    ...shelves().filter((s) => SHELF_PAGES[s.key]).map((s) => page(`/services/${s.key}`, "daily", 0.85, prices)),
    ...PRODUCTS.filter((p) => searchPageOf(p, PRODUCTS) === p && (buyingOf(p.id) || !soldOut(p))).map((p) => page(productHref(p), "daily", 0.9, prices)),
    page("/blog", "weekly", 0.5, posts.length ? new Date(Math.max(...posts.map((p) => p.updatedAt))) : undefined),
    ...posts.map((p) => page(`/blog/${p.slug}`, "monthly", 0.6, new Date(p.updatedAt))),
    page("/reseller", "monthly", 0.6),
    ...["guarantee", "faq", "about", "contact", "terms", "privacy"].map((s) => page(`/${s}`, "monthly", 0.3)),
  ];
}
