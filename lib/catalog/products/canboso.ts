// Canboso (lib/server/canboso.ts): ready accounts and activation links paid from the Canboso wallet.
import type { Product } from "../types";

/** Products bought from Canboso (lib/server/canboso.ts): cheaper ready accounts and links the other suppliers don't have.
 *  `cb` maps each option to the Canboso product id and its USD cost; `usdt` is our selling price (roughly +50–60% on
 *  these small amounts). Canboso keeps only a few of each item, so checkout refuses a line when its stock is gone. */
const CB_INSTANT = "بلافاصله بعد از پرداخت به‌صورت خودکار در حساب کاربری‌ات نمایش داده می‌شود.";
export const CANBOSO: Product[] = [
  { id: "figma-pro", family: "figma", tier: "Pro", name: "Figma Pro", maker: "Figma", category: "create", monogram: "FG", etaMinutes: 0, warranty: "۱ ماه گارانتی",
    description: "اکانت آماده Figma Professional دو ساله با ۳۰۰۰ اعتبار هوش مصنوعی در ماه", use: "طراحی UI با Figma Make",
    plans: { "24": { code: 0 } }, labels: { "24": "دو ساله" }, usdt: { "24": 9.9 }, cb: { "24": { id: "6a9316190c2e5f78d64ab516", cost: 6 } },
    deliver: "ایمیل و رمز اکانت Figma (رمز Hotmail همان رمز Figma است) " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد figma.com شو. ایمیل اکانت را هیچ‌وقت عوض نکن.",
    includes: ["پلن Professional دو ساله", "۳۰۰۰ اعتبار هوش مصنوعی در ماه و Figma Make", "۱ ماه گارانتی"] },
  { id: "grammarly-pro", family: "grammarly", tier: "Pro", name: "Grammarly Pro", maker: "Grammarly", category: "work", monogram: "GR", etaMinutes: 0, warranty: "گارانتی کامل یک ماه",
    description: "Grammarly Pro با هوش مصنوعی، یک ماه", use: "انگلیسی بی‌غلط و روان",
    plans: { "1": { code: 0 } }, usdt: { "1": 6.5 }, cb: { "1": { id: "6aaedda986b4242014998124", cost: 3.96 } },
    deliver: "ایمیل و رمز اکانت Grammarly Pro " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد grammarly.com شو و افزونه مرورگر یا اپ را نصب کن. چیزی در تنظیمات اکانت (رمز، ایمیل، پرداخت) را تغییر نده تا گارانتی برقرار بماند.",
    includes: ["بازنویسی جمله با یک کلیک و تنظیم لحن", "تشخیص سرقت ادبی و متن تولیدشده با هوش مصنوعی", "گارانتی کامل یک ماه"] },
  { id: "microsoft-365-personal", family: "microsoft-365", tier: "Personal", name: "Microsoft 365 Personal", maker: "Microsoft", category: "work", monogram: "MS", etaMinutes: 0, warranty: "۱ ماه گارانتی",
    description: "Word، Excel و PowerPoint با ۱۰۰ گیگ OneDrive؛ یک ماه تضمینی و تا ۱۱ ماه هدیه", use: "آفیس کامل، خیلی ارزان",
    plans: { "1": { code: 0 } }, usdt: { "1": 2.9 }, cb: { "1": { id: "6a91ab5002c1f79827573653", cost: 1 } },
    deliver: "ایمیل و رمز اکانت Microsoft 365 " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد اپ‌های آفیس شو (تا ۵ کامپیوتر). ماه اول گارانتی دارد؛ ۱۱ ماه بعد هدیه است و تضمینی نیست.",
    includes: ["Word، Excel، PowerPoint و OneNote", "۱۰۰ گیگ OneDrive", "۱ ماه گارانتی + ۱۱ ماه هدیه"] },
  // ----- API keys (relay gateways compatible with OpenAI / Anthropic clients) -----
  { id: "claude-api", source: "کلید API از درگاه واسط", tier: "Claude", name: "Claude API", maker: "Anthropic", category: "api", kind: "account", monogram: "AN", etaMinutes: 0, warranty: "گارانتی تا پایان اعتبار کلید",
    description: "کد اعتبار API برای مدل‌های Opus و Sonnet، برای Claude Code، Cursor و VS Code", use: "کدنویسی با Claude، بدون اکانت خارجی",
    axis: "حجم اعتبار", labels: { "10m": "۱۰ میلیون توکن، ۱ روز", "100m": "۱۰۰ میلیون توکن، ۳ روز", "100usd": "۱۰۰ دلار اعتبار، ۲۵ روز", "500usd": "۵۰۰ دلار اعتبار، ۳۰ روز" },
    plans: { "10m": { code: 0 }, "100m": { code: 0 }, "100usd": { code: 0 }, "500usd": { code: 0 } },
    usdt: { "10m": 3.5, "100m": 9.9, "100usd": 4.9, "500usd": 14.9 },
    cb: { "10m": { id: "6ac5c9447f2352139423ed04", cost: 1.75 }, "100m": { id: "6ae31d2de106df8ea6f0d691", cost: 6 }, "100usd": { id: "6a8e697c6d4b1ff2c2372aa2", cost: 2.56 }, "500usd": { id: "6a8d036f3d2e21a852d338cd", cost: 9.3 } },
    deliver: "کد فعال‌سازی اعتبار API " + CB_INSTANT,
    howTo: "بسته‌های توکنی: کد را در miraiapi.com/usage بخش Redeem وارد کن و از بخش Config کلید و آدرس API را برای Claude Code، Cursor یا VS Code بگیر. بسته‌های دلاری: در api.mwapi.dev ثبت‌نام کن و کد را آنجا فعال کن. اعتبار از لحظه فعال‌سازی شروع می‌شود.",
    includes: ["مدل‌های Claude Opus و Sonnet", "سازگار با Claude Code، Cursor و VS Code", "کلید از یک درگاه واسط (سازگار با OpenAI و Anthropic) است، نه از حساب رسمی سازنده"] },
  { id: "codex-api", source: "کلید API از درگاه واسط", family: "claude-api", tier: "Codex", name: "Codex API", maker: "OpenAI", category: "api", kind: "account", monogram: "CX", etaMinutes: 0, warranty: "گارانتی تا پایان اعتبار کلید",
    description: "اعتبار API مدل‌های GPT و Codex برای Codex CLI، Cursor و VS Code", use: "کدنویسی با Codex",
    axis: "حجم اعتبار", labels: { "10m": "۱۰ میلیون توکن، ۱ روز", "50m": "۵۰ میلیون توکن، ۲ روز", "100m": "۱۰۰ میلیون توکن، ۳ روز" },
    plans: { "10m": { code: 0 }, "50m": { code: 0 }, "100m": { code: 0 } }, usdt: { "10m": 3.9, "50m": 5.9, "100m": 9.9 },
    cb: { "10m": { id: "6ae9aca7ed6738dee16897f7", cost: 1.96 }, "50m": { id: "6ae8bbed5edeecad99e164a3", cost: 3.22 }, "100m": { id: "6ae8baed5edeecad99e11e5c", cost: 6.5 } },
    deliver: "کد یا کلید API به‌همراه لینک راهنمای نصب " + CB_INSTANT,
    howTo: "بسته‌های ۵۰ و ۱۰۰ میلیونی: کد را در miraiapi.com/usage بخش Redeem فعال کن و از Config کلید بگیر. بسته ۱۰ میلیونی: کد را در zendigikey.shop/check به کلید تبدیل کن و با ابزار نصب ZendiKeySetup تنظیمش کن.",
    includes: ["مدل‌های GPT و Codex", "سازگار با Codex CLI، Cursor و VS Code", "کلید از یک درگاه واسط (سازگار با OpenAI و Anthropic) است، نه از حساب رسمی سازنده"] },
];
