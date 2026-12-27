// Catalogue types and the fixed lists every product uses (categories, delivery methods).

/** How a purchase reaches the customer. */
export type DeliveryType = "own" | "ready" | "shared" | "username" | "code";
export type Category = "ai" | "work" | "music";
/** What the customer picks: a subscription length, a gift-card amount, a region or a quantity. */
export type ProductKind = "sub" | "gift" | "account" | "qty";
/** Key of one purchasable option: months ("1", "12"), dollars ("10"), a region ("us"), a quantity ("500"). */
export type Months = string;

export type Product = {
  id: string;
  name: string;
  maker: string;
  category: Category;
  /** Defaults to "sub" (a subscription with a duration). */
  kind?: ProductKind;
  /** Label of the option picker, e.g. «مبلغ کارت». Defaults to «مدت اشتراک». */
  axis?: string;
  /** Display names of option keys that are not month counts. */
  labels?: Record<string, string>;
  monogram: string;
  /** 0 = delivered instantly and automatically. */
  etaMinutes: number;
  description: string;
  /** Short, plain-language promise shown on the pass, e.g. «برای نوشتن و فکر کردن». */
  use: string;
  plans: Record<string, Partial<Record<DeliveryType, number>>>;
  includes: string[];
  /** Hidden from the store (set from the admin panel). */
  hidden?: boolean;
  /** Small label on cards, e.g. «پرفروش». */
  badge?: string;
  /** Wholesale: [minimum quantity, percent off each unit], ascending. One line then carries up to MAX_QTY units
   *  (stored in `seats`) and delivers that many codes or accounts. */
  bulk?: [number, number][];
  /** Offers the dedicated foreign static IP add-on. */
  ip?: boolean;
  /** Brand colour for the product page (overrides the built-in theme). */
  color?: string;
  /** Variant of another product (its id), e.g. ChatGPT Go and Pro are variants of "chatgpt". Listings show the family once. */
  family?: string;
  /** Short variant name shown in the tier switcher: «Go», «Plus», «Pro», «Max». */
  tier?: string;
  /** Supplier (Insight Store) product id per option; paid code lines are bought and delivered automatically. */
  ix?: Record<string, number>;
  /** Per-product names of delivery methods, e.g. «آماده ۲۰۱۸» and «سفارشی» for Apple ID. `explain` replaces the long text. */
  types?: Partial<Record<DeliveryType, { title: string; detail: string; explain?: string }>>;
  /** What the customer receives, replacing the generic text of the delivery method. */
  deliver?: string;
  /** The last step after delivery: how to redeem or use what was delivered. */
  howTo?: string;
  /** Short warranty line when it differs from the default promise, e.g. «۲۵ روز گارانتی». */
  warranty?: string;
  /** Cryptorefills gift card per option: brand name, fixed denomination («10 USD») or a range value, and our cost in USDT. */
  cr?: Record<string, { brand: string; denom?: string; value?: number; cost: number }>;
  /** QuickDigi product per option: its P_ id and our cost in USDT. Paid lines are bought and delivered automatically. */
  qd?: Record<string, { id: string; cost: number }>;
  /** KP AI product per option: its numeric id and our cost in USD. Paid lines are bought and delivered automatically. */
  kp?: Record<string, { id: number; cost: number }>;
  /** irMarket product per option: its numeric id and our cost in USD. Paid lines are bought and delivered automatically. */
  irm?: Record<string, { id: number; cost: number }>;
  /** Canboso product per option: its product id and our cost in USD. Paid lines are bought and delivered automatically. */
  cb?: Record<string, { id: string; cost: number }>;
  /** Replaces «اشتراک رسمی» / «رسمی و قانونی» on the product page when the item is not from the maker itself. */
  source?: string;
  /** What «own» activation asks for when it is not the account email, e.g. Claude's Organization ID. */
  ask?: { label: string; placeholder: string; hint: string; pattern: string; short: string; /** The activation needs the account password too. */ password?: boolean };
  /** Selling price in USDT per option (every delivery type of that option, or per type). When set, the Toman price follows the live Tether rate. */
  usdt?: Record<string, number | Partial<Record<DeliveryType, number>>>;
  /** Options the supplier can't deliver right now, as «plan|type» (set by the automatic supplier sync, never in code). */
  out?: string[];
  /** Options the admin marked out of stock by hand, as «plan|type» (set from the product panel). For options nobody syncs:
   *  the ones delivered by hand or on the customer's own account. Added to `out`, so they can't be bought. */
  stockOut?: string[];
  /** Supplier products the admin linked to options that no supplier fills automatically (delivered by hand or on the
   *  customer's own account), keyed «plan|type». Their stock follows the supplier: out there means «ناموجود» here. */
  links?: Record<string, { src: "kp" | "irm" | "lf"; id: string }>;
  /** A flash deal running now (set from /admin/deals, never in code): `plans` already hold the deal prices and `was` the
   *  prices before it, for the options on the deal. Gone from the catalogue once it ends. */
  deal?: Deal;
};

/** A time-limited discount on one product: every option, or one option (`plan`). `off` is the percent taken off, `ends` the
 *  moment it stops (ms since epoch). */
export type Deal = { id: number; off: number; ends: number; plan?: string; was: Record<string, Partial<Record<DeliveryType, number>>> };

export const CATEGORIES: Record<"all" | Category, string> = {
  all: "همه",
  ai: "هوش مصنوعی",
  work: "کار، طراحی و یادگیری",
  music: "موزیک و استریم",
};

/** `input` = what we ask the customer for at checkout. */
export const DELIVERY: Record<DeliveryType, { title: string; detail: string; input: "email" | "username" | null }> = {
  own: { title: "روی ایمیل شخصی", detail: "روی حساب شخصی شما فعال می‌شود", input: "email" },
  ready: { title: "اکانت آماده", detail: "یک اکانت تازه، فقط برای شما", input: null },
  shared: { title: "اکانت آماده اشتراکی", detail: "اکانت مشترک با چند نفر؛ ارزان‌تر", input: null },
  username: { title: "روی آیدی تلگرام", detail: "فقط نام کاربری لازم است؛ ورود و رمز نمی‌خواهیم", input: "username" },
  code: { title: "تحویل خودکار", detail: "بعد از تأیید پرداخت، در صفحه سفارش", input: null },
};
