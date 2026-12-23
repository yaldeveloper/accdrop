// Canboso (lib/server/canboso.ts): ready accounts and activation links paid from the Canboso wallet.
import type { Product } from "../types";

/** Products bought from Canboso (lib/server/canboso.ts): cheaper ready accounts and links the other suppliers don't have.
 *  `cb` maps each option to the Canboso product id and its USD cost; `usdt` is our selling price (roughly +50–60% on
 *  these small amounts). Canboso keeps only a few of each item, so checkout refuses a line when its stock is gone. */
const CB_INSTANT = "بلافاصله بعد از پرداخت به‌صورت خودکار در حساب کاربری شما نمایش داده می‌شود.";
export const CANBOSO: Product[] = [
  { id: "figma-pro", family: "figma", tier: "Pro", name: "Figma Pro", maker: "Figma", category: "work", monogram: "FG", etaMinutes: 0, warranty: "۱ ماه گارانتی",
    description: "اکانت آماده Figma Professional دو ساله با ۳۰۰۰ اعتبار هوش مصنوعی در ماه", use: "طراحی UI با Figma Make",
    plans: { "24": { code: 0 } }, labels: { "24": "دو ساله" }, usdt: { "24": 9.9 }, cb: { "24": { id: "6a9316190c2e5f78d64ab516", cost: 6 } },
    deliver: "ایمیل و رمز اکانت Figma (رمز Hotmail همان رمز Figma است) " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد figma.com شوید. ایمیل اکانت را هرگز تغییر ندهید.",
    includes: ["پلن Professional دو ساله", "۳۰۰۰ اعتبار هوش مصنوعی در ماه و Figma Make", "۱ ماه گارانتی"] },
  { id: "grammarly-pro", family: "grammarly", tier: "Pro", name: "Grammarly Pro", maker: "Grammarly", category: "work", monogram: "GR", etaMinutes: 0, warranty: "گارانتی کامل یک ماه",
    description: "Grammarly Pro با هوش مصنوعی، یک ماه", use: "انگلیسی بی‌غلط و روان",
    plans: { "1": { code: 0 } }, usdt: { "1": 6.5 }, cb: { "1": { id: "6aaedda986b4242014998124", cost: 3.96 } },
    deliver: "ایمیل و رمز اکانت Grammarly Pro " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد grammarly.com شوید و افزونه مرورگر یا اپ را نصب کنید. چیزی در تنظیمات اکانت (رمز، ایمیل، پرداخت) را تغییر ندهید تا گارانتی برقرار بماند.",
    includes: ["بازنویسی جمله با یک کلیک و تنظیم لحن", "تشخیص سرقت ادبی و متن تولیدشده با هوش مصنوعی", "گارانتی کامل یک ماه"] },
  { id: "microsoft-365-personal", family: "microsoft-365", tier: "Personal", name: "Microsoft 365 Personal", maker: "Microsoft", category: "work", monogram: "MS", etaMinutes: 0, warranty: "۱ ماه گارانتی",
    description: "Word، Excel و PowerPoint با ۱۰۰ گیگ OneDrive؛ یک ماه تضمینی و تا ۱۱ ماه هدیه", use: "آفیس کامل، خیلی ارزان",
    plans: { "1": { code: 0 } }, usdt: { "1": 2.9 }, cb: { "1": { id: "6a91ab5002c1f79827573653", cost: 1 } },
    deliver: "ایمیل و رمز اکانت Microsoft 365 " + CB_INSTANT,
    howTo: "با ایمیل و رمز وارد اپ‌های آفیس شوید (تا ۵ کامپیوتر). ماه اول گارانتی دارد؛ ۱۱ ماه بعد هدیه است و تضمینی نیست.",
    includes: ["Word، Excel، PowerPoint و OneNote", "۱۰۰ گیگ OneDrive", "۱ ماه گارانتی + ۱۱ ماه هدیه"] },
];
