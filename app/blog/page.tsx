import type { Metadata } from "next";
import Link from "next/link";
import { allPosts } from "@/lib/server/blog";
import { PostCard } from "@/components/post-card";
import { Crumbs, EmptyState } from "@/components/ui";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "بلاگ اک‌دراپ: راهنمای خرید و مقایسه سرویس‌های هوش مصنوعی",
  description: "راهنمای خرید، مقایسه و آموزش ChatGPT، Gemini، Perplexity و سرویس‌های دیجیتال دیگر به زبان ساده.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const { tag } = await searchParams;
  const posts = await allPosts();
  const tags = [...new Set(posts.flatMap((p) => p.tags))];
  const list = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return (
    <main className="wrap bl">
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
