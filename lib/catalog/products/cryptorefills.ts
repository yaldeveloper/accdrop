// Cryptorefills gift cards (lib/server/cryptorefills.ts), US region: bought on-chain per order and delivered automatically.
import type { Category, Product } from "../types";
import { fa } from "../../format";

type G = { id: string; name: string; maker: string; category: Category; monogram: string; brand: string; axis?: string;
  description: string; use: string; howTo: string; includes: string[];
  /** option key → [label, denomination or range value, Cryptorefills cost in USDT] */
  opts: [string, string, string | number, number][] };
const usd = (n: number) => `${fa(n)} دلار`;
const GIFTS: G[] = [
  { id: "applegift", name: "Apple Gift Card", maker: "Apple", category: "apple", monogram: "GC", brand: "Everything Apple",
    description: "گیفت‌کارت اپل آمریکا، تحویل فوری", use: "شارژ اپل آیدی",
    howTo: "در App Store روی عکس پروفایل بزن، Redeem Gift Card or Code را انتخاب کن و کد را وارد کن.",
    includes: ["کد رسمی آمریکا", "تحویل خودکار در حساب کاربری", "برای اپ، بازی، iCloud و Apple Music"],
    opts: [["5", usd(5), 5, 5.37], ["10", usd(10), 10, 10.75], ["25", usd(25), 25, 26.87], ["50", usd(50), 50, 53.74]] },
  { id: "googleplay", name: "Google Play Gift Card", maker: "Google", category: "apple", monogram: "GP", brand: "Google Play",
    description: "گیفت‌کارت گوگل‌پلی آمریکا", use: "خرید اپ و بازی اندروید",
    howTo: "در Google Play روی عکس پروفایل بزن، Payments & subscriptions و بعد Redeem code را بزن و کد را وارد کن. اکانت باید ریجن آمریکا باشد.",
    includes: ["کد رسمی آمریکا", "تحویل خودکار", "برای اپ، بازی و اشتراک‌های اندروید"],
    opts: [["5", usd(5), 5, 5.2], ["10", usd(10), 10, 10.4], ["25", usd(25), 25, 26.01], ["50", usd(50), 50, 52.02]] },
  { id: "steam", name: "Steam Gift Card", maker: "Valve", category: "game", monogram: "ST", brand: "Steam",
    description: "شارژ کیف پول استیم", use: "خرید بازی در استیم",
    howTo: "در store.steampowered.com/account/redeemwalletcode وارد اکانت استیم شو و کد را وارد کن.",
    includes: ["کد رسمی Steam Wallet", "تحویل خودکار", "شارژ مستقیم کیف پول استیم"],
    opts: [["10", usd(10), "10 USD", 11.28], ["20", usd(20), "20 USD", 22.57], ["50", usd(50), "50 USD", 56.42]] },
  { id: "playstation", name: "PlayStation Store", maker: "Sony", category: "game", monogram: "PS", brand: "PlayStation Store",
    description: "گیفت‌کارت پلی‌استیشن آمریکا", use: "بازی و PS Plus",
    howTo: "در PlayStation Store یا کنسول، Redeem Codes را بزن و کد را وارد کن. اکانت باید ریجن آمریکا باشد.",
    includes: ["کد رسمی آمریکا", "تحویل خودکار", "برای بازی، PS Plus و آیتم‌ها"],
    opts: [["25", usd(25), 25, 25.11], ["50", usd(50), 50, 50.22], ["100", usd(100), 100, 100.45]] },
  { id: "xbox", name: "Xbox Gift Card", maker: "Microsoft", category: "game", monogram: "XB", brand: "Xbox",
    description: "گیفت‌کارت ایکس‌باکس آمریکا", use: "بازی و Game Pass",
    howTo: "در xbox.com/redeemcode یا Microsoft Store کد را وارد کن. اکانت باید ریجن آمریکا باشد.",
    includes: ["کد رسمی آمریکا", "تحویل خودکار", "برای بازی و Game Pass"],
    opts: [["10", usd(10), "10 USD", 10.84], ["25", usd(25), "25 USD", 27.1], ["50", usd(50), "50 USD", 54.2]] },
  { id: "pubg", name: "PUBG Mobile UC", maker: "Krafton", category: "game", monogram: "UC", brand: "PUBG Mobile", axis: "تعداد یوسی",
    description: "یوسی پابجی موبایل با کد رسمی", use: "یوسی برای پابجی",
    howTo: "در midasbuy.com/midasbuy/ot/redeem/pubgm آیدی بازی را بزن و کد را وارد کن.",
    includes: ["کد رسمی یوسی", "تحویل خودکار", "شارژ با آیدی بازی، بدون رمز"],
    opts: [["60", "۶۰ یوسی", "60 UC", 1.08], ["325", "۳۲۵ یوسی", "300 + 25 UC", 5.01], ["660", "۶۶۰ یوسی", "600 + 60 UC", 10.03], ["1800", "۱۸۰۰ یوسی", "1500 + 300 UC", 25.1]] },
];
/** Our margin on gift cards over the Cryptorefills cost. */
const GIFT_MARKUP = 1.08;
export const CRYPTOREFILLS: Product[] = GIFTS.map((g) => ({
  id: g.id, name: g.name, maker: g.maker, category: g.category, kind: "gift", monogram: g.monogram, etaMinutes: 5,
  axis: g.axis ?? "مبلغ کارت (آمریکا)", labels: Object.fromEntries(g.opts.map(([k, l]) => [k, l])),
  description: g.description, use: g.use, howTo: g.howTo, includes: g.includes, warranty: "کد سالم یا بازگشت وجه",
  deliver: "بعد از پرداخت، کد رسمی معمولاً ظرف چند دقیقه به‌صورت خودکار در حساب کاربری‌ات نمایش داده می‌شود.",
  plans: Object.fromEntries(g.opts.map(([k]) => [k, { code: 0 }])),
  usdt: Object.fromEntries(g.opts.map(([k, , , c]) => [k, Math.ceil(c * GIFT_MARKUP * 20) / 20])),
  cr: Object.fromEntries(g.opts.map(([k, , d, c]) => [k, typeof d === "number" ? { brand: g.brand, value: d, cost: c } : { brand: g.brand, denom: d, cost: c }])),
}));
