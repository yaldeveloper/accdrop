// The home page's dark band of big product banners: well-known services, each with its own colours and one line.
// Made on the server from the live catalogue, so a service out of stock drops out. Chosen by demand, not by sales.
import { brandOf, type Product, type Selection } from "./catalog";
import { nameOf } from "./cards";
import { productHref } from "./content";
import { shelfOf, type Shelf } from "./shelves";
import { cardPrice, cheapest, entryVariant } from "./versions";

export type Spot = Selection & { name: string; kind: string; line: string; bg: string; ink: string; price: number; from: boolean; href: string };

const KIND: Partial<Record<Shelf, string>> = { ai: "هوش مصنوعی", design: "طراحی", music: "سرگرمی", learn: "آموزش", soft: "نرم‌افزار", social: "شبکه اجتماعی" };

/** In the order they are shown. `bg` is any CSS background; `ink` the text on it. */
const SPOTS: { brand: string; line: string; bg: string; ink: string }[] = [
  { brand: "chatgpt", line: "هر سؤال، هر متن، چند ثانیه", bg: "linear-gradient(135deg,#0FA47F,#0B6E57)", ink: "#fff" },
  { brand: "spotify", line: "بی‌تبلیغ، آفلاین، هر آهنگی", bg: "#1ED760", ink: "#0B0C0E" },
  { brand: "gemini", line: "هوش مصنوعی گوگل، داخل جیمیل و داکس", bg: "linear-gradient(120deg,#3B6CF6,#8D5CF6 55%,#E0637A)", ink: "#fff" },
  { brand: "tgpremium", line: "استیکر ویژه، آپلود ۴ گیگ، بی‌تبلیغ", bg: "linear-gradient(135deg,#2AABEE,#6C5CE7)", ink: "#fff" },
  { brand: "claude-pro-renew", line: "برای نوشتن و کدنویسی جدی", bg: "#D97757", ink: "#0B0C0E" },
  { brand: "canva-pro", line: "هزاران قالب، حذف پس‌زمینه با یک کلیک", bg: "linear-gradient(135deg,#00C4CC,#7D2AE8)", ink: "#fff" },
  { brand: "youtube-premium", line: "بی‌تبلیغ، پخش در پس‌زمینه", bg: "#FF0033", ink: "#fff" },
  { brand: "capcut", line: "زیرنویس خودکار و افکت‌های پرو", bg: "#F4F4F2", ink: "#0B0C0E" },
  { brand: "perplexity", line: "جواب با منبع، به‌جای ده‌ها تب", bg: "#1F3A3D", ink: "#E8FBF8" },
  { brand: "netflix", line: "فیلم و سریال، بدون کارت ارزی", bg: "#B20710", ink: "#fff" },
];

/** `open` is what the home page may show: listed, not sold out. */
export function spotlight(open: Product[]): Spot[] {
  return SPOTS.flatMap(({ brand, ...look }) => {
    const p = open.find((x) => brandOf(x) === brand);
    if (!p) return [];
    const v = entryVariant(p), s = cheapest(v), { price, from } = cardPrice(p);
    return [{ ...s, ...look, name: nameOf(p), kind: KIND[shelfOf(p)] ?? "", price, from, href: productHref(v) }];
  });
}
