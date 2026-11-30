// QuickDigi (lib/server/quickdigi.ts): ready accounts and activation codes paid from the QuickDigi wallet.
import type { Product } from "../types";

/** Products bought from QuickDigi (lib/server/quickdigi.ts): ready accounts and activation codes the store did not have yet.
 *  `qd` maps each option to the QuickDigi product id and its USDT cost; `usdt` is our selling price (roughly +30%).
 *  QuickDigi only automates orders below 15 USDT, so options that cost more are left out. */
const QD_INSTANT = "بعد از پرداخت، معمولاً ظرف چند دقیقه به‌صورت خودکار در حساب کاربری‌ات نمایش داده می‌شود.";
export const QUICKDIGI: Product[] = [
  { id: "google-ai-pro", tier: "Pro", name: "Google AI Pro", maker: "Google", category: "ai", monogram: "GE", etaMinutes: 5, warranty: "گارانتی فعال‌سازی",
    description: "Gemini Pro و ۲ ترابایت فضای ابری، شش ماه روی اکانت گوگل خودت", use: "هوش گوگل، کنار Gmail و Docs",
    plans: { "6": { code: 0 } }, usdt: { "6": 4.9 }, qd: { "6": { id: "P_11185", cost: 2.77 } },
    deliver: "کد فعال‌سازی شش‌ماهه " + QD_INSTANT,
    howTo: "قبل از فعال‌سازی، همه کارت‌ها و پروفایل‌های پرداخت اکانت گوگل را حذف کن و اگر عضو Family هستی خارج شو. بعد در renewgpt.online با اکانت خودت وارد شو و کد را وارد کن (ویدئوی راهنما در همان سایت هست).",
    includes: ["Gemini Pro و Deep Research", "۲ ترابایت Google One", "روی اکانت گوگل خودت، بدون کارت بانکی"] },
  { id: "grok-cursor", tier: "Pro", name: "Cursor Pro + SuperGrok", maker: "Anysphere", category: "ai", monogram: "CU", badge: "پیشنهاد ویژه", etaMinutes: 5, warranty: "۲۸ روز گارانتی",
    description: "اکانت آماده Cursor پریمیوم به‌همراه Grok پریمیوم، یک ماه", use: "کدنویسی با هوش مصنوعی، به‌همراه Grok",
    plans: { "1": { code: 0 } }, usdt: { "1": 18.9 }, qd: { "1": { id: "P_11149", cost: 14.3 } },
    deliver: "ایمیل، رمز اکانت و رمز ایمیل " + QD_INSTANT,
    howTo: "با ایمیل و رمز وارد grok.com شو؛ Cursor هم با همین ایمیل فعال است. بعد از ورود، رمز را عوض کن و 2FA بگذار.",
    includes: ["Cursor پریمیوم: Agent و تکمیل کد", "مدل‌های پیشرفته Grok", "۲۸ روز گارانتی"] },
  { id: "gamma", tier: "Plus", name: "Gamma Plus", maker: "Gamma", category: "work", monogram: "GA", etaMinutes: 5, warranty: "۲۵ روز گارانتی",
    description: "ساخت ارائه، سند و سایت با هوش مصنوعی", use: "اسلاید حرفه‌ای در چند دقیقه",
    plans: { "1": { code: 0 } }, usdt: { "1": 8.9 }, qd: { "1": { id: "P_10156", cost: 6.47 } },
    deliver: "ایمیل و رمز یک اکانت آماده Plus " + QD_INSTANT,
    howTo: "وارد gamma.app شو، رمز را عوض کن و از همه دستگاه‌های دیگر خارج شو.",
    includes: ["ساخت ارائه نامحدود با هوش مصنوعی", "حذف واترمارک Gamma", "۲۵ روز گارانتی پلن"] },
  { id: "grammarly", name: "Grammarly Edu", maker: "Grammarly", category: "work", monogram: "GR", etaMinutes: 5, warranty: "گارانتی تا پایان اشتراک",
    description: "ویرایش و بازنویسی متن انگلیسی با هوش مصنوعی", use: "انگلیسی بی‌غلط و روان",
    plans: { "1": { code: 0 }, "3": { code: 0 } }, usdt: { "1": 9.9, "3": 15.9 },
    qd: { "1": { id: "P_10227", cost: 7.24 }, "3": { id: "P_10228", cost: 12.24 } },
    deliver: "اطلاعات ورود اکانت آماده (نسخه آموزشی با هوش مصنوعی) " + QD_INSTANT,
    howTo: "با اطلاعات تحویلی وارد grammarly.com شو و افزونه مرورگر یا اپ را نصب کن.",
    includes: ["اصلاح لحن، وضوح و گرامر", "بازنویسی و تولید متن با هوش مصنوعی", "گارانتی تا پایان اشتراک"] },
  { id: "microsoft-365", name: "Microsoft 365 Family", maker: "Microsoft", category: "work", monogram: "MS", etaMinutes: 5, warranty: "گارانتی تا پایان اشتراک",
    description: "Word، Excel، PowerPoint و یک ترابایت OneDrive، یک سال", use: "آفیس کامل، برای خودت و خانواده",
    plans: { "12": { code: 0 } }, usdt: { "12": 15.5 }, qd: { "12": { id: "P_10325", cost: 11.8 } },
    deliver: "ایمیل، رمز و ایمیل بازیابی اکانت مدیر Family " + QD_INSTANT,
    howTo: "با ایمیل و رمز وارد اپ‌های آفیس شو و تا ۵ نفر را به Family اضافه کن. رمز و ایمیل بازیابی را عوض نکن؛ تمدید ماهانه خودکار با همین اطلاعات انجام می‌شود.",
    includes: ["Word، Excel، PowerPoint و Outlook", "۱ ترابایت OneDrive", "تا ۵ عضو خانواده"] },
  { id: "figma", name: "Figma Education", maker: "Figma", category: "work", monogram: "FG", etaMinutes: 5, warranty: "گارانتی تا پایان اشتراک",
    description: "طراحی رابط کاربری و نمونه‌سازی تیمی، یک سال (نسخه آموزشی)", use: "طراحی UI، حرفه‌ای",
    plans: { "12": { code: 0 } }, usdt: { "12": 16.5 }, qd: { "12": { id: "P_10161", cost: 12.62 } },
    deliver: "اطلاعات اکانت Figma آموزشی یک‌ساله " + QD_INSTANT,
    howTo: "با اطلاعات تحویلی وارد figma.com شو.",
    includes: ["پروژه و فایل نامحدود", "Dev Mode و کتابخانه تیمی", "گارانتی تا پایان اشتراک"] },
];
