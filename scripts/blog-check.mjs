// Checks the built-in blog posts against the SEO checklist the panel uses (lib/blog-seo.ts): focus keyword, length,
// internal links (and that each one points at a page that exists), product links and the FAQ section.
//   npm run blog:check            fails when a post has a broken link or scores under 80
import { SEED_POSTS } from "../lib/blog-posts.ts";
import { faqsOf, seoChecks, seoScore, sitePaths } from "../lib/blog-seo.ts";
import { CONTENT } from "../lib/content.ts";
import { SHELF_PAGES } from "../lib/shelf-pages.ts";

const site = sitePaths(Object.values(CONTENT).map((c) => c.slug), Object.keys(SHELF_PAGES), SEED_POSTS.filter((p) => p.published).map((p) => p.slug));
let bad = 0;
for (const p of SEED_POSTS) {
  const checks = seoChecks(p, site), score = seoScore(checks), fails = checks.filter((c) => !c.ok);
  const broken = fails.some((c) => c.label.startsWith("لینک خراب"));
  if (broken || score < 80) bad++;
  console.log(`${broken || score < 80 ? "✗" : "✓"} ${String(score).padStart(3)}  ${p.slug}  (${faqsOf(p.body).length} FAQ)`);
  for (const c of fails) console.log(`        - ${c.label}`);
}
if (bad) { console.error(`\n${bad} post(s) need work.`); process.exit(1); }
console.log(`\nAll ${SEED_POSTS.length} posts pass.`);
