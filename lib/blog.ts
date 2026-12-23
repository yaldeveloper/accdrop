// Blog posts. Admins write posts in the panel (stored in the `posts` table); these built-in posts are the starting set
// and can be overridden from the panel by saving a post with the same slug.
export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  /** Simple markdown: "## heading", "### sub", "- list", "1. list", "> note", **bold**, [text](url). */
  body: string;
  tags: string[];
  /** Product ids to promote under the post. */
  products: string[];
  /** Accent colour for the cover. */
  cover: string;
  published: boolean;
  createdAt: number;
  updatedAt: number;
};

const d = (iso: string) => new Date(iso).getTime();

export const SEED_POSTS: Post[] = [
  {
    slug: "chatgpt-go-plus-pro", title: "ChatGPT Go، Plus یا Pro؛ کدام را بخرم؟",
    excerpt: "سه نسخه پولی ChatGPT را ساده مقایسه کرده‌ایم تا بدانید کدام برای شما مناسب‌تر است.",
    tags: ["هوش مصنوعی", "راهنمای خرید"], products: ["chatgpt-go", "chatgpt", "chatgpt-pro"], cover: "#10A37F", published: true,
    createdAt: d("2026-10-20"), updatedAt: d("2026-10-28"),
    body: `ChatGPT حالا سه نسخه پولی دارد و انتخاب بینشان برای خیلی‌ها گیج‌کننده است. خلاصه‌اش این است: **Go برای استفاده سبک، Plus برای بیشتر آدم‌ها، Pro برای کار سنگین و حرفه‌ای.**

## ChatGPT Go: ارزان و کافی برای شروع
اگر هر روز چند سؤال می‌پرسی، متن کوتاه می‌نویسید یا ترجمه می‌کنید، Go کافی است. سقف پیام و ساخت تصویرش خیلی بیشتر از نسخه رایگان است و قیمتش کمتر از نصف Plus.
- مناسب دانشجوها و استفاده روزمره
- بدون Deep Research کامل و Agent

## ChatGPT Plus: انتخاب بیشتر آدم‌ها
Plus همه امکانات اصلی را دارد: جدیدترین مدل‌ها، ساخت تصویر، حالت صوتی، Deep Research و Agent با سقف معقول. اگر مطمئن نیستید، Plus را انتخاب کنید.

## ChatGPT Pro: وقتی سقف برایت مهم است
Pro برای کسی است که روزی چند ساعت با ChatGPT کار می‌کند: پژوهشگر، برنامه‌نویس یا تحلیلگر. استفاده تقریباً نامحدود و حالت Pro برای سخت‌ترین سؤال‌ها.


## خلاصه
1. استفاده سبک و بودجه کم: Go
2. استفاده جدی و روزانه: Plus
3. کار حرفه‌ای بدون سقف: Pro`,
  },
];

/** Reading time in minutes (Persian text, ~200 words a minute). */
export const readMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 200));
