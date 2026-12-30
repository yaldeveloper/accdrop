// Finding a service: Persian and English names, common misspellings and what people need it for.
import { CATEGORIES, PRODUCTS, brandOf, listed, familySoldOut, variantsOf, isOut, planKeys, soldOut, type Product } from "./catalog";
import { SHELVES, shelfOf, type Shelf } from "./shelves";
import { cardPrice } from "./versions";
import { wayOf, type Way } from "./terms";

/** Lower-case, unify Arabic/Persian letters and digits, drop spaces, ZWNJ and punctuation. */
export function norm(s: string) {
  return s.toLowerCase()
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[‌‏‎\s\-_.،,()+]/g, "");
}

/** Other names people type. The product name, maker and category are always searched too. */
const ALIASES: Record<string, string[]> = {
  chatgpt: ["چت جی پی تی", "چت‌جی‌پی‌تی", "جی پی تی", "gpt", "openai", "اپن ای آی", "chat gpt", "پلاس"],
  gemini: ["جمینای", "جمنای", "جیمنای", "جیمینای", "gemini", "گوگل وان", "google one", "بارد", "gemini advanced", "جمینای ادونس", "nano banana", "نانو بنانا", "veo", "ویو ۳"],
  perplexity: ["پرپلکسیتی", "پرپلکسی"],
  grok: ["گراک", "گروک", "ایکس", "x ai", "twitter", "supergrok", "سوپر گراک"],
  cursor: ["کرسر", "کِرسر", "ide"],
  "cursor-api": ["کرسر", "کِرسر", "cursor"],
  "grok-plus-cursor": ["گراک", "گروک", "کرسر", "کِرسر", "grok", "cursor", "x ai", "supergrok", "سوپر گراک"],
  kling: ["کلینگ", "کلینگ ای آی"],
  tgstars: ["استارز", "استار", "ستاره تلگرام"],
  copilot: ["کوپایلوت", "گیت هاب", "github"],
  adobe: ["ادوبی", "فتوشاپ", "photoshop", "ایلوستریتور", "illustrator", "پریمیر", "premiere", "افترافکت", "aftereffects", "لایت روم", "lightroom"],
  canva: ["کنوا", "کانوا"],
  capcut: ["کپ کات", "کپکات", "تدوین موبایل"],
  notion: ["نوشن", "ناشن"],
  spotify: ["اسپاتیفای", "اسپاتی فای", "spotify", "موزیک"],
  soundcloud: ["ساندکلاد", "ساند کلاد", "soundcloud"],
  "windows-pro": ["ویندوز", "windows", "کلید ویندوز"],
  "zoom-pro": ["زوم", "zoom"],
  coursera: ["کورسرا", "coursera"],
  "microsoft-365": ["مایکروسافت", "آفیس", "ورد", "اکسل", "office", "microsoft"],
  linkedin: ["لینکدین", "لینکداین", "کاریابی"],
  duolingo: ["دولینگو", "دوولینگو", "دولینگو سوپر", "زبان انگلیسی", "یادگیری زبان"],
  "claude-pro-renew": ["کلود", "کلاود", "کلاد", "claude", "انتروپیک"],
  "canva-pro": ["کانوا", "کنوا", "کانوا پرو", "طراحی پوستر"],
  "capcut-trial": ["کپ کات", "کپکات"],
  gamma: ["گاما", "اسلاید", "پاورپوینت", "ارائه"],
  tidal: ["تایدال", "تیدال"],
  tgpremium: ["تلگرام", "تلگرام پریمیوم", "پریمیوم تلگرام"],
  "itunes-us": ["آیتیونز", "آیتونز", "ایتونز", "گیفت کارت اپل", "اپل", "اپ استور"],
  "itunes-uk": ["آیتیونز", "آیتونز", "ایتونز", "گیفت کارت اپل", "اپل", "اپ استور"],
  "itunes-tr": ["آیتیونز", "آیتونز", "ایتونز", "گیفت کارت اپل", "اپل", "اپ استور"],
  "itunes-ca": ["آیتیونز", "آیتونز", "ایتونز", "گیفت کارت اپل", "اپل", "اپ استور"],
};

type Ix = { key: string; name: string; alias: string[]; text: string };
const cache = new Map<string, Ix>();
/** Search text of a product, cached (and rebuilt when the admin edits it). */
function ixOf(p: Product): Ix {
  const key = `${p.name}|${p.description}|${p.use}|${p.includes.length}`;
  const hit = cache.get(p.id);
  if (hit && hit.key === key) return hit;
  const ix = {
    key,
    name: norm(`${p.name} ${p.maker} ${p.id} ${p.tier ?? ""}`),
    alias: (ALIASES[p.id] ?? ALIASES[p.family ?? ""] ?? []).map(norm),
    text: norm(`${p.description} ${p.use} ${p.includes.join(" ")} ${CATEGORIES[p.category]} ${SHELVES[shelfOf(p)]}`),
  };
  cache.set(p.id, ix);
  return ix;
}

/** Words people mix in either script: «جمنای پرو», «apple gift card», «لایسنس ویندوز». Each finds the others. */
const SAME: string[][] = [
  ["plus", "پلاس"], ["pro", "پرو"], ["premium", "پرمیوم", "پریمیوم"], ["go", "گو"], ["business", "بیزینس", "بیزنس"],
  ["ultra", "اولترا"], ["family", "فمیلی", "فامیلی"], ["stars", "استارز", "استار"], ["telegram", "تلگرام"],
  ["claude", "کلاد", "کلود", "کلاود"], ["google", "گوگل"], ["play", "پلی"], ["apple", "اپل", "itunes", "آیتونز", "آیتیونز"],
  ["gift", "گیفت", "هدیه"], ["card", "کارت"], ["key", "کلید", "لایسنس", "license"], ["office", "آفیس"],
];
const SYN = new Map<string, string[]>();
for (const group of SAME) { const g = group.map(norm); for (const w of g) SYN.set(w, g); }
/** Words that say nothing about which service: «خرید اکانت جمنای» is a search for «جمنای», and «تلگرام پرمیوم ۳ ماهه» or
 *  «chatgpt plus 1 month» for the service (the product page then offers every duration). Bare numbers go too. */
const NOISE = new Set([
  "خرید", "buy", "اکانت", "account", "اشتراک", "قیمت", "ارزان", "cheap", "اصل", "اورجینال", "original",
  "ماه", "ماهه", "ماهانه", "month", "months", "monthly", "سال", "ساله", "سالانه", "year", "years", "yearly", "annual",
  "روز", "روزه", "day", "days", "یک", "دو", "سه", "شش", "دوازده", "یکماهه", "سهماهه", "ششماهه", "یکساله", "دلار", "dollar", "usd",
].map(norm));
const wordsOf = (query: string) => query.split(/[\s‌،,]+/).map(norm).filter((w) => w && !NOISE.has(w) && !/^\d+$/.test(w));
/** Words that only pick a version («پرو», «premium», «family»): naming one of these alone is not naming the service. */
const GENERIC = new Set(SAME.slice(0, 7).flat().concat(["gift", "گیفت", "هدیه", "card", "کارت", "super", "سوپر", "max", "مکس", "advanced", "team", "تیم", "play", "پلی", "google", "گوگل", "ایکس", "x", "apple", "اپل"]).map(norm));

/** Scores a product for a query: name or alias beats a word in its description. 0 = no match. */
export function score(p: Product, query: string) {
  const q = norm(query);
  if (!q) return 1;
  const ix = ixOf(p);
  if (ix.name.startsWith(q) || ix.alias.some((a) => a.startsWith(q))) return 100;
  if (ix.name.includes(q) || ix.alias.some((a) => a.includes(q))) return 60;
  if (ix.text.includes(q)) return 20;
  // Word by word, in any order and either script: «چت gpt», «آفیس ۳۶۵», «گیفت کارت گوگل پلی». A long query may miss one word.
  const words = wordsOf(query);
  if (!words.length) return 0;
  const named = (w: string) => (SYN.get(w) ?? [w]).some((v) => ix.name.includes(v) || ix.alias.some((a) => a.includes(v)));
  const said = (w: string) => named(w) || (SYN.get(w) ?? [w]).some((v) => ix.text.includes(v));
  const missed = words.filter((w) => !said(w)).length;
  // One unknown word is forgiven when another word names the service itself: «اسپاتیفای فمیلی», «دولینگو مکس», «سوپر گراک».
  const brand = words.some((w) => !GENERIC.has(w) && named(w));
  if (missed > 1 || (missed && !brand)) return 0;
  return words.every(named) ? 50 : missed ? 10 : 15;
}

/** True when the query names this version itself and not the whole family: «chatgpt plus» opens Plus, «chatgpt» the cheapest. */
export function namesVersion(p: Product, query: string) {
  const own = (v: Product, w: string) => (SYN.get(w) ?? [w]).some((x) => ixOf(v).name.includes(x));
  const all = variantsOf(p);
  return all.length > 1 && wordsOf(query).some((w) => own(p, w) && !all.every((v) => own(v, w)));
}

/** Edits between two short words, stopping early: enough to forgive one or two mistyped letters. */
function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
/** Used only when nothing matches exactly: «چت چی پی تی», «gemeni», «spotfy». */
function fuzzy(p: Product, q: string) {
  if (q.length < 4) return 0;
  const allow = q.length > 6 ? 2 : 1;
  const names = [...p.name.split(" "), p.name, p.maker].map(norm).concat(ixOf(p).alias);
  return names.some((n) => n.length > 3 && distance(q, n) <= allow) ? 10 : 0;
}

/** Best matches first, one result per family: the family's main product, unless the query names one of its versions. */
export function searchProducts(query: string): Product[] {
  const q = norm(query);
  const rank = (f: (p: Product) => number) => PRODUCTS.map((p, i) => ({ p, s: f(p), i })).filter((x) => x.s > 0);
  let hits = rank((p) => score(p, query));
  if (!hits.length && q) hits = rank((p) => fuzzy(p, q));
  const best = new Map<string, (typeof hits)[number]>();
  for (const h of hits) {
    const old = best.get(brandOf(h.p));
    if (!old || h.s > old.s || (h.s === old.s && !h.p.family && old.p.family)) best.set(brandOf(h.p), h);
  }
  return [...best.values()].sort((a, b) => Number(familySoldOut(a.p)) - Number(familySoldOut(b.p)) || b.s - a.s || a.i - b.i).map((x) => x.p);
}

export type SortKey = "featured" | "popular" | "cheap" | "dear";
export const SORTS: Record<SortKey, string> = { featured: "پیشنهاد اک‌دراپ", popular: "پرفروش‌ترین", cheap: "ارزان‌ترین", dear: "گران‌ترین" };

export type Filters = { q: string; shelf: Shelf | null; stock: boolean; min: number; max: number; way: Way | null; sort: SortKey };
export const NO_FILTERS: Filters = { q: "", shelf: null, stock: false, min: 0, max: 0, way: null, sort: "featured" };

/** Prices of a family's options, narrowed to one way of getting it and to what is in stock (all of them when nothing is). */
function pricesOf(p: Product, way: Way | null) {
  const all = variantsOf(p).flatMap((v) => planKeys(v).flatMap((m) => Object.entries(v.plans[m] ?? {})
    .filter(([t]) => !way || wayOf(v, t as never) === way).map(([t, x]) => ({ x: x as number, out: soldOut(v) || isOut(v, m, t) }))));
  const open = all.filter((a) => !a.out);
  return (open.length ? open : all).map((a) => a.x);
}

/** The catalog page's list. `popular` is the order of real sales, best first (empty when there are too few to rank). */
export function browse(f: Filters, popular: string[] = []): Product[] {
  let list = f.q.trim() ? searchProducts(f.q) : listed();
  if (f.shelf) list = list.filter((p) => shelfOf(p) === f.shelf);
  if (f.stock) list = list.filter((p) => !familySoldOut(p));
  if (f.way || f.min || f.max) list = list.filter((p) => pricesOf(p, f.way).some((x) => x >= f.min && (!f.max || x <= f.max)));
  const rank = (p: Product) => { const i = popular.indexOf(brandOf(p)); return i < 0 ? popular.length : i; };
  const by: Record<SortKey, ((a: Product, b: Product) => number) | null> = {
    featured: null, popular: (a, b) => rank(a) - rank(b), cheap: (a, b) => cardPrice(a).price - cardPrice(b).price, dear: (a, b) => cardPrice(b).price - cardPrice(a).price };
  const cmp = by[f.sort];
  list = cmp ? [...list].sort(cmp) : list;
  return [...list].sort((a, b) => Number(familySoldOut(a)) - Number(familySoldOut(b))); // what can't be bought goes last (stable)
}
