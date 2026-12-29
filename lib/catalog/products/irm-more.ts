// irMarket products sold today (lib/server/irmarket.ts; the older ./irmarket.ts stays unlisted). `irm` options are bought
// and delivered automatically; `links` options (Telegram Stars, Perplexity on the customer's account) are delivered by hand
// and only follow irMarket's stock. Prices: gift cards ~cost + 12%, everything else ~cost + 40%.
import type { Product } from "../types";

const WAIT = "بعد از پرداخت، معمولاً ظرف چند دقیقه (گاهی تا چند ساعت) در حساب کاربری شما نمایش داده می‌شود.";
const HAND = "معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.";
const irm = (id: number, cost: number) => ({ id, cost });
type Opt = [key: string, label: string, irmId: number, cost: number, price: number];
/** plans, labels, usdt and irm of a product whose options are all delivered automatically as a code. */
const opts = (list: Opt[]) => ({
  plans: Object.fromEntries(list.map(([k]) => [k, { code: 0 }])),
  labels: Object.fromEntries(list.map(([k, l]) => [k, l])),
  usdt: Object.fromEntries(list.map(([k, , , , p]) => [k, p])),
  irm: Object.fromEntries(list.map(([k, , id, c]) => [k, irm(id, c)])),
});
const API_SOURCE = "سرویس واسطه، غیررسمی";
const API_NOTE = "کلید رسمی Anthropic یا OpenAI نیست؛ از سرور یک سرویس واسطه کار می‌کند و ممکن است قبل از پایان مدت قطع شود.";

export const IRM_MORE: Product[] = [
  // ----- Gift cards -----
  { id: "google-play-us", name: "Google Play آمریکا", maker: "Google", category: "work", kind: "gift", monogram: "GP", etaMinutes: 30, warranty: "کد سالم یا بازگشت وجه",
    description: "کارت هدیه Google Play آمریکا برای خرید از گوگل‌پلی", use: "خرید اپ، اشتراک و پرداخت درون‌برنامه‌ای در اندروید", axis: "مبلغ کارت",
    ...opts([["5", "$5", 2250, 5.57, 6.25], ["10", "$10", 2251, 11.13, 12.5], ["15", "$15", 2252, 16.7, 18.7], ["25", "$25", 2253, 27.84, 31.2], ["50", "$50", 2254, 55.67, 62.35]]),
    types: { code: { title: "کد کارت هدیه", detail: "کد را در گوگل‌پلی وارد می‌کنید" } },
    deliver: "کد کارت هدیه " + WAIT, howTo: "گوگل‌پلی را باز کنید، روی عکس پروفایل بزنید، Payments & subscriptions و بعد Redeem gift code را بزنید و کد را وارد کنید. حساب گوگل باید روی کشور آمریکا باشد.",
    includes: ["کد رسمی گوگل", "حساب گوگل باید روی آمریکا باشد", "تحویل پس از پرداخت"] },
  { id: "itunes-ca", name: "iTunes کانادا", maker: "Apple", category: "work", kind: "gift", monogram: "IT", etaMinutes: 30, warranty: "کد سالم یا بازگشت وجه",
    description: "کارت هدیه iTunes کانادا برای اپ‌استور کانادا", use: "خرید اپ، بازی و اشتراک از اپ‌استور", axis: "مبلغ کارت",
    ...opts([["5", "5 دلار کانادا", 7280, 4.46, 5.0], ["10", "10 دلار کانادا", 7281, 8.9, 10.0], ["15", "15 دلار کانادا", 7282, 13.37, 15.0], ["25", "25 دلار کانادا", 7283, 22.27, 24.95], ["50", "50 دلار کانادا", 7284, 44.52, 49.9]]),
    types: { code: { title: "کد کارت هدیه", detail: "کد را در اپ‌استور وارد می‌کنید" } },
    deliver: "کد کارت هدیه " + WAIT, howTo: "اپ‌استور را باز کنید، روی عکس پروفایل بزنید و Redeem Gift Card or Code را انتخاب کنید و کد را وارد کنید. اپل‌آیدی باید هم‌کشور کارت (کانادا) باشد.",
    includes: ["کد رسمی اپل", "اپل‌آیدی باید روی کانادا باشد", "تحویل پس از پرداخت"] },

  // ----- Telegram Stars: gifted by hand to the customer's @username; stock follows irMarket -----
  { id: "tgstars", name: "Telegram Stars", maker: "Telegram", category: "work", kind: "qty", monogram: "ST", etaMinutes: 30, warranty: "تحویل کامل یا بازگشت وجه",
    description: "استارز تلگرام روی آیدی شما؛ بدون ورود به اکانت و بدون رمز", use: "خرید در ربات‌ها و مینی‌اپ‌ها، باز کردن پست‌های پولی و هدیه دادن", axis: "تعداد استارز",
    plans: { "50": { username: 0 }, "100": { username: 0 }, "250": { username: 0 }, "500": { username: 0 }, "1000": { username: 0 } },
    labels: { "50": "۵۰ استارز", "100": "۱۰۰ استارز", "250": "۲۵۰ استارز", "500": "۵۰۰ استارز", "1000": "۱۰۰۰ استارز" },
    usdt: { "50": 0.98, "100": 1.99, "250": 5.04, "500": 9.78, "1000": 18.59 },
    links: { "50|username": { src: "irm", id: "708" }, "100|username": { src: "irm", id: "709" }, "250|username": { src: "irm", id: "710" }, "500|username": { src: "irm", id: "711" }, "1000|username": { src: "irm", id: "712" } },
    deliver: "استارز به آیدی تلگرام شما فرستاده می‌شود؛ " + HAND, howTo: "بعد از تحویل، استارز در تنظیمات تلگرام، بخش My Stars، دیده می‌شود.",
    includes: ["فقط نام کاربری لازم است", "بدون ورود و بدون رمز", "از ۵۰ تا ۱۰۰۰ استارز"] },

  // ----- AI -----
  { id: "kling", name: "Kling AI", maker: "Kuaishou", category: "ai", monogram: "KL", etaMinutes: 30, warranty: "گارانتی تعویض تا ۲۵ روز",
    description: "اکانت آماده Kling برای ساخت ویدیو با هوش مصنوعی، یک‌ماهه", use: "ساخت ویدیو از متن و عکس", axis: "پلن",
    ...opts([["standard", "Standard، ۷۰۰ تا ۱۰۰۰ کردیت", 8423, 7.54, 10.5], ["standard-plus", "Standard، ۱۰۰۰ تا ۱۳۰۰ کردیت", 8461, 12.75, 17.9], ["pro", "Pro، ۳۰۰۰ کردیت", 10404, 39.94, 55.9]]),
    types: { code: { title: "اکانت آماده", detail: "اطلاعات ورود در صفحه سفارش" } },
    deliver: "اطلاعات ورود اکانت Kling " + WAIT, howTo: "با اطلاعات تحویلی وارد klingai.com شوید. رمز و ایمیل را عوض نکنید تا گارانتی بماند.",
    includes: ["یک ماه", "کردیت ساخت ویدیو", "اکانت آماده"] },
  { id: "perplexity-year", family: "perplexity", tier: "Pro یک‌ساله", name: "Perplexity Pro یک‌ساله", maker: "Perplexity", category: "ai", monogram: "PX", etaMinutes: 120, warranty: "گارانتی فعال‌سازی",
    description: "Perplexity Pro یک‌ساله روی حساب خود شما", use: "تحقیق سریع با منبع",
    plans: { "12": { own: 0 } }, usdt: { "12": 69.9 },
    links: { "12|own": { src: "irm", id: "5158" } },
    ask: { label: "ایمیل و رمز اکانت Perplexity", placeholder: "you@gmail.com:رمز", hint: "ایمیل و رمز را با فاصله یا دونقطه بنویسید. بعد از فعال‌سازی رمز را تغییر دهید.",
      pattern: "^[^\\s:|]+@[^\\s:|]+\\.[^\\s:|]+\\s*[\\s:|]\\s*\\S+.*$", short: "ایمیل و رمز", password: true },
    types: { own: { title: "یک‌ساله روی حساب شما", detail: "کد یک‌ساله روی حساب Perplexity شما فعال می‌شود" } },
    deliver: "Perplexity Pro یک‌ساله روی حساب شما فعال می‌شود؛ " + HAND, howTo: "بعد از فعال‌سازی وارد perplexity.ai شوید و رمز را عوض کنید.",
    includes: ["۱۲ ماه Perplexity Pro", "روی حساب خود شما", "ارزان‌تر از ماهانه"] },

  // ----- API relay keys (not official keys; said plainly on the page) -----
  { id: "claude-api", tier: "Bedrock Cloud", name: "Claude API واسطه (Bedrock Cloud)", maker: "سرویس واسطه", category: "ai", monogram: "API", etaMinutes: 30, warranty: "۳۰ روز",
    source: API_SOURCE, description: "توکن API برای مدل‌های Claude از سرویس واسطه Bedrock Cloud، ۳۰ روزه. " + API_NOTE, use: "برنامه‌نویسی با Claude در Cursor، VS Code و ابزارهای دیگر", axis: "حجم توکن",
    ...opts([["2m", "۲ میلیون توکن", 11772, 0.27, 0.5], ["10m", "۱۰ میلیون توکن", 11914, 1.22, 1.7], ["50m", "۵۰ میلیون توکن", 12215, 4.07, 5.7], ["100m", "۱۰۰ میلیون توکن", 12216, 7.6, 10.6]]),
    types: { code: { title: "کد فعال‌سازی API", detail: "کد را در سایت سرویس فعال می‌کنید" } },
    deliver: "کد فعال‌سازی API " + WAIT, howTo: "کد را طبق راهنمای تحویل فعال کنید و آدرس api.bedrock.com.de را به‌عنوان Base URL در ابزار خود بگذارید. این سرویس ربطی به AWS Bedrock آمازون ندارد.",
    includes: ["سرویس واسطه، غیررسمی", "۳۰ روز اعتبار", "سازگار با Cursor و VS Code"] },
  { id: "claude-api-teamsoclo", family: "claude-api", tier: "TeamSoclo", name: "Claude API واسطه (TeamSoclo)", maker: "سرویس واسطه", category: "ai", monogram: "API", etaMinutes: 30, warranty: "بازگشت پول توکن‌های مصرف‌نشده",
    source: API_SOURCE, description: "حجم بالای توکن Claude از سرویس واسطه TeamSoclo. " + API_NOTE, use: "کار سنگین برنامه‌نویسی با Claude", axis: "حجم و مدت",
    ...opts([["100m-3d", "۱۰۰ میلیون توکن، ۳ روز", 8694, 9.6, 13.4], ["200m-7d", "۲۰۰ میلیون توکن، ۷ روز", 8696, 15.47, 21.7], ["200m-30d", "۲۰۰ میلیون توکن، ۳۰ روز", 8697, 13.34, 18.7],
      ["1b-7d", "۱ میلیارد توکن، ۷ روز", 8695, 37.32, 52.2], ["1b-14d", "۱ میلیارد توکن، ۱۴ روز", 9604, 45.32, 63.4], ["1b-30d", "۱ میلیارد توکن، ۳۰ روز", 9605, 53.27, 74.6]]),
    types: { code: { title: "کد فعال‌سازی API", detail: "کد را در سایت سرویس فعال می‌کنید" } },
    deliver: "کد فعال‌سازی API " + WAIT, howTo: "کد را در redeem.teamsoclo.site فعال کنید، کلید را در gpt.teamsoclo.site/check بررسی کنید و gpt.teamsoclo.site را به‌عنوان Base URL بگذارید.",
    includes: ["سرویس واسطه، غیررسمی", "اگر کلید قطع شود، پول توکن‌های مصرف‌نشده برمی‌گردد"] },
  { id: "claude-api-gateway", family: "claude-api", tier: "API Gateway", name: "Claude API واسطه (API Gateway)", maker: "سرویس واسطه", category: "ai", monogram: "API", etaMinutes: 30, warranty: "۳۰ روز",
    source: API_SOURCE, description: "اعتبار Claude از سرویس واسطه API Gateway، ۳۰ روزه. " + API_NOTE, use: "برنامه‌نویسی با Claude", axis: "اعتبار",
    ...opts([["100", "اعتبار ۱۰۰ دلاری سرویس", 8890, 1.69, 2.4], ["500", "اعتبار ۵۰۰ دلاری سرویس", 8891, 6.24, 8.7]]),
    types: { code: { title: "کد فعال‌سازی API", detail: "کد را باید ظرف ۱ ساعت فعال کنید" } },
    deliver: "کد فعال‌سازی API " + WAIT + " کد را ظرف ۱ ساعت بعد از تحویل فعال کنید، وگرنه باطل می‌شود.", howTo: "کد را ظرف ۱ ساعت در fableaiapi.com فعال کنید و Base URL همان سایت را در ابزار خود بگذارید.",
    includes: ["سرویس واسطه، غیررسمی", "باید ظرف ۱ ساعت فعال شود", "۳۰ روز اعتبار"] },
  { id: "codex-api", name: "Codex و GPT API واسطه", maker: "سرویس واسطه", category: "ai", monogram: "API", etaMinutes: 30, warranty: "بازگشت پول توکن‌های مصرف‌نشده",
    source: API_SOURCE, description: "توکن API برای مدل‌های GPT و Codex از سرویس واسطه TeamSoclo. " + API_NOTE, use: "برنامه‌نویسی با Codex و GPT", axis: "حجم و مدت",
    ...opts([["astra-100m-5d", "Astra، ۱۰۰ میلیون توکن، ۵ روز", 8686, 18.66, 26.1], ["500m-3d", "۵۰۰ میلیون توکن، ۳ روز", 8685, 21.34, 29.9], ["500m-30d", "۵۰۰ میلیون توکن، ۱ ماه", 8687, 24.0, 33.6]]),
    types: { code: { title: "کد فعال‌سازی API", detail: "کد را در سایت سرویس فعال می‌کنید" } },
    deliver: "کد فعال‌سازی API " + WAIT, howTo: "کد را در redeem.teamsoclo.site فعال کنید و gpt.teamsoclo.site را به‌عنوان Base URL بگذارید.",
    includes: ["سرویس واسطه، غیررسمی", "اگر کلید قطع شود، پول توکن‌های مصرف‌نشده برمی‌گردد"] },
  { id: "cursor-api", name: "Cursor کردیت API", maker: "سرویس واسطه", category: "ai", monogram: "CU", etaMinutes: 30, warranty: "۳۰ روز",
    source: API_SOURCE, description: "کلید ۶۵۰۰ کردیت Cursor Pro برای یک ماه؛ اکانت نیست و از یک سرویس واسطه می‌آید.", use: "کدنویسی با Cursor",
    ...opts([["1", "۶۵۰۰ کردیت، یک ماه", 3024, 19.15, 26.8]]),
    types: { code: { title: "کلید کردیت", detail: "کلید را طبق راهنمای تحویل در Cursor وارد می‌کنید" } },
    deliver: "کلید کردیت Cursor " + WAIT, howTo: "کلید را طبق راهنمای تحویل در Cursor وارد کنید. خرید اشتباه بازگشت ندارد.",
    includes: ["۶۵۰۰ کردیت", "یک ماه", "اکانت نیست، کلید است"] },
];
