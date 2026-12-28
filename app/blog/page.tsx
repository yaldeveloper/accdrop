import type { Metadata } from "next";
import Link from "next/link";
import { allPosts } from "@/lib/server/blog";
import { FeaturedPost, PostCard } from "@/components/post-card";
import { Crumbs, EmptyState } from "@/components/ui";
import { Icon } from "@/components/brand";
import { fa } from "@/lib/format";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";

export const revalidate = 60;
const META = (noindex: boolean): Metadata => pageMeta({ noindex, title: "بلاگ اک‌دراپ: راهنمای خرید و مقایسه سرویس‌های هوش مصنوعی", description: "راهنمای خرید، مقایسه و آموزش ChatGPT، Gemini، Perplexity و سرویس‌های دیجیتال دیگر به زبان ساده.", path: "/blog" });
// Search results are not pages of their own for Google; topic filters keep the /blog canonical.
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  return META(!!(await searchParams).q);
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ tag?: string; q?: string }> }) {
  const { tag, q: rawQ } = await searchParams;
  const q = (rawQ ?? "").trim().slice(0, 60);
  const posts = await allPosts();
  const count = new Map<string, number>();
  for (const p of posts) for (const t of p.tags) count.set(t, (count.get(t) ?? 0) + 1);
  const tags = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!);
  // Search: every word must appear in the title, summary, tags, keyword or text (half-spaces and Arabic letters ignored).
  const norm = (x: string) => x.replace(/[\u200c\u0640]/g, " ").replace(/ي/g, "ی").replace(/ك/g, "ک").toLowerCase();
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hay = (p: (typeof posts)[number]) => norm([p.title, p.excerpt, p.keyword ?? "", p.tags.join(" "), p.body].join(" "));
  const shown = posts.filter((p) => (!tag || p.tags.includes(tag)) && words.every((w) => hay(p).includes(w)))
    // Title matches first.
    .sort((a, b) => Number(words.some((w) => norm(b.title).includes(w))) - Number(words.some((w) => norm(a.title).includes(w))));
  // The newest post leads the unfiltered blog, wide; the rest follow in the grid.
  const lead = !tag && !q && shown.length > 2 ? shown[0] : null, list = lead ? shown.slice(1) : shown;
  return (
    <main className="wrap bl">
      <JsonLd nodes={[
        { "@type": "Blog", "@id": `${abs("/blog")}#blog`, url: abs("/blog"), name: "بلاگ اک‌دراپ", inLanguage: "fa-IR", isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID },
          blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: abs(`/blog/${p.slug}`), datePublished: new Date(p.createdAt).toISOString(), dateModified: new Date(p.updatedAt).toISOString() })) },
        breadcrumbLd([["بلاگ", "/blog"]]),
      ]} />
      <header className="band">
        <Crumbs items={[["بلاگ"]]} />
        <h1>راهنمای خرید و مقایسه</h1><p>قبل از خرید هر اشتراک خارجی بخوانید: چه چیزی می‌گیرید، کدام نسخه به کارتان می‌آید و چطور بی‌دردسر فعالش کنید.</p>
        <form className="bl-s" action="/blog" role="search">
          <Icon id="search" /><input id="bl-q" aria-label="جست‌وجو در بلاگ" name="q" type="search" defaultValue={q} placeholder="جست‌وجو در راهنماها، مثلاً اسپاتیفای یا گیفت کارت" enterKeyHint="search" />
          {tag && <input type="hidden" name="tag" value={tag} />}
          <button className="btn btn-paper" type="submit">جست‌وجو</button>
        </form>
        <small className="bl-count">{fa(posts.length)} راهنما، {fa(tags.length)} موضوع</small></header>
      {q && <p className="bl-res" aria-live="polite">{shown.length ? <>{fa(shown.length)} مطلب برای «{q}»</> : <>برای «{q}» مطلبی پیدا نشد.</>} <Link className="link" href={tag ? `/blog?tag=${encodeURIComponent(tag)}` : "/blog"}>پاک کردن جست‌وجو</Link></p>}
      {lead && <FeaturedPost p={lead} />}
      {tags.length > 1 && <nav className="chips" aria-label="موضوع‌ها"><Link href="/blog" className={!tag ? "on" : ""} aria-current={!tag ? "page" : undefined}>همه</Link>
        {tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className={tag === t ? "on" : ""} aria-current={tag === t ? "page" : undefined}>{t}<small>{fa(count.get(t)!)}</small></Link>)}</nav>}
      {!shown.length ? <EmptyState icon="book" title={q ? "مطلبی پیدا نشد" : "مطلبی در این موضوع نیست"} text={q ? "کلمه دیگری امتحان کنید یا از پشتیبانی بپرسید." : undefined}><Link className="btn btn-line" href="/blog">همه مطالب</Link></EmptyState>
        : <ul className="bl-g">{list.map((p) => <li key={p.slug}><PostCard p={p} /></li>)}</ul>}
    </main>
  );
}
