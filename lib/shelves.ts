// The categories customers browse. A product's stored category (ai, work, music) is broad and also used by the admin panel;
// here each product is placed on a narrower shelf from what it is, so new products land somewhere sensible by themselves.
import { kindOf, listed, type Product } from "./catalog";

export type Shelf = "ai" | "design" | "learn" | "soft" | "vpn" | "music" | "social" | "gift" | "other";

/** In display order. */
export const SHELVES: Record<Shelf, string> = {
  ai: "هوش مصنوعی",
  design: "طراحی و تولید محتوا",
  music: "موسیقی و سرگرمی",
  learn: "آموزش و زبان",
  soft: "نرم‌افزار و بهره‌وری",
  social: "شبکه‌های اجتماعی",
  vpn: "امنیت و آنتی‌ویروس",
  gift: "گیفت کارت",
  other: "سایر سرویس‌ها",
};
export const SHELF_ICON: Record<Shelf, string> = {
  ai: "spark", design: "pen", music: "music", learn: "book", soft: "monitor", social: "users", vpn: "lock", gift: "gift", other: "grid",
};
/** Each category's tile colour on the home page, and the ink that reads on it. */
export const SHELF_COLOR: Record<Shelf, [bg: string, ink: string]> = {
  ai: ["#B9F54A", "#0B0C0E"], design: ["#FF5C8A", "#0B0C0E"], music: ["#7B5CFF", "#FFFFFF"], learn: ["#FFD23F", "#0B0C0E"],
  soft: ["#2F6BFF", "#FFFFFF"], social: ["#22C3EE", "#0B0C0E"], vpn: ["#0B0C0E", "#FFFFFF"], gift: ["#FF7A1A", "#0B0C0E"], other: ["#0B0C0E", "#FFFFFF"],
};
/** One or two words for what a product is, used under its name when it has no text of its own. */
export const SHELF_NOUN: Record<Shelf, string> = {
  ai: "اشتراک هوش مصنوعی", design: "ابزار طراحی و محتوا", music: "اشتراک سرگرمی", learn: "اشتراک آموزشی", soft: "نرم‌افزار",
  social: "اشتراک شبکه اجتماعی", vpn: "نرم‌افزار امنیتی", gift: "کارت هدیه", other: "سرویس دیجیتال",
};

const RULES: [Shelf, RegExp][] = [
  ["vpn", /bitdefender|kaspersky|malwarebytes|nod32|eset/],
  ["gift", /gift|itunes|steam|playstation|\bpsn\b|xbox|google play|razer|roblox|گیفت|کارت هدیه/],
  ["social", /telegram|linkedin|instagram|tiktok|discord|snapchat|\bx premium|twitter/],
  ["design", /canva|capcut|adobe|figma|gamma|envato|freepik|picsart|shutterstock|filmora|autodesk|elevenlabs|کپ کات|فتوشاپ/],
  ["learn", /duolingo|coursera|udemy|skillshare|busuu|quizlet|memrise|babbel|brilliant|datacamp|scribd|studocu/],
  ["music", /spotify|tidal|soundcloud|apple music|deezer|netflix|youtube|disney|hbo|prime video|crunchyroll|paramount|twitch/],
];
const cache = new Map<string, Shelf>();

export function shelfOf(p: Product): Shelf {
  const text = `${p.id} ${p.family ?? ""} ${p.name} ${p.maker}`.toLowerCase();
  const key = `${p.category}|${p.kind ?? ""}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const s: Shelf = kindOf(p) === "gift" ? "gift"
    : p.category === "ai" ? "ai"
    : RULES.find(([, re]) => re.test(text))?.[0]
    ?? (p.category === "music" ? "music"
      : /notion|microsoft|office|windows|zoom|grammarly|evernote|todoist|slack|jetbrains|github|tradingview|google one|workspace|dropbox|setapp|parallels/.test(text) ? "soft" : "other");
  cache.set(key, s);
  return s;
}

/** Links from before the narrower shelves existed (?c=work) keep working. */
export const asShelf = (v: string | null | undefined): Shelf | null => (v === "work" ? "soft" : v && v in SHELVES ? (v as Shelf) : null);

/** Shelves that have at least one product, with how many listings each holds. */
export function shelves(): { key: Shelf; title: string; count: number }[] {
  const n = new Map<Shelf, number>();
  for (const p of listed()) { const s = shelfOf(p); n.set(s, (n.get(s) ?? 0) + 1); }
  return (Object.keys(SHELVES) as Shelf[]).filter((k) => n.has(k)).map((k) => ({ key: k, title: SHELVES[k], count: n.get(k)! }));
}
