// The home page's «هوش مصنوعی، برای هر کاری»: one card per job, each with the tools in stock that do it. Made on the server from
// the live catalogue, so a tool out of stock drops out and a job with none left is not shown.
import { brandOf, type Product, type Selection } from "./catalog";
import { nameOf, useOf } from "./cards";
import { productHref } from "./content";
import { cardPrice, cheapest, entryVariant } from "./versions";

export type AiKind = "write" | "research" | "video" | "design" | "slides" | "voice" | "code";
export type AiTool = Selection & { name: string; use: string; price: number; from: boolean; href: string };
export type AiJob = { kind: AiKind; title: string; text: string; tools: AiTool[] };

/** Brands in the order they are offered for the job: the first in stock is the main pick. */
const JOBS: (Omit<AiJob, "tools"> & { brands: string[] })[] = [
  { kind: "write", title: "بنویس و بپرس", text: "کپشن، ایمیل، ترجمه و جواب سؤال", brands: ["chatgpt", "claude-pro-renew", "gemini"] },
  { kind: "research", title: "تحقیق کن", text: "جواب مرتب با منبع، به‌جای ده‌ها تب باز", brands: ["perplexity", "gemini", "google-ai-pro"] },
  { kind: "design", title: "طراحی کن", text: "پست، استوری، لوگو و منو با قالب آماده", brands: ["canva-pro", "adobe-express", "figma"] },
  { kind: "video", title: "ویدئو بساز", text: "زیرنویس خودکار، حذف پس‌زمینه، قالب ریلز", brands: ["capcut", "kling"] },
  { kind: "slides", title: "ارائه بساز", text: "موضوع را بنویسید، اسلاید آماده بگیرید", brands: ["gamma"] },
  { kind: "voice", title: "صدا بساز", text: "متن به صدای طبیعی، برای پادکست و تیزر", brands: ["elevenlabs"] },
  { kind: "code", title: "کد بزن", text: "سایت و اپ بسازید، خطا را پیدا کنید", brands: ["grok-cursor", "claude-pro-renew"] },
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
