// LittleFox (lib/server/littlefox.ts): the products chosen to sell from it (for now Grok + Cursor). Orders are
// placed by hand in LittleFox's bot, so every option here is delivered by the admin; `links` only makes its stock follow
// LittleFox («ناموجود» when it runs out). Prices are fixed in USDT, at least ~1.5 USDT over LittleFox's cost (in the comments).
// LittleFox's own warranties are short (often an hour or a day): each product states its real one in `warranty`, never a longer one.
import type { Product } from "../types";

const HAND = "تیم اک‌دراپ سفارش را دستی انجام می‌دهد؛ معمولاً ظرف ۱ تا ۲ ساعت در ساعت کاری در صفحه سفارش نمایش داده می‌شود.";
const lf = (id: number) => ({ src: "lf" as const, id: String(id) });

export const LITTLEFOX: Product[] = [
  // ----- Grok + Cursor -----
  // LittleFox 137: $3.74
  { id: "grok-plus-cursor", name: "Grok Plus + Cursor یک‌ماهه", maker: "xAI / Cursor", category: "ai", monogram: "GK", etaMinutes: 120,
    warranty: "گارانتی ۱ روز بعد از تحویل",
    description: "اکانت آماده با یک اشتراک Plus مشترک برای Grok و Cursor، ۲۹ تا ۳۰ روز. گارانتی فقط ۱ روز است و دسترسی به Cursor تضمین نمی‌شود.", use: "چت با Grok و کدنویسی با Cursor",
    plans: { "1": { ready: 0 } }, usdt: { "1": 6.4 }, labels: { "1": "Plus، ۲۹ تا ۳۰ روز" }, axis: "پلن",
    links: { "1|ready": lf(137) },
    deliver: "ایمیل و رمز اکانت (گاهی همراه کد 2FA). " + HAND,
    howTo: "با اطلاعات تحویلی وارد grok.com شوید. رمز و ایمیل اکانت را عوض نکنید، چون ممکن است اشتراک قطع شود. Grok و Cursor یک سقف مصرف مشترک دارند که هر هفته تازه می‌شود؛ مدل‌های Claude و GPT در Cursor جدا حساب می‌شوند.",
    includes: ["Grok و Cursor با یک اشتراک", "۲۹ تا ۳۰ روز", "گارانتی فقط ۱ روز؛ Cursor تضمینی نیست"] },
];
