// How long a subscription runs, in words and in days. Option keys are usually months, but some name something else
// («۷ روزه», «دائمی», a gift-card amount), so nothing may assume that a key is a month count.
import { deliveryTypes, isOut, isSub, optionLabel, planKeys, variantsOf, type DeliveryType, type Product } from "./catalog";
import { duration, fa } from "./format";

const EN = (s: string) => s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

/** Days one option covers, or null when it has no end (a permanent licence) or no duration at all (a gift card). */
/** Products imported from a supplier carry their own name as the option's label: nobody has stated a duration, so none is shown. */
export const untimed = (p: Product, plan: string) => isSub(p) && !!p.labels?.[plan] && p.labels[plan].trim() === p.name.trim();

export function daysOf(p: Product, plan: string): number | null {
  if (untimed(p, plan)) return null;
  const label = p.labels?.[plan] ?? "";
  if (/دائمی|مادام/.test(label)) return null;
  const d = EN(label).match(/(\d+)\s*روز/);
  if (d) return Number(d[1]);
  const months = Number(plan);
  return isSub(p) && months > 0 && months <= 60 ? months * 30 : null;
}

/** «یک‌ماهه», «۷ روزه», «دائمی»; for anything without a duration, the option's own name («$25»). Empty when no duration was stated. */
export function termOf(p: Product, plan: string): string {
  if (untimed(p, plan)) return "";
  const label = p.labels?.[plan];
  // A label that names days, or an amount with no length («اعتبار ۱۰۰ دلاری سرویس»), is the option's own name: its key is not a month count.
  if (label && (/روز|دائمی|مادام/.test(label) || (/[0-9۰-۹]/.test(label) && !/ماه|سال/.test(label)))) return label;
  return isSub(p) && Number(plan) > 0 ? duration(plan) : optionLabel(p, plan);
}

const openPlans = (p: Product) => planKeys(p).filter((m) => Object.keys(p.plans[m] ?? {}).some((t) => !isOut(p, m, t)));

/** One line for a card that stands for a whole family: «یک‌ماهه», «۳ تا ۱۲ ماهه», «۴ مبلغ». Options in stock only, when there are any. */
export function termRange(p: Product): string {
  const all = variantsOf(p).flatMap((v) => (openPlans(v).length ? openPlans(v) : []).map((m) => ({ v, m })));
  const list = all.length ? all : variantsOf(p).flatMap((v) => planKeys(v).map((m) => ({ v, m })));
  if (!isSub(p)) return list.length > 1 ? `${fa(list.length)} مبلغ` : termOf(p, planKeys(p)[0]);
  const terms = [...new Map(list.map(({ v, m }) => [termOf(v, m), daysOf(v, m) ?? Infinity])).entries()].sort((a, b) => a[1] - b[1]).map(([t]) => t);
  return terms.length > 1 ? `${terms[0]} تا ${terms[terms.length - 1]}` : terms[0] ?? "";
}

/** How the customer gets it, reduced to the three ways that matter when choosing. */
export type Way = "own" | "ready" | "code";
export const WAYS: Record<Way, { title: string; text: string }> = {
  own: { title: "فعال‌سازی توسط ما", text: "روی همان حسابی که دارید فعال می‌شود؛ تاریخچه و تنظیماتتان سر جایش می‌ماند." },
  ready: { title: "اکانت آماده", text: "یک حساب تازه با اشتراک فعال؛ ایمیل و رمزش را بعد از تأیید پرداخت می‌گیرید." },
  code: { title: "فعال‌سازی روی اکانت خودتان", text: "در صفحه سفارش یک کد یا لینک می‌گیرید و با چند کلیک روی اکانت خودتان فعالش می‌کنید." },
};
export function wayOf(p: Product, t: DeliveryType): Way {
  if (t === "own" || t === "username") return "own";
  if (t === "ready" || t === "shared") return "ready";
  const said = `${p.types?.[t]?.title ?? ""} ${p.types?.[t]?.detail ?? ""}`;
  if (/اکانت آماده|اکانت مدیر|ایمیل و رمز|اطلاعات ورود/.test(said) && !/یا کد/.test(said)) return "ready";
  return "code";
}
export const waysOf = (p: Product) => [...new Set(variantsOf(p).flatMap((v) => deliveryTypes(v).map((t) => wayOf(v, t))))];
