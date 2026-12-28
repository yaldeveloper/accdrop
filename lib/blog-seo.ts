// The blog's SEO rules in one place: the FAQ a post carries (for FAQPage structured data), the posts related to a post
// (internal links), and the checklist the panel shows while a post is written. No imports with side effects, so the panel,
// the server and scripts/blog-check.mjs all use the same rules.
import type { Post } from "./blog";

/** `a` is plain text (for structured data); `md` is the answer as written, for the page. */
export type Faq = { q: string; a: string; md: string };

/** Headings that open a post's FAQ section: «## سؤال‌های رایج», «## پرسش‌های متداول»… */
const FAQ_HEAD = /^##\s+.*(سؤال|سوال|پرسش)/;
/** Markdown to plain text: links keep their words, bold loses its stars. */
export const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1").trim();

/** Questions («### …») and their answers inside the post's FAQ section. */
export function faqsOf(body: string): Faq[] {
  const lines = body.replace(/\r/g, "").split("\n");
  const start = lines.findIndex((l) => FAQ_HEAD.test(l));
  if (start < 0) return [];
  const out: Faq[] = [];
  let cur: Faq | null = null;
  for (const l of lines.slice(start + 1)) {
    if (l.startsWith("## ")) break;
    if (l.startsWith("### ")) { if (cur?.a) out.push(cur); cur = { q: plain(l.slice(4)), a: "", md: "" }; continue; }
    if (cur && l.trim()) { cur.a = `${cur.a} ${plain(l.replace(/^([-*]|\d+[.)]|>)\s+/, ""))}`.trim(); cur.md += `${l}\n`; }
  }
  if (cur?.a) out.push(cur);
  return out;
}

/** The body cut around its FAQ section, so the page can show the questions as an accordion. */
export function splitFaq(body: string): { before: string; title: string | null; after: string } {
  const lines = body.replace(/\r/g, "").split("\n"), start = lines.findIndex((l) => FAQ_HEAD.test(l));
  if (start < 0) return { before: body, title: null, after: "" };
  const rest = lines.slice(start + 1), end = rest.findIndex((l) => l.startsWith("## "));
  return { before: lines.slice(0, start).join("\n"), title: lines[start].slice(3).trim(), after: end < 0 ? "" : rest.slice(end).join("\n") };
}

/** Internal links in the body: «/chatgpt-plus», «/blog/…». */
export const internalLinks = (body: string) => [...body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1].split("#")[0]);
export const wordCount = (body: string) => plain(body).replace(/\|/g, " ").replace(/:?-{3,}:?/g, " ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const firstPara = (body: string) => body.split("\n").find((l) => l.trim() && !/^(#|>|[-*] |\d+[.)] |\|)/.test(l)) ?? "";
/** Persian text compared without half-spaces, kashida or Arabic letter variants. */
const norm = (s: string) => s.replace(/[\u200c\u0640]/g, " ").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\s+/g, " ").toLowerCase().trim();
const contains = (hay: string, needle: string) => !!needle.trim() && norm(hay).includes(norm(needle));

/** Up to n other posts, most related first: shared products weigh most, then shared tags, then the newest. */
export function relatedPosts(post: Post, all: Post[], n = 3): Post[] {
  const score = (p: Post) => 3 * p.products.filter((x) => post.products.includes(x)).length + p.tags.filter((x) => post.tags.includes(x)).length;
  return all.filter((p) => p.slug !== post.slug && p.published)
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s || b.p.createdAt - a.p.createdAt)
    .slice(0, n).map((x) => x.p);
}

/** Persian digits for the checklist labels. */
const n = (x: number) => x.toLocaleString("fa-IR", { useGrouping: false });

export type Check = { ok: boolean; label: string; hint?: string; weight: number };

/**
 * The checklist for one post. `site`, when given, lists every internal path that exists (`known`: product pages, categories,
 * other posts…) and the product pages among them, so links to pages that are gone are caught.
 */
export type SitePaths = { known: Set<string>; products: Set<string> };
export function seoChecks(p: Pick<Post, "slug" | "title" | "excerpt" | "body" | "tags" | "products"> & { keyword?: string }, site?: SitePaths): Check[] {
  const kw = (p.keyword ?? "").trim(), words = wordCount(p.body), links = internalLinks(p.body);
  const heads = p.body.split("\n").filter((l) => l.startsWith("## ")).length, faqs = faqsOf(p.body);
  const broken = site ? [...new Set(links.filter((l) => !site.known.has(l.replace(/\/$/, "") || "/")))] : [];
  const productLinks = site ? links.filter((l) => site.products.has(l)) : links.filter((l) => /^\/[a-z0-9-]+$/.test(l));
  return [
    { weight: 3, ok: !!kw, label: "کلیدواژه اصلی مشخص شده", hint: "عبارتی که مردم در گوگل جست‌وجو می‌کنند، مثلاً «خرید اسپاتیفای پرمیوم»" },
    { weight: 3, ok: contains(p.title, kw), label: "کلیدواژه در عنوان آمده" },
    { weight: 2, ok: contains(firstPara(p.body), kw) || contains(p.excerpt, kw), label: "کلیدواژه در خلاصه یا پاراگراف اول آمده" },
    { weight: 2, ok: p.title.length >= 25 && p.title.length <= 65, label: `طول عنوان مناسب است (${n(p.title.length)} از ۲۵ تا ۶۵ حرف)`, hint: "عنوان بلندتر در نتایج گوگل بریده می‌شود" },
    { weight: 2, ok: p.excerpt.length >= 70 && p.excerpt.length <= 165, label: `طول خلاصه مناسب است (${n(p.excerpt.length)} از ۷۰ تا ۱۶۵ حرف)`, hint: "خلاصه همان متنی است که زیر عنوان در گوگل دیده می‌شود" },
    { weight: 3, ok: words >= 900, label: `مطلب جامع است (${n(words)} کلمه، حداقل ۹۰۰)`, hint: "قدم‌به‌قدم، مشکلات رایج و راه‌حل، جدول مقایسه و سؤال‌های واقعی خریداران را پوشش دهید" },
    { weight: 1, ok: /^\|/m.test(p.body) || /^\d+[.)] /m.test(p.body), label: "جدول مقایسه یا راهنمای قدم‌به‌قدم دارد" },
    { weight: 1, ok: heads >= 3, label: `حداقل سه تیتر «## » دارد (${n(heads)})` },
    { weight: 3, ok: links.length >= 3, label: `حداقل سه لینک داخلی دارد (${n(links.length)})`, hint: "به صفحه محصول، دسته‌بندی یا مطلب دیگر لینک بدهید: [متن](/spotify-premium)" },
    { weight: 2, ok: productLinks.length >= 1, label: "در متن به صفحه محصول لینک داده" },
    { weight: 2, ok: p.products.length >= 1, label: "سرویس مرتبط انتخاب شده", hint: "مطلب زیر صفحه همان محصول هم نمایش داده می‌شود" },
    { weight: 2, ok: faqs.length >= 3, label: `بخش سؤال‌های رایج با حداقل ۳ سؤال (${n(faqs.length)})`, hint: "«## سؤال‌های رایج» و زیر آن هر سؤال با «### »" },
    { weight: 1, ok: p.tags.length >= 1 && p.tags.length <= 4, label: "یک تا چهار برچسب دارد" },
    { weight: 1, ok: p.slug.length <= 60 && !/--/.test(p.slug), label: "آدرس کوتاه و تمیز است" },
    ...(site ? [{ weight: 3, ok: !broken.length, label: broken.length ? `لینک خراب: ${broken.join("، ")}` : "لینک خراب ندارد" }] : []),
  ];
}

/** 0 to 100. */
export const seoScore = (checks: Check[]) => Math.round((100 * checks.filter((c) => c.ok).reduce((s, c) => s + c.weight, 0)) / checks.reduce((s, c) => s + c.weight, 0));

/** Pages that are always there. */
export const STATIC_PATHS = ["/", "/services", "/blog", "/guarantee", "/faq", "/about", "/contact", "/terms", "/privacy", "/reseller"];
/** Every internal path a post may link to, from the product slugs, category keys and post slugs. */
export const sitePaths = (productSlugs: string[], shelfKeys: string[], postSlugs: string[]): SitePaths => {
  const products = new Set(productSlugs.map((s) => `/${s}`));
  return { products, known: new Set([...STATIC_PATHS, ...products, ...shelfKeys.map((k) => `/services/${k}`), ...postSlugs.map((s) => `/blog/${s}`)]) };
};
