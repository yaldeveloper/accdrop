import { ALL_PRODUCTS } from "./catalog";
// Per-product identity: brand colours and the kind of scene the product page shows.
export type Motif = "chat" | "code" | "canvas" | "video" | "doc" | "work" | "lang" | "tg" | "stars" | "gift" | "appleid" | "sim";
export type Theme = { c: string; c2: string; motif: Motif; ask?: string; reply?: string };

export const THEME: Record<string, Theme> = {
  chatgpt: { c: "#10A37F", c2: "#7CE0C3", motif: "chat", ask: "یک ایمیل رسمی برای تمدید قرارداد بنویس", reply: "حتماً. پیش‌نویس با لحن رسمی و سه گزینه برای عنوان آماده است…" },
  gemini: { c: "#4F8DFD", c2: "#B79CFF", motif: "chat", ask: "ایمیل‌های این هفته را خلاصه کن", reply: "۱۲ ایمیل جدید داری؛ سه مورد نیاز به پاسخ امروز دارند…" },
  perplexity: { c: "#20B8CD", c2: "#9BE7F0", motif: "chat", ask: "بهترین لپ‌تاپ برنامه‌نویسی زیر ۱۰۰۰ دلار؟", reply: "بر اساس ۸ منبع معتبر، سه گزینه با مقایسه باتری و رم…" },
  grok: { c: "#E7E9EA", c2: "#8B98A5", motif: "chat", ask: "امروز در X درباره هوش مصنوعی چه خبر است؟", reply: "سه موضوع داغ امروز، با پست‌های اصلی و واکنش‌ها…" },
  cursor: { c: "#7C9CFF", c2: "#C7D3FF", motif: "code" },
  copilot: { c: "#A371F7", c2: "#D2B8FF", motif: "code" },
  adobe: { c: "#FF3B30", c2: "#FF9A62", motif: "canvas" },
  canva: { c: "#00C4CC", c2: "#8B3DFF", motif: "canvas" },
  capcut: { c: "#3DDBD9", c2: "#E8E8E8", motif: "video" },
  notion: { c: "#EDEBE7", c2: "#9B9A97", motif: "doc" },
  linkedin: { c: "#2E8BE6", c2: "#E8B64C", motif: "work" },
  duolingo: { c: "#58CC02", c2: "#FFC800", motif: "lang" },
  appleid: { c: "#C9CDD2", c2: "#6E7378", motif: "appleid" },
  applegift: { c: "#FF5A8A", c2: "#7A6BFF", motif: "gift" },
  tgpremium: { c: "#2AABEE", c2: "#8B6CFF", motif: "tg" },
  spotify: { c: "#1ED760", c2: "#0E7A3A", motif: "gift" },
  "apple-music": { c: "#FA2D48", c2: "#A23CFF", motif: "gift" },
  soundcloud: { c: "#FF5500", c2: "#FF9A3C", motif: "gift" },
  googleplay: { c: "#34A853", c2: "#FBBC04", motif: "gift" },
  steam: { c: "#66C0F4", c2: "#C7D5E0", motif: "gift" },
  playstation: { c: "#2E6DB4", c2: "#9CC2F0", motif: "gift" },
  xbox: { c: "#3FB43F", c2: "#B5E8B5", motif: "gift" },
  pubg: { c: "#F2A900", c2: "#FFE08A", motif: "gift" },
};

export function themeOf(id: string): Theme {
  const p = ALL_PRODUCTS.find((x) => x.id === id);
  const byCat: Record<string, Motif> = { ai: "chat", code: "code", create: "canvas", work: "work", telegram: "tg", apple: "gift", music: "gift", game: "gift" };
  const t = THEME[id] ?? (p?.family ? THEME[p.family] : undefined) ?? { c: "#B9FF63", c2: "#63E6BE", motif: byCat[p?.category ?? "ai"] ?? "chat",
    ask: "از کجا شروع کنم؟", reply: `با ${p?.name ?? "این سرویس"} چند دقیقه‌ای راه می‌افتی؛ قدم اول را با هم برداریم…` };
  const color = p?.color;
  return color ? { ...t, c: color } : t;
}
