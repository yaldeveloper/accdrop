import Link from "next/link";
import { readMinutes, type Post } from "@/lib/blog";
import { fa, faDate } from "@/lib/format";
import { productById } from "@/lib/catalog";
import { logoOf } from "@/lib/logos";
import { BrandLogo, Glyph } from "./brand";

/** A steady pseudo-random number between 0 and 1, the same one the footer's pixels use. */
const noise = (i: number, j: number, seed: number) => { const n = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
const seedOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);

/** Black square pixels rising from the bottom edge and a few loose ones, like the footer's edge; different for every post. */
function Pixels({ seed }: { seed: number }) {
  const cols = 32, rows = 18, cells: [number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const depth = (j - 11) / 6; // 0 a little below the middle, 1 at the bottom edge
    if (depth > 0 && noise(i, j, seed) < depth * depth * 0.9) cells.push([i, j]);
    else if (j < 5 && noise(i, j, seed + 1) > 0.985) cells.push([i, j]);
  }
  return (
    <svg className="bcv-px" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {cells.map(([i, j]) => <rect key={`${i}-${j}`} x={i} y={j} width="1.02" height="1.02" />)}
    </svg>
  );
}

/** Whether a #rrggbb colour is dark enough that black pixels would vanish on it. */
const isDark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 70; };

/** The post's picture: its colour, its pixels and the logos of the services it is about. */
export function PostCover({ p, big = false }: { p: Post; big?: boolean }) {
  // One disc per logo: ChatGPT Go, Plus and Pro share one.
  const logos = p.products.filter((id, i, a) => a.findIndex((x) => (logoOf(productById(x)) ?? x) === (logoOf(productById(id)) ?? id)) === i).slice(0, 3);
  return (
    <div className={`bcv ${big ? "bcv-big" : ""} ${isDark(p.cover) ? "bcv-dark" : ""}`} style={{ "--c": p.cover } as React.CSSProperties} aria-hidden="true">
      <Pixels seed={seedOf(p.slug)} />
      <span className="bcv-logos">
        {logos.length ? logos.map((id, i) => <span key={id} className="bcv-disc" style={{ "--i": i } as React.CSSProperties}><BrandLogo id={id} size={big ? 64 : 44} /></span>)
          : <span className="bcv-disc"><Glyph /></span>}
      </span>
      {p.tags[0] && <span className="bcv-tag">{p.tags[0]}</span>}
    </div>
  );
}

const Meta = ({ p }: { p: Post }) => <small className="bl-m">{faDate(p.createdAt, false)}<i aria-hidden="true" />{fa(readMinutes(p.body))} دقیقه مطالعه</small>;

export function PostCard({ p }: { p: Post }) {
  return (
    <Link href={`/blog/${p.slug}`} className="bl-c">
      <PostCover p={p} />
      <span className="bl-t"><h2>{p.title}</h2><p>{p.excerpt}</p><Meta p={p} /></span>
    </Link>
  );
}

/** The newest post, wide, at the top of the blog. */
export function FeaturedPost({ p }: { p: Post }) {
  return (
    <Link href={`/blog/${p.slug}`} className="bl-f">
      <PostCover p={p} big />
      <span className="bl-t"><small className="bl-new">تازه‌ترین راهنما</small><h2>{p.title}</h2><p>{p.excerpt}</p><Meta p={p} /><span className="btn btn-paper">خواندن مطلب</span></span>
    </Link>
  );
}

/** A compact line: a small cover beside the title. */
export function PostRow({ p }: { p: Post }) {
  return (
    <Link href={`/blog/${p.slug}`} className="hb-row">
      <PostCover p={p} />
      <span className="bl-t"><h3>{p.title}</h3><p>{p.excerpt}</p><Meta p={p} /></span>
    </Link>
  );
}

/** The home page's window on the blog: the newest guide large, the next three as compact lines. */
export function HomeBlog({ posts }: { posts: Post[] }) {
  const [lead, ...rest] = posts;
  if (!lead) return null;
  return (
    <section className="sec hb" aria-labelledby="hb-h">
      <div className="sec-h"><div><h2 id="hb-h">راهنمای خرید و مقایسه</h2><p>قبل از خرید بخوانید: کدام نسخه، کدام روش تحویل، چه نکته‌ای</p></div><Link className="more" href="/blog">همه راهنماها</Link></div>
      <div className="hb-g">
        <Link href={`/blog/${lead.slug}`} className="hb-lead">
          <PostCover p={lead} big />
          <span className="bl-t"><small className="bl-new">تازه‌ترین</small><h3>{lead.title}</h3><p>{lead.excerpt}</p><Meta p={lead} /></span>
        </Link>
        <ul className="hb-list">{rest.slice(0, 3).map((p) => <li key={p.slug}><PostRow p={p} /></li>)}</ul>
      </div>
    </section>
  );
}
