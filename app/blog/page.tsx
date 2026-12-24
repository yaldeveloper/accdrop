import type { Metadata } from "next";
import Link from "next/link";
import { allPosts } from "@/lib/server/blog";
import { PostCard } from "@/components/post-card";
import { Crumbs, EmptyState } from "@/components/ui";
import { abs, breadcrumbLd, JsonLd, ORG_ID, pageMeta, WEBSITE_ID } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = pageMeta({ title: "بلاگ اک‌دراپ: راهنمای خرید و مقایسه سرویس‌های هوش مصنوعی", description: "راهنمای خرید، مقایسه و آموزش ChatGPT، Gemini، Perplexity و سرویس‌های دیجیتال دیگر به زبان ساده.", path: "/blog" });

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const { tag } = await searchParams;
  const posts = await allPosts();
  const tags = [...new Set(posts.flatMap((p) => p.tags))];
  const list = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return (
    <main className="wrap bl">
      <JsonLd nodes={[
        { "@type": "Blog", "@id": `${abs("/blog")}#blog`, url: abs("/blog"), name: "بلاگ اک‌دراپ", inLanguage: "fa-IR", isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID },
          blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: abs(`/blog/${p.slug}`), datePublished: new Date(p.createdAt).toISOString(), dateModified: new Date(p.updatedAt).toISOString() })) },
        breadcrumbLd([["بلاگ", "/blog"]]),
      ]} />
      <header className="band">
        <Crumbs items={[["بلاگ"]]} />
        <h1>راهنمای خرید و مقایسه</h1><p>مطالبی برای انتخاب آگاهانه سرویس‌های هوش مصنوعی و ابزارهای دیجیتال.</p></header>
      {tags.length > 1 && <nav className="chips" aria-label="موضوع‌ها"><Link href="/blog" className={!tag ? "on" : ""} aria-current={!tag ? "page" : undefined}>همه</Link>
        {tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className={tag === t ? "on" : ""} aria-current={tag === t ? "page" : undefined}>{t}</Link>)}</nav>}
      {!list.length ? <EmptyState icon="book" title="مطلبی در این موضوع نیست"><Link className="btn btn-line" href="/blog">همه مطالب</Link></EmptyState>
        : <ul className="bl-g">{list.map((p) => <li key={p.slug}><PostCard p={p} /></li>)}</ul>}
    </main>
  );
}
