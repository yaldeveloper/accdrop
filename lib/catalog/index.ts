// Product catalogue, shared by the server and the browser. Each supplier's products live in ./products/<supplier>.ts with their
// selling price in USDT; Toman prices follow the live Tether rate (lib/server/catalog.ts). Admin edits from the panel are
// layered on top by lib/catalog-sync.ts. The browser only gets the finished result (./public.ts), without supplier data.
import { duration, fa } from "../format";
import { DELIVERY, type DeliveryType, type Months, type Product, type ProductKind } from "./types";

export * from "./types";
export * from "./pricing";

/** Every product in catalogue order, including ones hidden from the panel (old orders still need to show them).
 *  PRODUCTS holds only the visible ones. Both start empty: ./source.ts fills them on the server, CatalogBoot in the browser. */
export const ALL_PRODUCTS: Product[] = [];
export const PRODUCTS: Product[] = [];

/** The field «own» activation asks for on this product, and whether a value is valid. */
export const ownAsk = (p: Product) => p.ask ?? { label: `ایمیل حساب ${p.maker} شما`, placeholder: "you@gmail.com", hint: "فقط ایمیل. هیچ‌وقت رمز عبور شما را نمی‌خواهیم.", pattern: "^\\S+@\\S+\\.\\S+$", short: "ایمیل مشتری" };
export const validOwn = (p: Product, v: string) => new RegExp(ownAsk(p).pattern, "i").test(v.trim());

export const kindOf = (p: Product): ProductKind => p.kind ?? "sub";
export const isSub = (p: Product) => kindOf(p) === "sub";
/** Display name of an option key: «یک ماهه», «۱۰ دلار», «آمریکا». */
export const optionLabel = (p: Product, key: string) => p.labels?.[key] ?? duration(key);
export const axisOf = (p: Product) => p.axis ?? "مدت اشتراک";
/** «فوری» or «حدود ۱۰ دقیقه». */
export const etaText = (p: Product) => (p.etaMinutes === 0 ? "خودکار" : p.etaMinutes >= 120 ? `حدود ${fa(Math.round(p.etaMinutes / 60))} ساعت` : `حدود ${fa(p.etaMinutes)} دقیقه`);
/** Short noun for what is bought: «اشتراک», «گیفت‌کارت»… */
export const nounOf = (p: Product) => ({ sub: "اشتراک", gift: "گیفت‌کارت", account: "اکانت", qty: "استارز" })[kindOf(p)];

/** A product by id. A product removed from the catalogue (still named in old orders) comes back as a hidden stub. */
export const productById = (id: string): Product =>
  ALL_PRODUCTS.find((p) => p.id === id) ?? { id, name: id, maker: "", category: "work", monogram: "?", etaMinutes: 0, description: "", use: "", plans: {}, includes: [], hidden: true };
export const planKeys = (p: Product) => Object.keys(p.plans) as Months[];
/** Whether an option is out of stock at its supplier right now (lib/server/sync.ts). */
export const isOut = (p: Product, plan: string, type: string) => !!p.out?.includes(`${plan}|${type}`);
/** Every option of the product is out of stock. */
export const soldOut = (p: Product) => !!p.out?.length && planKeys(p).every((m) => Object.keys(p.plans[m] ?? {}).every((t) => isOut(p, m, t)));
/** Lowest price among options in stock (among all options when everything is out). */
export const minPrice = (p: Product) => {
  const all = Object.entries(p.plans).flatMap(([m, o]) => Object.entries(o ?? {}).map(([t, v]) => ({ v: v as number, out: isOut(p, m, t) })));
  const open = all.filter((x) => !x.out);
  return Math.min(...(open.length ? open : all).map((x) => x.v));
};
export const deliveryTypes = (p: Product) =>
  [...new Set(planKeys(p).flatMap((m) => Object.keys(p.plans[m] ?? {})))] as DeliveryType[];

/** seats: wholesale quantity (1 = a single unit). ip: country of the static IP add-on. */
export type Selection = {
  id: string; plan: Months; type: DeliveryType; seats?: number; ip?: string;
};
/** A cart line whose option exists and is on sale. */
export const sellable = (p: Product, sel: Selection) =>
  !!p.plans[sel.plan]?.[sel.type] && !isOut(p, sel.plan, sel.type);

/** Dedicated foreign static IP, sold as an add-on to some subscriptions. Price per month of the plan. */
export const STATIC_IP = {
  title: "آی‌پی ثابت اختصاصی",
  perMonth: 390000,
  countries: { de: "آلمان", nl: "هلند", uk: "انگلیس", us: "آمریکا", fr: "فرانسه" } as Record<string, string>,
};
/** Most units of a wholesale product in one cart line. */
export const MAX_QTY = 100;
/** How many units one line of this product may carry: a wholesale quantity, or just one. */
export const maxUnits = (p: Product) => (p.bulk?.length ? MAX_QTY : 1);

/** Percent off each unit for a wholesale quantity of `seats`. */
export function bulkOff(p: Product, seats: number) {
  let off = 0;
  for (const [n, pct] of p.bulk ?? []) if (seats >= n) off = pct;
  return off;
}
export const ipPrice = (p: Product, plan: Months) => (p.ip && isSub(p) ? STATIC_IP.perMonth * Math.max(1, Number(plan) || 1) : 0);

/** Full price of one cart line: units with the wholesale discount, plus add-ons. */
export function linePrice(sel: Selection) {
  const p = productById(sel.id);
  const seats = Math.min(maxUnits(p), Math.max(1, Math.trunc(sel.seats ?? 1)));
  const unit = priceOf(sel).price;
  const units = Math.round((unit * seats * (100 - bulkOff(p, seats))) / 100 / 1000) * 1000;
  const ip = sel.ip && STATIC_IP.countries[sel.ip] ? ipPrice(p, sel.plan) : 0;
  return units + ip;
}

/** «۱۰ عدد • آی‌پی ثابت آلمان», or "" for a plain line. */
export function extrasLabel(sel: Selection) {
  const out: string[] = [];
  if ((sel.seats ?? 1) > 1) out.push(`${fa(sel.seats!)} عدد`);
  if (sel.ip && STATIC_IP.countries[sel.ip]) out.push(`${STATIC_IP.title} ${STATIC_IP.countries[sel.ip]}`);
  return out.join(" • ");
}

export function priceOf(sel: Selection): { price: number; was?: number } {
  const p = productById(sel.id);
  return { price: p.plans[sel.plan]?.[sel.type] ?? 0, was: p.deal?.was[sel.plan]?.[sel.type] };
}

/** Toman price after a flash deal of `off` percent, rounded to 1,000 Toman. */
export const dealPrice = (price: number, off: number) => Math.round((price * (100 - off)) / 100 / 1000) * 1000;
/** Whether this option is sold at a flash deal price right now. */
export const onDeal = (sel: Pick<Selection, "id" | "plan" | "type">) => productById(sel.id).deal?.was[sel.plan]?.[sel.type] !== undefined;
/** The part of a cart that a discount code or the reseller rate applies to: flash deal lines already carry their discount. */
export const codeBase = (lines: (Pick<Selection, "id" | "plan" | "type"> & { price: number })[]) =>
  lines.reduce((s, l) => s + (onDeal(l) ? 0 : l.price), 0);
/** The product at its regular prices, without its flash deal (for the admin product form, so a deal price is never saved). */
export const withoutDeal = (p: Product): Product => {
  if (!p.deal) return p;
  const { deal, ...rest } = p;
  const plans = structuredClone(p.plans);
  for (const [k, o] of Object.entries(deal.was)) for (const [t, v] of Object.entries(o)) if (plans[k]) plans[k][t as DeliveryType] = v;
  return { ...rest, plans };
};

/** Title and one-line detail of a delivery method, as this product names it. */
export const deliveryOf = (p: Product | undefined, t: DeliveryType) => ({ ...DELIVERY[t], ...p?.types?.[t] });

/** What each delivery method means, in plain words, for this product. */
export function deliveryExplain(p: Product, t: DeliveryType) {
  const own = p.types?.[t]?.explain;
  if (own) return own;
  if (t !== "code" && p.deliver && deliveryTypes(p).length === 1) return p.deliver;
  switch (t) {
    case "own": return p.ask ? `${p.ask.short} حساب ${p.maker} خود را می‌دهید و اشتراک روی همان فعال می‌شود. رمز نمی‌خواهیم و تاریخچه حفظ می‌شود.` : `ایمیل حساب ${p.maker} خود را می‌دهید و اشتراک روی همان فعال می‌شود. رمز نمی‌خواهیم و تاریخچه حفظ می‌شود.`;
    case "shared": return "اطلاعات ورود یک اکانت آماده تحویل می‌گیرید که با چند نفر دیگر مشترک است. ارزان‌ترین راه است؛ رمز را تغییر ندهید و تاریخچه شما برای بقیه هم دیده می‌شود.";
    case "ready": return isSub(p) ? "یک اکانت تازه با ایمیل و رمز تحویل می‌گیرید که فقط متعلق به شماست. ارزان‌تر و سریع‌تر است." : "یک اکانت تازه با ایمیل، رمز و اطلاعات امنیتی تحویل می‌گیرید که فقط متعلق به شماست و می‌توانید رمز آن را تغییر دهید.";
    case "username": return "فقط نام کاربری تلگرام خود را وارد می‌کنید و به‌صورت هدیه روی همان آیدی فعال می‌شود. نه کد ورود می‌خواهیم، نه رمز.";
    case "code": return p.deliver ?? (kindOf(p) === "gift"
      ? "بلافاصله بعد از پرداخت، کد گیفت‌کارت در حساب کاربری شما نمایش داده می‌شود. کد را در App Store وارد می‌کنید."
      : `بلافاصله بعد از پرداخت، کد رسمی در حساب کاربری شما نمایش داده می‌شود و آن را روی حساب ${p.maker} خود فعال می‌کنید.`);
  }
}

/** One-line promise used on product pages. */
export const guaranteeOf = (p: Product) => p.warranty ??
  ({ sub: "تا روز آخر اشتراک", gift: "کد سالم یا بازگشت وجه", account: "تحویل سالم یا جایگزینی", qty: "دریافت کامل یا بازگشت وجه" })[kindOf(p)];


/** When the USDT prices were last reviewed against supplier costs (shown on product pages). */
export const PRICES_UPDATED = { fa: "دی ۱۴۰۵", iso: "2026-12-26" };

/** The id that owns a product's brand (logo, colours, page copy fallbacks). */
export const brandOf = (p: Pick<Product, "id" | "family">) => p.family ?? p.id;
/** A variant's cheapest starting option: its key, price, and the price per month for subscriptions (so a 3-month Go compares fairly with a 1-month Plus). */
export const entryOf = (p: Product) => {
  const all = planKeys(p).flatMap((m) => Object.values(p.plans[m] ?? {}).map((v) => ({ plan: m, price: v as number })));
  const min = Math.min(...all.map((x) => x.price));
  const plan = all.find((x) => x.price === min)?.plan ?? planKeys(p)[0];
  const months = isSub(p) && Number(plan) > 0 ? Number(plan) : 1;
  const monthly = isSub(p) ? Math.min(...all.map((x) => x.price / (Number(x.plan) || 1))) : min;
  return { plan, price: minPrice(p), months, monthly };
};
/** All variants of a product's family, from the entry tier up (cheapest per month first; just the product when it has none). */
export const variantsOf = (p: Product) => {
  const fam = brandOf(p);
  return PRODUCTS.filter((x) => brandOf(x) === fam).sort((a, b) => entryOf(a).monthly - entryOf(b).monthly || minPrice(a) - minPrice(b));
};
/** Every variant of the product's family is out of stock (so its listing card can't lead to a purchase). */
export const familySoldOut = (p: Product) => variantsOf(p).every(soldOut);
/** Products shown in listings: one card per family, families that are fully out of stock last. */
export const listed = () => PRODUCTS.filter((p) => !p.family || !PRODUCTS.some((x) => x.id === p.family))
  .sort((a, b) => Number(familySoldOut(a)) - Number(familySoldOut(b)));
/** «Go · Plus · Pro» for a family card, or "". */
export const tiersLabel = (p: Product) => {
  const v = variantsOf(p);
  return v.length > 1 ? v.map((x) => x.tier ?? splitTier(x.name)).join(" · ") : "";
};
const splitTier = (name: string) => name.split(" ").slice(-1)[0];

/** Cart lines with their current price. */
export const pricedLines = <T extends Selection>(lines: T[]): (T & { price: number })[] => lines.map((l) => ({ ...l, price: linePrice(l) }));
