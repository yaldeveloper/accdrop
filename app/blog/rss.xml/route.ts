// RSS feed of the blog: feed readers, and search engines that discover new posts from feeds.
import { allPosts } from "@/lib/server/blog";
import { abs, SITE } from "@/lib/site";

export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const posts = await allPosts();
  const items = posts.map((p) => `
    <item>
      <title>${esc(p.title)}</title>
      <link>${abs(`/blog/${p.slug}`)}</link>
      <guid isPermaLink="true">${abs(`/blog/${p.slug}`)}</guid>
      <description>${esc(p.excerpt)}</description>
      <pubDate>${new Date(p.createdAt).toUTCString()}</pubDate>
      ${p.tags.map((t) => `<category>${esc(t)}</category>`).join("")}
    </item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>بلاگ اک‌دراپ</title>
    <link>${abs("/blog")}</link>
    <atom:link href="${abs("/blog/rss.xml")}" rel="self" type="application/rss+xml" />
    <description>راهنمای خرید، مقایسه و آموزش سرویس‌های هوش مصنوعی و ابزارهای دیجیتال</description>
    <language>fa-IR</language>
    <image><url>${SITE.url}/brand/logo-512.png</url><title>بلاگ اک‌دراپ</title><link>${abs("/blog")}</link></image>
    ${posts[0] ? `<lastBuildDate>${new Date(Math.max(...posts.map((p) => p.updatedAt))).toUTCString()}</lastBuildDate>` : ""}${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
