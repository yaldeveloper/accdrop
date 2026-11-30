// KP AI (lib/server/kp.ts): accounts, codes and keys bought from the KP AI balance and delivered automatically after payment.
// `kp` maps each option to the KP product id and its USD cost; `usdt` is our selling price (cost + roughly 30–40%).
// Items KP only hands out against the customer's own details (Canva, Microsoft 365 family seat) are sold as «روی ایمیل خودم»
// and activated by hand: the admin orders them in KP's panel with the email shown on the order.
import type { Category, Product } from "../types";

const WAIT = "بعد از پرداخت، معمولاً ظرف چند دقیقه (گاهی تا چند ساعت) در حساب کاربری‌ات نمایش داده می‌شود.";
type Row = { id: string; kp: number; cost: number; price: number; name: string; maker: string; category: Category; mono: string;
  desc: string; use: string; what: string; howTo: string; includes: string[]; key?: string; label?: string; axis?: string; family?: string; tier?: string };
const rows: Row[] = [
  { id: "chatgpt-plus-lite", family: "chatgpt", tier: "Plus اقتصادی", kp: 678, cost: 7.8, price: 10.9, name: "ChatGPT Plus اقتصادی", maker: "OpenAI", category: "ai", mono: "GPT",
    desc: "ChatGPT Plus یک‌ماهه با قیمت کمتر، اکانت آماده", use: "Plus ارزان برای استفاده روزمره", what: "اطلاعات ورود یک اکانت Plus",
    howTo: "با اطلاعات تحویلی وارد شو، رمز را عوض کن و 2FA بگذار.", includes: ["مدل‌های Plus با سقف بالاتر", "اکانت آماده، تحویل خودکار", "ارزان‌تر از Plus تضمینی"] },
  { id: "chatgpt-plus-full", family: "chatgpt", tier: "Plus تضمینی", kp: 679, cost: 13.23, price: 17.9, name: "ChatGPT Plus گارانتی کامل", maker: "OpenAI", category: "ai", mono: "GPT",
    desc: "ChatGPT Plus یک‌ماهه با گارانتی کامل", use: "Plus با اطمینان بیشتر", what: "اطلاعات ورود یک اکانت Plus با گارانتی کامل",
    howTo: "با اطلاعات تحویلی وارد شو، رمز را عوض کن و 2FA بگذار.", includes: ["Plus با گارانتی کامل یک ماه", "اکانت آماده، تحویل خودکار", "مناسب کار جدی"] },
  { id: "perplexity", kp: 16, cost: 9.1, price: 12.9, name: "Perplexity Pro", maker: "Perplexity", category: "ai", mono: "PX",
    desc: "جست‌وجوی هوش مصنوعی با منبع، یک ماه", use: "تحقیق سریع با منبع", what: "کد فعال‌سازی Perplexity Pro",
    howTo: "کد را در perplexity.ai روی اکانت خودت وارد کن.", includes: ["جست‌وجو و پاسخ با منبع", "مدل‌های پیشرفته", "روی اکانت خودت"] },
  { id: "gemini-pro-18m", kp: 42, cost: 6, price: 8.9, name: "Gemini Pro هجده‌ماهه", maker: "Google", category: "ai", mono: "GE", key: "18",
    desc: "اکانت آماده Gemini Pro هجده‌ماهه همراه Antigravity", use: "Gemini Pro بلندمدت", what: "اطلاعات ورود اکانت Gemini Pro",
    howTo: "با اطلاعات تحویلی وارد شو و رمز را عوض کن.", includes: ["Gemini Pro هجده ماه", "همراه Antigravity", "تحویل خودکار"] },
  { id: "gemini-plus", kp: 687, cost: 0.89, price: 2.9, name: "Gemini Plus", maker: "Google", category: "ai", mono: "GE", key: "6",
    desc: "Google AI Plus شش‌ماهه، ارزان‌ترین راه برای Gemini", use: "Gemini سبک و ارزان", what: "کد یا لینک فعال‌سازی Gemini Plus",
    howTo: "طبق راهنمای تحویل، کد را روی اکانت گوگل خودت فعال کن.", includes: ["Google AI Plus شش ماه", "روی اکانت خودت", "خیلی ارزان"] },
  { id: "notion-ai", kp: 672, cost: 0.89, price: 2.9, name: "Notion Business", maker: "Notion", category: "work", mono: "NO", key: "3",
    desc: "Notion با هوش مصنوعی، سه‌ماهه", use: "یادداشت و پروژه با AI", what: "لینک فعال‌سازی Notion Business",
    howTo: "لینک را با اکانت Notion خودت باز کن.", includes: ["Notion Business سه ماه", "Notion AI", "روی اکانت خودت"] },
  { id: "capcut-7d", kp: 674, cost: 0.14, price: 0.9, name: "CapCut Pro هفت‌روزه", maker: "ByteDance", category: "work", mono: "CC", label: "هفت‌روزه",
    desc: "CapCut Pro یک هفته‌ای با ۵۰۰ اعتبار", use: "تست یا پروژه کوتاه", what: "اطلاعات ورود CapCut Pro",
    howTo: "وارد اکانت شو و تا ۲ روز ایمیلش را عوض کن.", includes: ["CapCut Pro هفت روز", "۵۰۰ اعتبار", "ارزان‌ترین راه تست"] },
  { id: "zoom-pro", kp: 59, cost: 2.53, price: 4.9, name: "Zoom Pro", maker: "Zoom", category: "work", mono: "ZM",
    desc: "Zoom Pro یک‌ماهه، جلسه‌های طولانی", use: "جلسه و کلاس آنلاین", what: "اطلاعات ورود اکانت Zoom Pro",
    howTo: "با اطلاعات تحویلی وارد شو و رمز را عوض کن.", includes: ["جلسه بدون محدودیت ۴۰ دقیقه", "اکانت آماده", "تحویل خودکار"] },
  { id: "gamma-pro", family: "gamma", tier: "Pro", kp: 66, cost: 13.46, price: 17.9, name: "Gamma Pro", maker: "Gamma", category: "work", mono: "GA",
    desc: "ساخت ارائه و سایت با هوش مصنوعی، پلن Pro یک‌ماهه", use: "اسلاید حرفه‌ای با سقف بالاتر", what: "اطلاعات ورود Gamma Pro",
    howTo: "با اطلاعات تحویلی وارد gamma.app شو و رمز را عوض کن.", includes: ["پلن Pro با سقف بالاتر از Plus", "حذف واترمارک", "تحویل خودکار"] },
  { id: "coursera", kp: 79, cost: 3.1, price: 5.9, name: "Coursera Plus", maker: "Coursera", category: "work", mono: "CO", key: "12",
    desc: "دسترسی یک‌ساله به دوره‌های Coursera", use: "یادگیری و مدرک", what: "راهنما و اطلاعات فعال‌سازی Coursera",
    howTo: "طبق راهنمای تحویل فعال کن.", includes: ["هزاران دوره", "یک سال", "ارزان نسبت به قیمت رسمی"] },
  { id: "windows-pro", kp: 76, cost: 3.64, price: 5.9, name: "Windows 10/11 Pro", maker: "Microsoft", category: "work", mono: "WIN", label: "دائمی", axis: "نوع لایسنس",
    desc: "کلید فعال‌سازی Windows 10 و 11 Pro", use: "ویندوز اصل و فعال", what: "کلید فعال‌سازی ویندوز",
    howTo: "در Settings › Activation کلید را وارد کن.", includes: ["Windows 10 و 11 Pro", "کلید فعال‌سازی", "تحویل خودکار"] },
];

/** Activation that needs the customer's email and password; the admin orders it in KP's panel with these details. */
const askPassword = (maker: string): NonNullable<Product["ask"]> => ({
  label: `ایمیل و رمز اکانت ${maker}`, placeholder: "you@gmail.com:رمز", hint: "ایمیل و رمز را با فاصله یا دونقطه بنویس. بعد از فعال‌سازی رمز را عوض کن.",
  pattern: "^[^\\s:|]+@[^\\s:|]+\\.[^\\s:|]+\\s*[\\s:|]\\s*\\S+.*$", short: "ایمیل و رمز", password: true });

const built: Product[] = [
  ...rows.map((r): Product => {
    const k = r.key ?? "1";
    return { id: r.id, family: r.family, tier: r.tier, name: r.name, maker: r.maker, category: r.category, monogram: r.mono, etaMinutes: 30, warranty: "گارانتی فعال‌سازی",
      description: r.desc, use: r.use, plans: { [k]: { code: 0 } }, usdt: { [k]: r.price }, kp: { [k]: { id: r.kp, cost: r.cost } },
      ...(r.label ? { labels: { [k]: r.label } } : {}), ...(r.axis ? { axis: r.axis } : {}),
      deliver: `${r.what} ${WAIT}`, howTo: r.howTo, includes: r.includes };
  }),
  // Activated by hand on the customer's own email.
  { id: "canva-pro", name: "Canva Pro", maker: "Canva", category: "work", monogram: "CA", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "Canva Pro روی ایمیل خودت، یک ماه", use: "طراحی پست و پوستر",
    plans: { "1": { own: 0 } }, usdt: { "1": 1.9 }, types: { own: { title: "روی ایمیل خودم", detail: "به تیم Canva Pro دعوت می‌شوی" } },
    deliver: "دعوت‌نامه تیم Canva Pro به ایمیل خودت فرستاده می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "دعوت‌نامه را از ایمیلت قبول کن.", includes: ["قالب‌ها و ابزارهای Pro", "حذف پس‌زمینه و Magic Studio", "روی ایمیل خودت"] },
  { id: "microsoft-365-seat", family: "microsoft-365", tier: "عضو Family", name: "Microsoft 365 عضو Family", maker: "Microsoft", category: "work", monogram: "MS", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "عضویت یک‌ساله در Microsoft 365 Family روی ایمیل خودت", use: "آفیس کامل، ارزان",
    plans: { "12": { own: 0 } }, usdt: { "12": 6.9 }, types: { own: { title: "روی ایمیل خودم", detail: "به Family اضافه می‌شوی" } },
    deliver: "ایمیل Microsoft خودت به یک Family اضافه می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "دعوت‌نامه را قبول کن و با همان ایمیل وارد اپ‌های آفیس شو.", includes: ["Word، Excel و PowerPoint", "OneDrive", "روی ایمیل خودت"] },
  { id: "gemini-family", family: "gemini-pro", name: "Gemini Pro فمیلی", maker: "Google", category: "ai", monogram: "GE", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "Gemini Pro یک‌ماهه از طریق Family روی اکانت گوگل خودت", use: "Gemini Pro ارزان روی اکانت خودت",
    plans: { "1": { own: 0 } }, usdt: { "1": 2.9 }, ask: askPassword("گوگل"),
    types: { own: { title: "روی اکانت گوگل خودم", detail: "ایمیل و رمز اکانتت را می‌دهی" } },
    deliver: "Gemini Pro روی اکانت گوگل خودت فعال می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "بعد از فعال‌سازی رمز اکانت را عوض کن و از Gemini استفاده کن.", includes: ["Gemini Pro یک ماه", "روی اکانت خودت", "خیلی ارزان"] },
];

// Zoom Pro can also be renewed on the customer's own account (needs email and password).
const zoom = built.find((p) => p.id === "zoom-pro")!;
zoom.plans = { "1": { code: 0, own: 0 } };
zoom.usdt = { "1": { code: 4.9, own: 6.9 } };
zoom.ask = askPassword("Zoom");
zoom.types = { own: { title: "تمدید روی اکانت خودم", detail: "ایمیل و رمز اکانت Zoom ات را می‌دهی" } };

export const KP: Product[] = built;
