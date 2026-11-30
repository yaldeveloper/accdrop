// Insight Store (lib/server/supplier.ts): official codes and ready accounts, bought and delivered automatically after payment.
// `ix` maps each option to the Insight product id; `usdt` is our selling price (supplier cost + roughly 25–35%).
import type { Product } from "../types";

export const INSIGHT: Product[] = [
  { id: "chatgpt", tier: "Plus", name: "ChatGPT Plus", maker: "OpenAI", category: "ai", monogram: "GPT", badge: "پرفروش", etaMinutes: 0, warranty: "۲۵ روز گارانتی",
    description: "ChatGPT Plus یک‌ماهه: اکانت آماده اختصاصی، اکانت اشتراکی یا روی اکانت خودت", use: "برای نوشتن، فکر کردن و ساختن",
    plans: { "1": { code: 0, shared: 0, own: 0 } }, usdt: { "1": { code: 9.9, shared: 4.9, own: 22.9 } }, ix: { "1": 117 },
    types: {
      code: { title: "آماده اختصاصی", detail: "اکانت Plus فقط برای تو؛ تحویل فوری و خودکار" },
      shared: { title: "آماده اشتراکی", detail: "اکانت Plus مشترک با چند نفر؛ ارزان‌ترین", explain: "اطلاعات ورود یک اکانت Plus مشترک (با چند نفر دیگر) معمولاً ظرف چند ساعت در حساب کاربری‌ات نمایش داده می‌شود. رمز را عوض نکن؛ گفتگوهایت برای بقیه هم دیده می‌شود." },
      own: { title: "روی اکانت خودت", detail: "Plus روی اکانت ChatGPT خودت؛ تاریخچه‌ات می‌ماند", explain: "بعد از پرداخت، کد فعال‌سازی Plus (CDK) معمولاً ظرف چند ساعت در حساب کاربری‌ات نمایش داده می‌شود. با آن روی اکانت ChatGPT خودت در cdk.gpt2fa.com در چند ثانیه Plus می‌گیری؛ نه رمز می‌خواهیم، نه ورود به اکانتت. ۳۰ روز گارانتی پلن." },
    },
    deliver: "بلافاصله بعد از پرداخت، ایمیل، رمز و کلید ورود دومرحله‌ای (2FA) یک اکانت Plus در حساب کاربری‌ات نمایش داده می‌شود. کلید 2FA را تغییر نده و فقط روی یک دستگاه وارد شو.",
    howTo: "با ایمیل و رمز وارد شو و کد تأیید را با کلید 2FA در یک اپ Authenticator بساز.",
    includes: ["اکانت Plus با ایمیل و رمز", "تحویل خودکار و فوری", "۲۵ روز گارانتی"] },
  { id: "capcut", name: "CapCut Pro", maker: "ByteDance", category: "create", monogram: "CC", etaMinutes: 0, warranty: "گارانتی تا پایان اشتراک",
    description: "تدوین ویدئو برای تولیدکننده محتوا", use: "تدوین ویدئو، حرفه‌ای",
    plans: { "1": { code: 0 }, "3": { code: 0 }, "6": { code: 0 }, "12": { code: 0 } }, usdt: { "1": 2.9, "3": 11.5, "6": 14.5, "12": 28 }, ix: { "6": 68, "12": 113 }, qd: { "1": { id: "P_10017", cost: 1.89 } },
    cb: { "3": { id: "6ae8b1e95edeecad99de7819", cost: 7.72 } },
    deliver: "بلافاصله بعد از پرداخت، ایمیل و رمز یک اکانت CapCut Pro در حساب کاربری‌ات نمایش داده می‌شود. تا ۲ روز ایمیل اکانت را به ایمیل خودت تغییر بده.",
    howTo: "وارد اکانت شو و تا ۲ روز ایمیلش را عوض کن؛ حداکثر روی ۲ دستگاه.",
    includes: ["افکت‌ها، قالب‌ها و ابزارهای هوش مصنوعی", "خروجی 4K بدون واترمارک", "گارانتی تا پایان اشتراک"] },
  { id: "linkedin", tier: "Career", name: "LinkedIn Premium", maker: "LinkedIn", category: "work", monogram: "IN", etaMinutes: 0, warranty: "کد سالم یا بازگشت وجه",
    description: "دیده‌شدن بیشتر و پیام به استخدام‌کننده‌ها", use: "برای پیدا کردن کار بهتر",
    plans: { "3": { code: 0 } }, usdt: { "3": 3.5 }, ix: { "3": 17 },
    howTo: "کد را روی اکانتی فعال کن که قبلاً هیچ‌وقت Premium نداشته است.",
    includes: ["InMail به استخدام‌کننده‌ها", "دیدن بازدیدکننده‌های پروفایل", "فقط برای اکانت‌هایی که Premium نداشته‌اند"] },
  { id: "duolingo", name: "Super Duolingo", maker: "Duolingo", category: "work", monogram: "DU", etaMinutes: 0, warranty: "کد سالم یا بازگشت وجه",
    description: "یادگیری زبان بدون تبلیغ و محدودیت", use: "زبان یاد بگیر، بی‌وقفه",
    plans: { "12": { code: 0 } }, usdt: { "12": 2.2 }, ix: { "12": 75 },
    deliver: "بلافاصله بعد از پرداخت، لینک فعال‌سازی یک‌ساله در حساب کاربری‌ات نمایش داده می‌شود. بدون کارت بانکی، با یک کلیک روی اکانت خودت.",
    howTo: "در مرورگر وارد اکانت Duolingo شو، لینک را باز کن و Claim Offer را بزن. اگر خطای منطقه دیدی، به پشتیبانی پیام بده.",
    includes: ["بدون تبلیغ", "قلب نامحدود", "روی اکانت خودت، بدون کارت بانکی"] },
];
