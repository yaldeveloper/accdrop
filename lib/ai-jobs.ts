// The home page's «با هوش مصنوعی چی می‌سازید؟»: one slide per job, each with the tools in stock that do it. Made on the server from
// the live catalogue, so a tool out of stock drops out and a job with none left is not shown.
import { brandOf, type Product, type Selection } from "./catalog";
import { nameOf, useOf } from "./cards";
import { productHref } from "./content";
import { cardPrice, cheapest, entryVariant } from "./versions";

export type AiKind = "write" | "research" | "video" | "design" | "slides" | "voice" | "code";
export type AiTool = Selection & { name: string; use: string; price: number; from: boolean; href: string };
export type AiJob = { kind: AiKind; tab: string; title: string; text: string; prompt: string; tools: AiTool[] };

/** Brands in the order they are offered for the job: the first in stock is the main pick. */
const JOBS: (Omit<AiJob, "tools"> & { brands: string[] })[] = [
  { kind: "write", tab: "بنویس", title: "بنویس و بپرس", brands: ["chatgpt", "claude-pro-renew", "gemini"],
    text: "کپشن، ایمیل کاری، ترجمه یا جواب یک سؤال درسی؛ فقط بنویسید چه می‌خواهید، چند ثانیه بعد متن آماده است.",
    prompt: "یه کپشن کوتاه برای افتتاحیه‌ی کافه‌ام بنویس" },
  { kind: "research", tab: "تحقیق کن", title: "تحقیق کن", brands: ["perplexity", "gemini", "google-ai-pro"],
    text: "به‌جای ده‌ها تب باز، یک جواب مرتب با منبع بگیرید؛ برای پایان‌نامه، شناخت بازار یا یک خرید مهم.",
    prompt: "بهترین لپ‌تاپ برنامه‌نویسی زیر هزار دلار کدام است؟" },
  { kind: "video", tab: "ویدئو بساز", title: "ویدئو بساز", brands: ["capcut", "kling"],
    text: "زیرنویس خودکار، حذف پس‌زمینه و قالب‌های آماده‌ی ریلز؛ ویدئوی حرفه‌ای را با همان گوشی بسازید.",
    prompt: "برای این ویدئو زیرنویس فارسی خودکار بساز" },
  { kind: "design", tab: "طراحی کن", title: "طراحی کن", brands: ["canva-pro", "adobe-express", "figma"],
    text: "پست، استوری، لوگو و منو با هزاران قالب آماده؛ پس‌زمینه‌ی عکس را هم با یک کلیک بردارید.",
    prompt: "یه پست تبلیغاتی برای حراج آخر هفته طراحی کن" },
  { kind: "slides", tab: "ارائه بساز", title: "ارائه بساز", brands: ["gamma"],
    text: "موضوع را بنویسید؛ چند ثانیه بعد اسلایدهای مرتب با تصویر و نمودار تحویل بگیرید، آماده‌ی کلاس یا جلسه.",
    prompt: "یه ارائه‌ی ۸ اسلایدی درباره‌ی انرژی خورشیدی بساز" },
  { kind: "voice", tab: "صدا بساز", title: "صدا بساز", brands: ["elevenlabs"],
    text: "متن را به صدای طبیعی و گرم تبدیل کنید؛ برای پادکست، تیزر تبلیغاتی یا صداگذاری ویدئو.",
    prompt: "این متن را با صدای گرم و آرام بخوان" },
  { kind: "code", tab: "کد بزن", title: "کد بزن", brands: ["grok-cursor", "claude-pro-renew"],
    text: "از ایده تا سایت و اپ؛ هوش مصنوعی کنار شما کد می‌نویسد، توضیح می‌دهد و خطا را پیدا می‌کند.",
    prompt: "یه دکمه‌ی خرید با انیمیشن برای سایتم بنویس" },
];

function toolOf(p: Product): AiTool {
  const v = entryVariant(p), s = cheapest(v), { price, from } = cardPrice(p);
  return { ...s, name: nameOf(p), use: useOf(p), price, from, href: productHref(v) };
}

/** `open` is what the home page may show: listed, not sold out. */
export function aiJobs(open: Product[]): AiJob[] {
  return JOBS.map(({ brands, ...job }) => ({
    ...job,
    tools: brands.map((b) => open.find((p) => brandOf(p) === b)).filter((p): p is Product => !!p).map(toolOf),
  })).filter((j) => j.tools.length > 0);
}
