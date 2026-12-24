// /llms.txt: a plain summary of the shop and its products for AI assistants and answer engines (llmstxt.org).
import { PRODUCTS, listed, minPrice, soldOut } from "@/lib/catalog";
import { contentOf, productHref } from "@/lib/content";
import { money } from "@/lib/format";
import { SHELF_PAGES } from "@/lib/shelf-pages";
import { shelfOf, shelves } from "@/lib/shelves";
import { loadCatalog } from "@/lib/server/catalog";
import { allPosts } from "@/lib/server/blog";
import { abs, SITE } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  await loadCatalog();
  const posts = await allPosts();
  const line = (p: (typeof PRODUCTS)[number]) => `- [${p.name}${contentOf(p).faName && contentOf(p).faName !== p.name ? ` (${contentOf(p).faName})` : ""}](${abs(productHref(p))}): ${soldOut(p) ? "ناموجود" : `از ${money(minPrice(p))} تومان`}`;
  const text = [
    `# ${SITE.faName} (${SITE.name})`,
    "",
    "> فروشگاه آنلاین ایرانی برای خرید اشتراک و اکانت سرویس‌های خارجی (ChatGPT، Gemini، Claude، اسپاتیفای، CapCut، LinkedIn Premium، تلگرام پرمیوم، گیفت کارت و …) با پرداخت تومانی، بدون کارت ارزی. تحویل در صفحه سفارش، گارانتی مشخص برای هر محصول و پشتیبانی فارسی هر روز ۹ صبح تا ۱۲ شب.",
    "",
    "## صفحه‌های اصلی",
    `- [همه سرویس‌ها](${abs("/services")})`,
    `- [گارانتی و بازگشت وجه](${abs("/guarantee")})`,
    `- [سؤالات متداول](${abs("/faq")})`,
    `- [تماس با پشتیبانی](${abs("/contact")})`,
    `- [نمایندگی فروش](${abs("/reseller")})`,
    "",
    ...shelves().filter((s) => SHELF_PAGES[s.key]).flatMap((s) => [
      `## [${SHELF_PAGES[s.key]!.h1}](${abs(`/services/${s.key}`)})`, "", ...listed().filter((p) => shelfOf(p) === s.key).map(line), "",
    ]),
    ...(posts.length ? ["## بلاگ", ...posts.map((p) => `- [${p.title}](${abs(`/blog/${p.slug}`)}): ${p.excerpt}`), ""] : []),
  ].join("\n");
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
