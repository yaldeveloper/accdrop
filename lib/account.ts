// Accounts and orders: shared types and helpers used by both the browser and the server (lib/server).
import { productById, type Selection } from "./catalog";
import { daysOf, wayOf } from "./terms";
import type { LegalInfo } from "./billing";

export type User = { mobile: string; name: string; email: string; createdAt: number };
export type OrderLine = Selection & {
  price: number; email?: string; username?: string;
  /** Server fields: line id, and what was delivered (gift code or login) once it is ready. */
  lineId?: number; secret?: string; deliveredAt?: number | null;
  /** Admin only: supplier order reference («IX-…», «CR-…», or an error). */
  supplyRef?: string;
};
/** pending = waiting for payment, review = card-to-card transfer reported and waiting for an admin to confirm it,
 *  canceled = payment failed or abandoned. */
export type OrderStatus = "pending" | "review" | "paid" | "activating" | "active" | "canceled" | "refunded";
/** What a customer reported about a card-to-card transfer, and the admin's note when it could not be found. */
export type Transfer = { ref?: string; receipt?: boolean; at: string; rejected?: string; rejectedAt?: string; last4?: string; time?: string };
export type Order = {
  code: string; createdAt: number; lines: OrderLine[]; subtotal: number; discount: number; mobile: string;
  /** What is paid in money, after the discount and store credit. */
  total: number;
  /** Store credit paid on the order (Toman); it comes back to the account if the order is canceled or refunded. */
  credit?: number;
  status: OrderStatus; paidAt?: number | null; activatedAt?: number | null; refId?: string; adminNote?: string;
  payMethod?: string;
  transfer?: Transfer | null;
  /** Buyer details for an official invoice, when requested. */
  invoice?: LegalInfo | null;
  /** Unique tax id from the national taxpayer system, once the invoice is registered there. */
  taxId?: string;
  /** When the customer asked to cancel and get a refund before delivery. */
  cancelRequestedAt?: number | null;
};

export type Stage = 0 | 1 | 2; // paid, activating, active
export const STAGES = ["پرداخت تأیید شد", "در حال آماده‌سازی", "تحویل شد"] as const;
export const STATUS_TITLE: Record<OrderStatus, string> = {
  pending: "در انتظار پرداخت", review: "در انتظار تأیید پرداخت", paid: "در حال آماده‌سازی", activating: "در حال آماده‌سازی", active: "تحویل شده", canceled: "لغو شده", refunded: "بازگشت وجه",
};
/** Nothing of the order has been handed over yet, so the customer may still cancel it for a full refund. */
export const undelivered = (o: Order) => o.lines.every((l) => !l.secret && !l.deliveredAt);
/** Paid (or receipt sent) and nothing delivered: the guarantee page lets the customer cancel for a full refund. */
export const cancelable = (o: Order) => ["review", "paid", "activating"].includes(o.status) && undelivered(o) && !o.cancelRequestedAt;
export const isPaid = (o: Order) => o.status === "paid" || o.status === "activating" || o.status === "active";

const DAY = 86_400_000;

/** Shortest password a customer may choose. */
export const MIN_PASSWORD = 8;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function stageOf(o: Order, _now?: number): Stage {
  return o.status === "active" ? 2 : o.status === "activating" ? 1 : 0;
}

/** When a delivered line started and runs out. `end` is null for things without an end (a permanent licence). `exact` is
 *  false when the customer activates a delivered code themself, so the real start may be later than the delivery. */
export function passWindow(o: Order, l: OrderLine) {
  const p = productById(l.id);
  const start = l.deliveredAt ?? o.activatedAt ?? o.paidAt ?? o.createdAt;
  const days = daysOf(p, l.plan);
  return { start, end: days === null ? null : start + days * DAY, totalDays: days ?? 0, exact: wayOf(p, l.type) !== "code" };
}

export const daysLeft = (end: number, now: number) => Math.max(0, Math.ceil((end - now) / DAY));

export const lineTitle = (l: Selection) => productById(l.id).name;

export const validMobile = (m: string) => /^09\d{9}$/.test(normalizeMobile(m));
export const normalizeMobile = (m: string) => {
  const d = m.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/\D/g, "");
  return d.startsWith("98") ? `0${d.slice(2)}` : d.startsWith("9") ? `0${d}` : d;
};
export const validEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());
/** Telegram username: 5–32 letters, digits or underscores, with or without @. */
export const validUsername = (u: string) => /^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(u.trim());
export const normalizeUsername = (u: string) => "@" + u.trim().replace(/^@/, "");

// ----- Reseller program -----
export type ResellerApp = {
  mobile: string; business: string; kind: string; link: string; volume: string; note: string;
  createdAt: number; status: "pending" | "approved" | "rejected";
};

/**
 * The partner discount an approved reseller gets on every order, below the site price (0.08 = 8%). Set by the owner in
 * NEXT_PUBLIC_RESELLER_RATE; while it is not set the program promises no percentage anywhere and nothing is taken off.
 * Read at build time in the browser, so a change needs a deploy.
 */
export const RESELLER_RATE = (() => {
  const r = Number(process.env.NEXT_PUBLIC_RESELLER_RATE);
  return r > 0 && r <= 0.3 ? r : 0;
})();
export const RESELLER_KINDS = ["کانال تلگرام یا پیج اینستاگرام", "فروشگاه اینترنتی", "فروشگاه حضوری یا کافی‌نت", "فریلنسر یا آژانس", "سایر"];
export const RESELLER_VOLUMES = ["کمتر از ۱۰ سفارش در ماه", "۱۰ تا ۵۰ سفارش در ماه", "بیشتر از ۵۰ سفارش در ماه"];

// ----- Activation email typos -----
/** Providers we suggest when a domain is one typo away from them. */
const TYPO_TARGETS = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "live.com", "protonmail.com", "yandex.com"];
/** Real domains that look like a typo of one above. */
const KNOWN_OTHER = ["proton.me", "ymail.com", "mail.com", "email.com", "gmx.com", "me.com", "mac.com", "msn.com", "aol.com", "mail.ru", "yahoo.co.uk", "hotmail.co.uk", "outlook.fr", "hotmail.fr", "live.fr", "googlemail.com", "pm.me", "zoho.com"];

function editDistance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/**
 * The address the customer most likely meant when the domain is one typo away from a common mail provider
 * («ali@gmial.com» → «ali@gmail.com»), or null. A subscription activated on a mistyped email is lost.
 */
export function emailTypo(email: string): string | null {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return null;
  const domain = e.slice(at + 1);
  if (!domain || TYPO_TARGETS.includes(domain)) return null;
  if (KNOWN_OTHER.includes(domain)) return null;
  // Short domains are easy to confuse with each other, so they only get a suggestion one letter away.
  let best: string | null = null, dist = domain.length < 9 ? 2 : 3;
  for (const d of TYPO_TARGETS) {
    const x = editDistance(domain, d);
    if (x < dist) { dist = x; best = d; }
  }
  // «gmail», «gmail.co», «gmail.con»: the right name with a missing or wrong ending.
  best ??= TYPO_TARGETS.find((d) => domain === d.split(".")[0] || domain.startsWith(d.split(".")[0] + ".")) ?? null;
  return best ? `${e.slice(0, at)}@${best}` : null;
}
