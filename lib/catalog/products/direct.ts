// Telegram Premium, delivered by the admin (gifted from Fragment) to the customer's @username. KP AI sells it too
// (order it in KP's panel with the username; cost 12.8 / 17 / 29.7 USD).
import type { Product } from "../types";

export const DIRECT: Product[] = [
  { id: "tgpremium", name: "Telegram Premium", maker: "Telegram", category: "telegram", monogram: "TG", badge: "پرطرفدار", etaMinutes: 30, warranty: "گارانتی تا پایان اشتراک",
    description: "تلگرام پرمیوم روی آیدی خودت؛ بدون ورود به اکانت و بدون رمز", use: "تلگرام بدون محدودیت",
    plans: { "3": { username: 0 }, "6": { username: 0 }, "12": { username: 0 } }, usdt: { "3": 15.9, "6": 21.9, "12": 38.9 },
    deliver: "پرمیوم به‌صورت هدیه روی آیدی تلگرامت فعال می‌شود؛ معمولاً کمتر از ۳۰ دقیقه در ساعت کاری. پیام فعال‌سازی را خود تلگرام می‌فرستد.",
    howTo: "بعد از فعال‌سازی، پیام هدیه Premium در تلگرامت می‌آید و نشان ستاره کنار اسمت ظاهر می‌شود.",
    includes: ["آپلود فایل تا ۴ گیگابایت و دانلود سریع‌تر", "تبدیل ویس به متن و بدون تبلیغ", "استیکر، ری‌اکشن و نشان ویژه"] },
];
