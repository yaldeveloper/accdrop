// Delivered by the admin from their own sources (or, for virtual numbers, bought live from 5sim): Claude, ChatGPT Go / Pro /
// Business, Apple ID and the virtual number entry.
import type { Product } from "../types";

export const DIRECT: Product[] = [
  // Claude Pro and Max: activated by the admin on the customer's own account, from its Organization ID.
  { id: "claude", tier: "Pro", name: "Claude Pro", maker: "Anthropic", category: "ai", monogram: "CL", ip: true, etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "Claude Pro روی اکانت خودت، با Organization ID", use: "برای متن دقیق و کد تمیز",
    plans: { "1": { own: 0 }, "3": { own: 0 } }, usdt: { "1": 24.9, "3": 72.9 }, ask: { label: "Organization ID اکانت Claude تو", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", hint: "در claude.ai از Settings › Account، مقدار Organization ID را کپی کن. رمز و ورود نمی‌خواهیم.", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", short: "Organization ID" }, types: { own: { title: "روی اکانت Claude خودت", detail: "فقط با Organization ID؛ رمز و ورود نمی‌خواهیم" } },
    howTo: "در claude.ai وارد اکانتت شو؛ بعد از فعال‌سازی، پلن Pro را در Settings › Billing می‌بینی.",
    includes: ["مدل‌های Claude با سقف استفاده بالاتر", "Projects و Claude Code", "پردازش فایل‌های حجیم"] },
  // Sold the way Iranian shops offer it: what it is for and how long the warranty lasts, ready (made in 2018, instant
  // from our stock, single or wholesale) or made to order with a new personal email. Priced just under competitors
  // (Nov 2026: ready 380–440k, made to order 420–480k).
  { id: "appleid", name: "Apple ID", maker: "Apple", category: "apple", kind: "account", monogram: "AP", etaMinutes: 0, badge: "عمده",
    axis: "نوع و گارانتی", labels: { life: "iCloud مادام‌العمر", icloud: "iCloud ۳۰ روزه", store: "App Store ۳۰ روزه" },
    description: "اپل آیدی آماده یا سفارشی با گارانتی، تکی یا عمده برای موبایل‌فروشی‌ها", use: "App Store و iCloud",
    plans: {
      life: { code: 429000, ready: 469000 },
      icloud: { code: 409000, ready: 429000 },
      store: { code: 369000, ready: 409000 },
    },
    types: {
      code: { title: "آماده (ساخت ۲۰۱۸)", detail: "تحویل فوری و خودکار؛ تکی یا عمده" },
      ready: { title: "سفارشی", detail: "با ایمیل شخصی تازه، معمولاً تا چند ساعت",
        explain: "یک اپل آیدی تازه با ایمیل شخصی جدید فقط برای تو می‌سازیم. ایمیل، رمزها، سؤال‌های امنیتی و تاریخ تولد را در حساب کاربری‌ات تحویل می‌گیری و اکانت کاملاً مال خودت است." },
    },
    bulk: [[5, 8], [10, 12], [25, 18], [50, 25]],
    deliver: "بلافاصله بعد از پرداخت، ایمیل و رمز اپل آیدی، رمز ایمیل، سؤال‌های امنیتی و تاریخ تولد در حساب کاربری‌ات نمایش داده می‌شود. در خرید عمده هر اکانت در یک خط جداست.",
    howTo: "اکانت‌های App Store را فقط در Settings › Media & Purchases وارد کن، نه در iCloud بالای تنظیمات. اکانت‌های iCloud را می‌توانی در iCloud هم وارد کنی. بعد از ورود، رمز را عوض کن.",
    warranty: "گارانتی ۳۰ روزه یا مادام‌العمر",
    includes: ["آماده ۲۰۱۸ یا سفارشی با ایمیل شخصی", "سؤال‌های امنیتی و تاریخ تولد", "اکانت آماده: تکی یا عمده تا ۱۰۰ عدد"] },
  // Live 5sim numbers (lib/server/fivesim.ts): countries and prices come from 5sim; the plan below is only the
  // «از …» price shown in listings and is never sold (see priceLines).
  { id: "vnumber", name: "Virtual Number", maker: "AccDrop", category: "number", kind: "number", monogram: "VN", etaMinutes: 0,
    axis: "کشور شماره", labels: { from: "بیش از ۱۰۰ کشور" },
    description: "شماره مجازی برای تلگرام، واتس‌اپ و بیش از ۱۰ سرویس دیگر", use: "ثبت‌نام بدون سیم‌کارت",
    plans: { from: { number: 40000 } },
    includes: ["شماره اختصاصی از بیش از ۱۰۰ کشور", "کد تأیید در همان صفحه سفارش", "کد نیامد؟ شماره جدید یا بازگشت وجه"] },
  // ----- Variants (one page each, grouped on the product page by `family`) -----
  // ChatGPT Go, Business and Pro come from QuickDigi. Go is bought automatically. Options at or above 15 USDT can't be
  // bought through the API, so the admin buys them in the QuickDigi Telegram bot (same Wallet) and enters the delivery:
  // ChatGPT Pro P_11164, ChatGPT Business P_10216 (customer email), Cursor Ultra P_11143,
  // Google AI Ultra P_11105/6/7/8 (1/3/6/12M), Ultra Basic P_11103/4 (3/12M), Ultra Private P_11119 (all customer email),
  // Notion Business P_10209 (customer email), ChatGPT Plus on own account: CDK P_11142, ElevenLabs 3M/7M P_10322/P_10321.
  { id: "chatgpt-go", family: "chatgpt", tier: "Go", name: "ChatGPT Go", maker: "OpenAI", category: "ai", monogram: "GO", etaMinutes: 5, warranty: "۳ روز گارانتی",
    description: "نسخه اقتصادی ChatGPT، سه ماه، اکانت آماده", use: "برای استفاده روزمره، ارزان",
    plans: { "3": { code: 0 } }, usdt: { "3": 5.9 }, qd: { "3": { id: "P_11190", cost: 3.97 } },
    deliver: "ایمیل، رمز و کلید 2FA یک اکانت آماده بعد از پرداخت، معمولاً ظرف چند دقیقه خودکار در حساب کاربری‌ات نمایش داده می‌شود.",
    howTo: "وارد شو، یک Passkey اضافه کن و بعد رمز و 2FA را عوض کن.",
    includes: ["سقف پیام و تصویر بالاتر از نسخه رایگان", "حافظه طولانی‌تر و آپلود فایل بیشتر", "سه ماه، با قیمت کمتر از Plus"] },
  { id: "chatgpt-pro", family: "chatgpt", tier: "Pro", name: "ChatGPT Pro", maker: "OpenAI", category: "ai", monogram: "PRO", etaMinutes: 720, warranty: "۷ روز گارانتی پلن",
    description: "قوی‌ترین نسخه ChatGPT برای کار سنگین، اکانت آماده یک‌ماهه", use: "برای کار حرفه‌ای بدون سقف",
    plans: { "1": { ready: 0 } }, usdt: { "1": 79 },
    deliver: "اکانت Pro مخصوص تو ساخته و فعال می‌شود؛ بین ۱ تا ۲۴ ساعت. اطلاعات ورود در حساب کاربری‌ات نمایش داده می‌شود.",
    includes: ["استفاده تقریباً نامحدود از مدل‌ها", "حالت Pro برای سخت‌ترین سؤال‌ها", "Deep Research، Codex و Agent با سقف بالا"] },
  { id: "chatgpt-business", family: "chatgpt", tier: "Business", name: "ChatGPT Business", maker: "OpenAI", category: "ai", monogram: "BIZ", etaMinutes: 720, warranty: "گارانتی تا پایان اشتراک",
    description: "ChatGPT Business (Team) روی ایمیل خودت، یک ماه", use: "برای کار تیمی و داده‌های امن",
    plans: { "1": { own: 0 } }, usdt: { "1": 23.9 },
    deliver: "ایمیل ChatGPT تو به یک فضای کاری Business اضافه می‌شود؛ معمولاً ظرف چند ساعت. دعوت‌نامه به همان ایمیل می‌آید.",
    howTo: "دعوت‌نامه را از ایمیلت قبول کن و در ChatGPT فضای کاری Business را انتخاب کن. برای تمدید، ۳ تا ۵ روز قبل از پایان خبر بده.",
    includes: ["سقف بالاتر از Plus", "داده‌هایت برای آموزش مدل استفاده نمی‌شود", "روی اکانت و ایمیل خودت"] },
  { id: "claude-max", family: "claude", tier: "Max 5x", name: "Claude Max 5x", maker: "Anthropic", category: "ai", monogram: "MAX", etaMinutes: 120, ip: true, warranty: "گارانتی تا پایان اشتراک",
    description: "Claude با ۵ برابر سقف Pro، روی اکانت خودت", use: "برای کدنویسی و کار سنگین",
    plans: { "1": { own: 0 } }, usdt: { "1": 119 }, ask: { label: "Organization ID اکانت Claude تو", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", hint: "در claude.ai از Settings › Account، مقدار Organization ID را کپی کن. رمز و ورود نمی‌خواهیم.", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", short: "Organization ID" }, types: { own: { title: "روی اکانت Claude خودت", detail: "فقط با Organization ID؛ رمز و ورود نمی‌خواهیم" } },
    includes: ["۵ برابر سقف استفاده Pro", "Claude Code با سقف بالا", "دسترسی زودتر به امکانات تازه"] },
  { id: "claude-max-20", family: "claude", tier: "Max 20x", name: "Claude Max 20x", maker: "Anthropic", category: "ai", monogram: "MAX", etaMinutes: 120, ip: true, warranty: "گارانتی تا پایان اشتراک",
    description: "Claude با ۲۰ برابر سقف Pro، روی اکانت خودت", use: "برای استفاده تمام‌وقت از Claude Code",
    plans: { "1": { own: 0 } }, usdt: { "1": 229 }, ask: { label: "Organization ID اکانت Claude تو", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", hint: "در claude.ai از Settings › Account، مقدار Organization ID را کپی کن. رمز و ورود نمی‌خواهیم.", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", short: "Organization ID" }, types: { own: { title: "روی اکانت Claude خودت", detail: "فقط با Organization ID؛ رمز و ورود نمی‌خواهیم" } },
    includes: ["۲۰ برابر سقف استفاده Pro", "Claude Code تمام‌روز", "اولویت در ساعت‌های شلوغ"] },
];
