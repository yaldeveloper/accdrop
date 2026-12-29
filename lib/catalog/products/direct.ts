// What the admin sources and delivers by hand: no supplier fills these, so a paid order waits for the admin (who is alerted
// on Telegram with the order). Prices are fixed in Toman in `plans` (no `usdt`), so they don't follow the Tether rate.
import type { Product } from "../types";

export const DIRECT: Product[] = [
  { id: "gemini-family-invite", family: "gemini", tier: "Family", name: "Gemini Pro فمیلی", maker: "Google", category: "ai", monogram: "GE", etaMinutes: 120, warranty: "گارانتی کامل یک ماه",
    description: "Gemini Pro یک‌ماهه با دعوت Family روی ایمیل گوگل شما، با گارانتی کامل", use: "Gemini Pro روی حساب خودتان، گارانتی کامل",
    plans: { "1": { own: 500_000 } }, types: { own: { title: "دعوت Family روی ایمیل شخصی", detail: "فقط ایمیل حساب گوگل خود را می‌دهید؛ رمز نمی‌خواهیم" } },
    deliver: "دعوت‌نامه Gemini Pro Family به ایمیل گوگل شما فرستاده می‌شود؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری.", howTo: "دعوت‌نامه را از Gmail خود قبول کنید و با همان حساب وارد gemini.google.com شوید.",
    includes: ["Gemini Pro یک ماه", "دعوت روی ایمیل خودتان، بدون رمز", "گارانتی کامل یک ماه"] },
];
