# AccDrop SEO and content plan

The goal is to rank for what Iranian buyers type into Google before they buy a foreign subscription ("خرید …", "… چیست", "… یا …؟"), and to turn those readers into orders by linking each post to the product page it is about.

## How the system works

| Piece | Where | What it does |
| --- | --- | --- |
| Built-in posts | `lib/blog-posts.ts` | The starting set. A post saved in the admin panel with the same slug replaces the built-in one. |
| SEO rules | `lib/blog-seo.ts` | FAQ parsing, related posts, the checklist and the 0 to 100 score. The panel, the post page and the check script all use these rules. |
| Focus keyword | `keyword` field (panel and `posts.keyword` column) | The one search phrase the post is written for. |
| FAQ rich results | "## سؤال‌های رایج" section, one "### " per question | Rendered as normal text and sent to Google as `FAQPage` structured data. |
| Internal links | in the post body, plus automatic links | Each post shows up to 3 related posts (shared products count most, then shared tags). Product pages list the posts that name them, and category pages (`/services/ai` …) list their buying guides. |
| Sitemap, RSS, llms.txt | `app/sitemap.ts`, `app/blog/rss.xml`, `app/llms.txt` | Every published post is listed automatically. |
| Panel score | Admin › Blog | A live checklist beside the editor, and an "SEO n" tag on every post in the list. |
| Check script | `npm run blog:check` | Fails when a built-in post has a broken internal link or scores under 80. Run it before every merge that touches posts. |

## Writing rules

1. One post, one search phrase. Put it in the title, in the excerpt or first paragraph, and in the `keyword` field.
2. Title 25 to 65 characters; excerpt 70 to 165 characters (that is what Google shows).
3. Start with the answer in one or two sentences, then explain.
4. At least three `## ` sections and at least three internal links: the product page, the category page and one related post.
5. End with "## سؤال‌های رایج" and at least three "### " questions, written the way people ask them.
6. No prices in the text: they follow the Tether rate. Link the product page instead, which always shows the current price.
7. Say only what the shop really delivers (delivery method, what the buyer needs, warranty), using the same words as the product page.
8. Pick products in "سرویس‌های مرتبط" so the post appears on those product pages.
9. Revisit every post at least every six months; editing it updates its "به‌روزرسانی" date.

## Topic clusters

Each cluster has a pillar page (the category page or the main buying guide) and supporting posts that link to it. ✓ = published.

### Artificial intelligence (`/services/ai`)
- ✓ خرید ChatGPT Plus در ایران (`buy-chatgpt-plus-iran`)
- ✓ مقایسه ChatGPT Go و Plus و Pro (`chatgpt-go-plus-pro`)
- ChatGPT یا Gemini یا Claude؛ کدام هوش مصنوعی بهتر است؟ (when Gemini and Claude are back in stock)
- خرید Claude Pro در ایران (when in stock)
- Gemini Pro و Google AI Pro چیست؟ (when in stock)
- ChatGPT Business برای تیم‌ها و شرکت‌ها
- آموزش استفاده از ChatGPT برای پایان‌نامه و مقاله
- Cursor و ابزارهای هوش مصنوعی برای برنامه‌نویس‌ها

### Design and content (`/services/design`)
- ✓ Canva Pro یا CapCut Pro (`canva-vs-capcut-content-creators`)
- آموزش ساخت ارائه با Gamma
- ۱۰ ترفند CapCut برای ریلز اینستاگرام

### Music and entertainment (`/services/music`)
- ✓ خرید اسپاتیفای پرمیوم (`spotify-premium-iran`)
- اسپاتیفای یا تایدال؛ کیفیت صدا

### Social (`/services/social`)
- ✓ خرید تلگرام پرمیوم (`telegram-premium-guide`)
- ✓ خرید لینکدین پرمیوم (`linkedin-premium-worth-it`)
- ساخت پروفایل لینکدین برای کاریابی خارج از کشور

### Software (`/services/soft`)
- ✓ خرید Microsoft 365 و لایسنس ویندوز (`microsoft-365-windows-license`)
- Notion برای مدیریت کار و درس

### Learning (`/services/learn`)
- ✓ Super Duolingo یا Coursera Plus (`duolingo-coursera-learning`)
- بهترین گواهی‌های Coursera برای رزومه

### Gift cards (`/services/gift`)
- ✓ خرید گیفت کارت اپل؛ کدام ریجن؟ (`apple-gift-card-region`)
- ساخت Apple ID آمریکا و ترکیه

### Trust (links to `/guarantee`)
- ✓ اکانت آماده یا فعال‌سازی روی ایمیل (`ready-account-vs-own-account`)
- ✓ خرید امن اکانت خارجی (`safe-buying-foreign-subscriptions`)

## Publishing rhythm

Two posts a week is enough to grow steadily. Prefer topics for products that are in stock, and write the comparison posts first: they rank fastest and lead to the most orders.

## Monthly tracking routine (Google Search Console)

1. Performance › Search results, last 28 days, filter Page contains `/blog/`. Note clicks, impressions, CTR and average position for each post.
2. Queries with many impressions and a position between 5 and 20: add that exact phrase to the post (a heading or an FAQ question) or write a new post for it.
3. Pages with many impressions and a CTR under 2%: rewrite the title and excerpt.
4. Pages › Not indexed: fix anything under `/blog/` and request indexing.
5. In the admin traffic page, check views of `/blog/…` pages next to the product pages they link to.
6. Add new topics from step 2 to the clusters above.
