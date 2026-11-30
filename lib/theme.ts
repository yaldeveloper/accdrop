import { ALL_PRODUCTS } from "./catalog";
// Per-product identity: brand colours and the kind of scene the product page shows.
export type Motif = "chat" | "code" | "canvas" | "video" | "doc" | "work" | "lang" | "tg" | "stars" | "gift" | "appleid" | "sim";
export type Theme = { c: string; c2: string; motif: Motif; ask?: string; reply?: string };

export const THEME: Record<string, Theme> = {
  chatgpt: { c: "#10A37F", c2: "#7CE0C3", motif: "chat", ask: "یک ایمیل رسمی برای تمدید قرارداد بنویس", reply: "حتماً. پیش‌نویس با لحن رسمی و سه گزینه برای عنوان آماده است…" },
  gemini: { c: "#4F8DFD", c2: "#B79CFF", motif: "chat", ask: "ایمیل‌های این هفته را خلاصه کن", reply: "۱۲ ایمیل جدید داری؛ سه مورد نیاز به پاسخ امروز دارند…" },
  perplexity: { c: "#20B8CD", c2: "#9BE7F0", motif: "chat", ask: "بهترین لپ‌تاپ برنامه‌نویسی زیر ۱۰۰۰ دلار؟", reply: "بر اساس ۸ منبع معتبر، سه گزینه با مقایسه باتری و رم…" },
  grok: { c: "#E7E9EA", c2: "#8B98A5", motif: "chat", ask: "امروز در X درباره هوش مصنوعی چه خبر است؟", reply: "سه موضوع داغ امروز، با پست‌های اصلی و واکنش‌ها…" },
  "grok-cursor": { c: "#7C9CFF", c2: "#C7D3FF", motif: "code" },
  netflix: { c: "#E50914", c2: "#FF8A8A", motif: "video" },
  "youtube-premium": { c: "#FF0033", c2: "#FFB3C1", motif: "video" },
  elevenlabs: { c: "#E7E9EA", c2: "#8B98A5", motif: "chat" },
  cursor: { c: "#7C9CFF", c2: "#C7D3FF", motif: "code" },
  copilot: { c: "#A371F7", c2: "#D2B8FF", motif: "code" },
  adobe: { c: "#FF3B30", c2: "#FF9A62", motif: "canvas" },
  canva: { c: "#00C4CC", c2: "#8B3DFF", motif: "canvas" },
  capcut: { c: "#3DDBD9", c2: "#E8E8E8", motif: "video" },
  notion: { c: "#EDEBE7", c2: "#9B9A97", motif: "doc" },
  linkedin: { c: "#2E8BE6", c2: "#E8B64C", motif: "work" },
  duolingo: { c: "#58CC02", c2: "#FFC800", motif: "lang" },
  tgpremium: { c: "#2AABEE", c2: "#8B6CFF", motif: "tg" },
  spotify: { c: "#1ED760", c2: "#0E7A3A", motif: "gift" },
  "canva-pro": { c: "#00C4CC", c2: "#8B3DFF", motif: "canvas" },
  "zoom-pro": { c: "#2D8CFF", c2: "#9CC8FF", motif: "video" },
  "microsoft-365": { c: "#D83B01", c2: "#FFB38A", motif: "doc" },
  "windows-pro": { c: "#0078D4", c2: "#7CC4FF", motif: "doc" },
  coursera: { c: "#0056D2", c2: "#8DB8FF", motif: "lang" },
  gamma: { c: "#8B5CF6", c2: "#D8C7FF", motif: "canvas" },
  soundcloud: { c: "#FF5500", c2: "#FF9A3C", motif: "gift" },
};

export function themeOf(id: string): Theme {
  const p = ALL_PRODUCTS.find((x) => x.id === id);
  const byCat: Record<string, Motif> = { ai: "chat", work: "work", telegram: "tg", music: "gift", stream: "video" };
  const t = THEME[id] ?? (p?.family ? THEME[p.family] : undefined) ?? { c: "#B9FF63", c2: "#63E6BE", motif: byCat[p?.category ?? "ai"] ?? "chat",
    ask: "از کجا شروع کنم؟", reply: `با ${p?.name ?? "این سرویس"} چند دقیقه‌ای راه می‌افتی؛ قدم اول را با هم برداریم…` };
  const color = p?.color;
  return color ? { ...t, c: color } : t;
}
