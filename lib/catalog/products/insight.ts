// Insight Store (lib/server/supplier.ts): official codes and ready accounts, bought and delivered automatically after payment.
// `ix` maps each option to the Insight product id; `usdt` is our selling price (supplier cost + roughly 25–35%).
import type { Product } from "../types";

export const INSIGHT: Product[] = [
  { id: "chatgpt", tier: "Plus", name: "ChatGPT Plus", maker: "OpenAI", category: "ai", monogram: "GPT", badge: "پرفروش", etaMinutes: 0, warranty: "۲۵ روز گارانتی",
    description: "ChatGPT Plus یک‌ماهه: اکانت آماده اختصاصی، اکانت اشتراکی یا روی حساب شما", use: "برای نوشتن، فکر کردن و ساختن",
    plans: { "1": { code: 0, shared: 0, own: 0 } }, usdt: { "1": { code: 9.9, shared: 4.9, own: 22.9 } }, ix: { "1": 117 },
    types: {
      code: { title: "آماده اختصاصی", detail: "اکانت Plus فقط برای شما؛ تحویل فوری و خودکار" },
      shared: { title: "آماده اشتراکی", detail: "اکانت Plus مشترک با چند نفر؛ ارزان‌ترین", explain: "اطلاعات ورود یک اکانت Plus مشترک (با چند نفر دیگر) معمولاً ظرف چند ساعت در حساب کاربری شما نمایش داده می‌شود. رمز را تغییر ندهید؛ گفتگوهای شما برای بقیه هم دیده می‌شود." },
      own: { title: "روی حساب شما", detail: "Plus روی حساب ChatGPT شما؛ تاریخچه حفظ می‌شود", explain: "بعد از پرداخت، کد فعال‌سازی Plus (CDK) معمولاً ظرف چند ساعت در حساب کاربری شما نمایش داده می‌شود. با آن روی حساب ChatGPT شما در cdk.gpt2fa.com در چند ثانیه Plus می‌گیرید؛ نه رمز می‌خواهیم، نه ورود به حساب شما. ۳۰ روز گارانتی پلن." },
    },
    deliver: "بلافاصله بعد از پرداخت، ایمیل، رمز و کلید ورود دومرحله‌ای (2FA) یک اکانت Plus در حساب کاربری شما نمایش داده می‌شود. کلید 2FA را تغییر ندهید و فقط روی یک دستگاه وارد شوید.",
    howTo: "با ایمیل و رمز وارد شوید و کد تأیید را با کلید 2FA در یک اپ Authenticator بسازید.",
    includes: ["اکانت Plus با ایمیل و رمز", "تحویل خودکار و فوری", "۲۵ روز گارانتی"] },
  { id: "capcut", name: "CapCut Pro", maker: "ByteDance", category: "work", monogram: "CC", etaMinutes: 0, warranty: "گارانتی تا پایان اشتراک",
    description: "تدوین ویدئو برای تولیدکننده محتوا", use: "تدوین ویدئو، حرفه‌ای",
    plans: { "1": { code: 0 }, "3": { code: 0 }, "6": { code: 0 }, "12": { code: 0 } }, usdt: { "1": 2.9, "3": 11.5, "6": 14.5, "12": 28 }, ix: { "6": 68, "12": 113 }, qd: { "1": { id: "P_10017", cost: 1.89 } },
    cb: { "3": { id: "6ae8b1e95edeecad99de7819", cost: 7.72 } },
    deliver: "بلافاصله بعد از پرداخت، ایمیل و رمز یک اکانت CapCut Pro در حساب کاربری شما نمایش داده می‌شود. تا ۲ روز ایمیل اکانت را به ایمیل خود تغییر دهید.",
    howTo: "وارد اکانت شوید و تا ۲ روز ایمیل آن را تغییر دهید؛ حداکثر روی ۲ دستگاه.",
    includes: ["افکت‌ها، قالب‌ها و ابزارهای هوش مصنوعی", "خروجی 4K بدون واترمارک", "گارانتی تا پایان اشتراک"] },
  { id: "linkedin", tier: "Career", name: "LinkedIn Premium", maker: "LinkedIn", category: "work", monogram: "IN", etaMinutes: 0, warranty: "کد سالم یا بازگشت وجه",
    description: "دیده‌شدن بیشتر و پیام به استخدام‌کننده‌ها", use: "برای پیدا کردن کار بهتر",
    plans: { "3": { code: 0 } }, usdt: { "3": 3.5 }, ix: { "3": 17 },
    howTo: "کد را روی اکانتی فعال کنید که قبلاً هیچ‌وقت Premium نداشته است.",
    includes: ["InMail به استخدام‌کننده‌ها", "دیدن بازدیدکننده‌های پروفایل", "فقط برای اکانت‌هایی که Premium نداشته‌اند"] },
  { id: "duolingo", name: "Super Duolingo", maker: "Duolingo", category: "work", monogram: "DU", etaMinutes: 0, warranty: "کد سالم یا بازگشت وجه",
    description: "یادگیری زبان بدون تبلیغ و محدودیت", use: "یادگیری زبان بدون وقفه",
    plans: { "12": { code: 0 } }, usdt: { "12": 2.2 }, ix: { "12": 75 },
    deliver: "بلافاصله بعد از پرداخت، لینک فعال‌سازی یک‌ساله در حساب کاربری شما نمایش داده می‌شود. بدون کارت بانکی، با یک کلیک روی حساب شما.",
    howTo: "در مرورگر وارد اکانت Duolingo شوید، لینک را باز کنید و Claim Offer را بزنید. اگر خطای منطقه دیدید، به پشتیبانی پیام دهید.",
    includes: ["بدون تبلیغ", "قلب نامحدود", "روی حساب شما، بدون کارت بانکی"] },
];
