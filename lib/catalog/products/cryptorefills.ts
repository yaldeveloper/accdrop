// Cryptorefills gift cards (lib/server/cryptorefills.ts), US region: bought on-chain per order and delivered automatically.
import type { Category, Product } from "../types";
import { fa } from "../../format";

type G = { id: string; name: string; maker: string; category: Category; monogram: string; brand: string; axis?: string;
  description: string; use: string; howTo: string; includes: string[];
  /** option key → [label, denomination or range value, Cryptorefills cost in USDT] */
  opts: [string, string, string | number, number][] };
const usd = (n: number) => `${fa(n)} دلار`;
// No gift cards are sold at the moment; add entries here to bring them back.
const GIFTS: G[] = [];
/** Our margin on gift cards over the Cryptorefills cost. */
const GIFT_MARKUP = 1.08;
export const CRYPTOREFILLS: Product[] = GIFTS.map((g) => ({
  id: g.id, name: g.name, maker: g.maker, category: g.category, kind: "gift", monogram: g.monogram, etaMinutes: 5,
  axis: g.axis ?? "مبلغ کارت (آمریکا)", labels: Object.fromEntries(g.opts.map(([k, l]) => [k, l])),
  description: g.description, use: g.use, howTo: g.howTo, includes: g.includes, warranty: "کد سالم یا بازگشت وجه",
  deliver: "بعد از پرداخت، کد رسمی معمولاً ظرف چند دقیقه به‌صورت خودکار در حساب کاربری شما نمایش داده می‌شود.",
  plans: Object.fromEntries(g.opts.map(([k]) => [k, { code: 0 }])),
  usdt: Object.fromEntries(g.opts.map(([k, , , c]) => [k, Math.ceil(c * GIFT_MARKUP * 20) / 20])),
  cr: Object.fromEntries(g.opts.map(([k, , d, c]) => [k, typeof d === "number" ? { brand: g.brand, value: d, cost: c } : { brand: g.brand, denom: d, cost: c }])),
}));
