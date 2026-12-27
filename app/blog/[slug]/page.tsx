import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCTS, minPrice, soldOut } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { readMinutes } from "@/lib/blog";
import { faqsOf, relatedPosts } from "@/lib/blog-seo";
import { allPosts, getPost } from "@/lib/server/blog";
import { loadCatalog } from "@/lib/server/catalog";
import { fa, faDate } from "@/lib/format";
import { PostCard } from "@/components/post-card";
import { Crumbs, Price, ProductLogo } from "@/components/ui";
import { Markdown, slugifyHeading } from "@/components/md";
import { abs, breadcrumbLd, JsonLd, LOGO, ogPath, ORG_ID, pageMeta, SITE, WEBSITE_ID } from "@/lib/site";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await allPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPost((await params).slug);
  if (!p) return {};
  return pageMeta({ title: p.title, description: p.excerpt, path: `/blog/${p.slug}`, type: "article", published: new Date(p.createdAt).toISOString(), modified: new Date(p.updatedAt).toISOString() });
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  await loadCatalog();
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const products = post.products.map((id) => PRODUCTS.find((p) => p.id === id)).filter((p) => !!p);
  const heads = post.body.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.slice(3));
  const more = relatedPosts(post, await allPosts(), 3);
  const faqs = faqsOf(post.body);
  const updated = post.updatedAt - post.createdAt > 864e5;
  const url = abs(`/blog/${post.slug}`);
  const ld = [
    { "@type": "BlogPosting", "@id": `${url}#post`, headline: post.title, description: post.excerpt, url, mainEntityOfPage: url, image: { "@type": "ImageObject", url: abs(ogPath(`/blog/${post.slug}`)), width: 1200, height: 630 },
      datePublished: new Date(post.createdAt).toISOString(), dateModified: new Date(post.updatedAt).toISOString(), inLanguage: "fa-IR", keywords: [post.keyword, ...post.tags].filter(Boolean).join("، "),
      wordCount: post.body.split(/\s+/).length, isPartOf: { "@id": WEBSITE_ID },
      author: { "@type": "Organization", "@id": ORG_ID, name: SITE.name, url: `${SITE.url}/` }, publisher: { "@type": "Organization", "@id": ORG_ID, name: SITE.name, logo: { "@type": "ImageObject", url: LOGO } },
      ...(products.length ? { about: products.map((p) => ({ "@type": "Product", name: p.name, url: abs(productHref(p)) })) } : {}) },
    breadcrumbLd([["بلاگ", "/blog"], [post.title, `/blog/${post.slug}`]]),
    ...(faqs.length ? [{ "@type": "FAQPage", "@id": `${url}#faq`, url, inLanguage: "fa-IR",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
  ];
  return (
    <main className="wrap bp">
      <JsonLd nodes={ld} />
      <header className="band">
        <Crumbs items={[["بلاگ", "/blog"], [post.title]]} />
        <small>{post.tags.join("، ")}</small><h1>{post.title}</h1><p>{post.excerpt}</p><small>{updated ? <>به‌روزرسانی <time dateTime={new Date(post.updatedAt).toISOString()}>{faDate(post.updatedAt, false)}</time></> : <time dateTime={new Date(post.createdAt).toISOString()}>{faDate(post.createdAt, false)}</time>}، {fa(readMinutes(post.body))} دقیقه مطالعه، نوشته تیم اک‌دراپ</small></header>
      <article className="bp-body"><Markdown text={post.body} /></article>
      <aside className="bp-side">
        {products.length > 0 && (
          <section className="panel"><h2>سرویس‌های این مطلب</h2>
            {products.map((p) => <Link key={p.id} className="bp-p" href={productHref(p)}><ProductLogo id={p.id} size={44} /><span><b><bdi>{p.name}</bdi></b>{soldOut(p) ? <small className="muted">ناموجود</small> : <Price value={minPrice(p)} from />}</span></Link>)}
          </section>
        )}
        {heads.length > 1 && <nav className="panel bp-toc" aria-label="فهرست مطلب"><h2>در این مطلب</h2>{heads.map((h) => <a key={h} href={`#${slugifyHeading(h)}`}>{h}</a>)}</nav>}
      </aside>
      {more.length > 0 && <section className="bp-more"><div className="sec-h"><h2>مطالب مرتبط</h2></div><ul className="bl-g">{more.map((p) => <li key={p.slug}><PostCard p={p} /></li>)}</ul></section>}
    </main>
  );
}
