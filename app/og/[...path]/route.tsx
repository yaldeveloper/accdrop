// Link-preview images at stable addresses: /og/home.png, /og/{product slug}.png, /og/blog/{slug}.png, /og/services/{shelf}.png
// and /og/{page}.png. Pages point to them from <meta property="og:image">, and products also from their structured data.
import { PRODUCTS, minPrice, soldOut } from "@/lib/catalog";
import { contentOf, productBySlug } from "@/lib/content";
import { money } from "@/lib/format";
import { logoOf } from "@/lib/logos";
import { ogImage, type OgCard } from "@/lib/og";
import { asShelf, SHELVES } from "@/lib/shelves";
import { SHELF_PAGES } from "@/lib/shelf-pages";
import { loadCatalog } from "@/lib/server/catalog";
import { getPost } from "@/lib/server/blog";

const PAGES: Record<string, OgCard> = {
  home: { kicker: "خرید اشتراک سرویس‌های جهانی با تومان", title: "ChatGPT، Gemini، اسپاتیفای، CapCut و گیفت کارت", sub: "بدون کارت ارزی، با گارانتی" },
  services: { kicker: "همه سرویس‌ها", title: "خرید اشتراک، اکانت و گیفت کارت با تومان" },
  about: { kicker: "درباره ما", title: "اک‌دراپ، اشتراک سرویس‌های خارجی با پرداخت تومانی" },
  faq: { kicker: "راهنما", title: "سؤالات متداول خرید، پرداخت و تحویل" },
  guarantee: { kicker: "گارانتی", title: "گارانتی و بازگشت وجه در اک‌دراپ" },
  contact: { kicker: "پشتیبانی", title: "پشتیبانی فارسی، هر روز ۹ صبح تا ۱۲ شب" },
  terms: { kicker: "قوانین", title: "قوانین و مقررات اک‌دراپ" },
  privacy: { kicker: "حریم خصوصی", title: "حریم خصوصی کاربران اک‌دراپ" },
  reseller: { kicker: "همکاری در فروش", title: "نمایندگی فروش اکانت هوش مصنوعی" },
  blog: { kicker: "بلاگ اک‌دراپ", title: "راهنمای خرید و مقایسه سرویس‌های هوش مصنوعی" },
};

async function cardFor(path: string[]): Promise<OgCard> {
  const [a, b] = path;
  if (a === "blog" && b) {
    const post = await getPost(b);
    if (post) return { kicker: "بلاگ اک‌دراپ", title: post.title };
  }
  if (a === "services" && b) {
    const s = asShelf(b);
    if (s && SHELF_PAGES[s]) return { kicker: "دسته‌بندی", title: SHELF_PAGES[s].h1, sub: SHELVES[s] === SHELF_PAGES[s].h1 ? undefined : SHELVES[s] };
  }
  if (path.length === 1) {
    if (PAGES[a]) return PAGES[a];
    await loadCatalog();
    const p = productBySlug(PRODUCTS, a);
    if (p) {
      const c = contentOf(p);
      return { kicker: c.faName && c.faName !== p.name ? `خرید ${c.faName}` : "خرید اکانت", title: p.name, sub: soldOut(p) ? "مشخصات و گارانتی" : `از ${money(minPrice(p))} تومان`, logo: logoOf(p), monogram: p.monogram };
    }
  }
  return PAGES.home;
}

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.map((s, i, all) => (i === all.length - 1 ? s.replace(/\.png$/, "") : s));
  return ogImage(await cardFor(path));
}
