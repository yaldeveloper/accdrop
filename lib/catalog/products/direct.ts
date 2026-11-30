// Delivered by the admin from their own sources: ChatGPT Go / Pro / Business, Apple ID, Telegram Premium and music
// subscriptions (Spotify, Apple Music, SoundCloud), activated on the customer's own account.
import type { Product } from "../types";

export const DIRECT: Product[] = [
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
  // Telegram Premium: gifted by the admin to the customer's @username (Fragment, paid in TON). Prices follow Fragment's
  // gift prices (about 12 / 16 / 29 USD) plus our margin.
  { id: "tgpremium", name: "Telegram Premium", maker: "Telegram", category: "telegram", monogram: "TG", badge: "پرطرفدار", etaMinutes: 30, warranty: "گارانتی تا پایان اشتراک",
    description: "تلگرام پرمیوم روی آیدی خودت؛ بدون ورود به اکانت و بدون رمز", use: "تلگرام بدون محدودیت",
    plans: { "3": { username: 0 }, "6": { username: 0 }, "12": { username: 0 } }, usdt: { "3": 15.9, "6": 21.9, "12": 38.9 },
    deliver: "پرمیوم به‌صورت هدیه روی آیدی تلگرامت فعال می‌شود؛ معمولاً کمتر از ۳۰ دقیقه در ساعت کاری. پیام فعال‌سازی را خود تلگرام می‌فرستد.",
    howTo: "بعد از فعال‌سازی، پیام هدیه Premium در تلگرامت می‌آید و نشان ستاره کنار اسمت ظاهر می‌شود.",
    includes: ["آپلود فایل تا ۴ گیگابایت و دانلود سریع‌تر", "تبدیل ویس به متن و بدون تبلیغ", "استیکر، ری‌اکشن و نشان ویژه"] },
  // Music: activated by the admin on the customer's own account (email). Prices in USDT follow the live rate.
  { id: "spotify", tier: "Premium", name: "Spotify Premium", maker: "Spotify", category: "music", monogram: "SP", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "اسپاتیفای پرمیوم روی اکانت خودت؛ پلی‌لیست‌ها و سلیقه‌ات می‌ماند", use: "موزیک بدون تبلیغ و آفلاین",
    plans: { "1": { own: 0 }, "3": { own: 0 }, "6": { own: 0 }, "12": { own: 0 } }, usdt: { "1": 4.9, "3": 13.9, "6": 26.9, "12": 49.9 },
    types: { own: { title: "روی اکانت Spotify خودت", detail: "ایمیل اکانتت را می‌دهی؛ پلی‌لیست‌ها و لایک‌ها می‌ماند" } },
    deliver: "پرمیوم روی اکانت Spotify خودت فعال می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "بعد از فعال‌سازی، اپ Spotify را یک بار ببند و باز کن تا Premium نمایش داده شود.",
    includes: ["بدون تبلیغ و پخش با هر ترتیبی", "دانلود آفلاین آهنگ و پادکست", "کیفیت صدای بالاتر"] },
  { id: "apple-music", name: "Apple Music", maker: "Apple", category: "music", monogram: "AM", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "اپل موزیک روی اپل آیدی خودت", use: "موزیک با کیفیت Lossless",
    plans: { "1": { own: 0 }, "3": { own: 0 }, "6": { own: 0 } }, usdt: { "1": 7.9, "3": 22.9, "6": 44.9 },
    types: { own: { title: "روی اپل آیدی خودت", detail: "ایمیل اپل آیدی‌ات را می‌دهی؛ کتابخانه‌ات می‌ماند" } },
    deliver: "اشتراک Apple Music روی اپل آیدی خودت فعال می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "با همان اپل آیدی وارد اپ Music شو؛ اشتراک در Settings › Apple ID › Subscriptions دیده می‌شود.",
    includes: ["بیش از ۱۰۰ میلیون آهنگ بدون تبلیغ", "کیفیت Lossless و Dolby Atmos", "دانلود آفلاین و متن آهنگ"] },
  { id: "soundcloud", tier: "Go+", name: "SoundCloud Go+", maker: "SoundCloud", category: "music", monogram: "SC", etaMinutes: 120, warranty: "گارانتی تا پایان اشتراک",
    description: "ساندکلاد Go+ روی اکانت خودت", use: "ریمیکس و موزیک مستقل، آفلاین",
    plans: { "1": { own: 0 }, "3": { own: 0 } }, usdt: { "1": 6.9, "3": 19.9 },
    types: { own: { title: "روی اکانت SoundCloud خودت", detail: "ایمیل اکانتت را می‌دهی؛ لایک‌ها و فالوها می‌ماند" } },
    deliver: "Go+ روی اکانت SoundCloud خودت فعال می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.",
    howTo: "از اپ SoundCloud خارج و دوباره وارد شو تا Go+ نمایش داده شود.",
    includes: ["کل کاتالوگ بدون تبلیغ", "دانلود آفلاین", "کیفیت صدای بالاتر"] },
  // ----- Variants (one page each, grouped on the product page by `family`) -----
  // ChatGPT Go, Business and Pro come from QuickDigi. Go is bought automatically. Options at or above 15 USDT can't be
  // bought through the API, so the admin buys them in the QuickDigi Telegram bot (same Wallet) and enters the delivery:
  // ChatGPT Pro P_11164, ChatGPT Business P_10216 (customer email), Cursor Ultra P_11143,
  // Google AI Ultra P_11105/6/7/8 (1/3/6/12M, customer email), ChatGPT Plus on own account: CDK P_11142.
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
];
