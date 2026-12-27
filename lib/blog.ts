// Blog posts. Admins write posts in the panel (stored in the `posts` table); these built-in posts are the starting set
// (lib/blog-posts.ts) and can be overridden from the panel by saving a post with the same slug. SEO rules: lib/blog-seo.ts.
export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  /** Simple markdown: "## heading", "### sub", "- list", "1. list", "> note", **bold**, [text](url). */
  body: string;
  tags: string[];
  /** The search phrase the post is written for, e.g. «خرید اسپاتیفای پرمیوم». Drives the panel's SEO checklist. */
  keyword?: string;
  /** Product ids to promote under the post. */
  products: string[];
  /** Accent colour for the cover. */
  cover: string;
  published: boolean;
  createdAt: number;
  updatedAt: number;
};

export { SEED_POSTS } from "./blog-posts";

/** Reading time in minutes (Persian text, ~200 words a minute). */
export const readMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 200));
