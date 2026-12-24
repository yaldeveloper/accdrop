// Category landing pages (/services/ai, /services/music, …): the search phrase each one is written for, and its copy.
// Product names in titles come from the shelf's own listings, so the copy never names something the shop does not sell.
import type { Shelf } from "./shelves";

export type ShelfPage = {
  /** Visible heading and the start of the title. */
  h1: string;
  /** One or two sentences under the heading, also the start of the meta description. */
  intro: string;
};

/** Shelves without an entry (VPN) get no landing page; they stay on /services. */
export const SHELF_PAGES: Partial<Record<Shelf, ShelfPage>> = {
  ai: {
    h1: "خرید اکانت هوش مصنوعی",
    intro: "اشتراک ChatGPT، Gemini، Claude، Perplexity و ابزارهای هوش مصنوعی دیگر را با پرداخت تومانی بخرید؛ اکانت آماده یا فعال‌سازی روی حساب خودتان، با گارانتی و پشتیبانی فارسی.",
  },
  design: {
    h1: "خرید اکانت ابزارهای طراحی و تولید محتوا",
    intro: "اشتراک Canva Pro، CapCut Pro، Gamma و ابزارهای ساخت ویدیو و ارائه برای ادمین‌ها، طراح‌ها و تولیدکننده‌های محتوا، با پرداخت تومانی و تحویل در صفحه سفارش.",
  },
  music: {
    h1: "خرید اشتراک موسیقی، فیلم و سرگرمی",
    intro: "اشتراک اسپاتیفای پرمیوم، تایدال و سرویس‌های پخش آنلاین دیگر را بدون کارت ارزی بخرید؛ با گارانتی تا پایان دوره و پشتیبانی فارسی.",
  },
  learn: {
    h1: "خرید اشتراک آموزش و یادگیری زبان",
    intro: "Super Duolingo، Coursera Plus و پلتفرم‌های آموزشی دیگر را با پرداخت تومانی فعال کنید؛ برای یادگیری زبان، مهاجرت و دوره‌های تخصصی.",
  },
  soft: {
    h1: "خرید لایسنس و اشتراک نرم‌افزار",
    intro: "Microsoft 365، لایسنس ویندوز، Notion، Zoom و نرم‌افزارهای کاری و بهره‌وری با قیمت تومانی؛ لایسنس اورجینال با تحویل در صفحه سفارش.",
  },
  social: {
    h1: "خرید اشتراک شبکه‌های اجتماعی",
    intro: "تلگرام پرمیوم روی آیدی خودتان، LinkedIn Premium و اشتراک‌های شبکه‌های اجتماعی دیگر را بدون نیاز به کارت ارزی بخرید.",
  },
  gift: {
    h1: "خرید گیفت کارت",
    intro: "گیفت کارت آیتیونز و اپل برای آمریکا، انگلیس، ترکیه و کارت‌های هدیه دیگر، با پرداخت تومانی و تحویل کد در صفحه سفارش.",
  },
  other: {
    h1: "سایر سرویس‌های دیجیتال",
    intro: "سرویس‌ها و اشتراک‌های دیجیتال دیگر با پرداخت تومانی، گارانتی و پشتیبانی فارسی.",
  },
};

/** Where a category link goes: its landing page, or the filtered list for a shelf without one. */
export const shelfHref = (s: Shelf) => (SHELF_PAGES[s] ? `/services/${s}` : `/services?c=${s}`);
