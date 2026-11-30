// Accounts and orders: shared types and helpers used by both the browser and the server (lib/server).
import { productById, type Selection } from "./catalog";
import { clubPoints } from "./format";
import type { LegalInfo } from "./billing";
import type { NumberState } from "./numbers";

export type User = { mobile: string; name: string; email: string; createdAt: number };
export type OrderLine = Selection & {
  price: number; email?: string; username?: string;
  /** Server fields: line id, and what was delivered (gift code, number or login) once it is ready. */
  lineId?: number; secret?: string; deliveredAt?: number | null;
  /** Live virtual number (5sim): the number, its SMS codes and whether a new one can be requested. */
  number?: NumberState;
  /** Admin only: supplier order reference («IX-…», «CR-…», or an error). */
  supplyRef?: string;
};
/** pending = waiting for payment, review = card-to-card transfer reported and waiting for an admin to confirm it,
 *  canceled = payment failed or abandoned. */
export type OrderStatus = "pending" | "review" | "paid" | "activating" | "active" | "canceled" | "refunded";
/** What a customer reported about a card-to-card transfer, and the admin's note when it could not be found. */
export type Transfer = { last4: string; ref: string; time: string; at: string; rejected?: string; rejectedAt?: string };
export type Order = {
  code: string; createdAt: number; lines: OrderLine[]; subtotal: number; discount: number; total: number; mobile: string;
  status: OrderStatus; paidAt?: number | null; activatedAt?: number | null; refId?: string; adminNote?: string;
  payMethod?: string;
  transfer?: Transfer | null;
  /** Buyer details for an official invoice, when requested. */
  invoice?: LegalInfo | null;
  /** Unique tax id from the national taxpayer system, once the invoice is registered there. */
  taxId?: string;
};

export type Stage = 0 | 1 | 2; // paid, activating, active
export const STAGES = ["پرداخت شد", "در حال تحویل", "تحویل شد"] as const;
export const STATUS_TITLE: Record<OrderStatus, string> = {
  pending: "در انتظار پرداخت", review: "در انتظار تأیید پرداخت", paid: "پرداخت شد", activating: "در حال تحویل", active: "تحویل شد", canceled: "پرداخت نشد", refunded: "بازپرداخت شد",
};
export const isPaid = (o: Order) => o.status === "paid" || o.status === "activating" || o.status === "active";

const DAY = 86_400_000;

/** Shortest password a customer may choose. */
export const MIN_PASSWORD = 8;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function stageOf(o: Order, _now?: number): Stage {
  return o.status === "active" ? 2 : o.status === "activating" ? 1 : 0;
}

/** A purchased line once active: when it started and when it runs out. */
export function passWindow(o: Order, l: OrderLine) {
  const start = o.activatedAt ?? o.paidAt ?? o.createdAt;
  const end = start + Number(l.plan) * 30 * DAY;
  return { start, end, totalDays: Number(l.plan) * 30 };
}

export const daysLeft = (end: number, now: number) => Math.max(0, Math.ceil((end - now) / DAY));

export const TIERS = [
  { key: "MEMBER", title: "عضو", from: 1, perks: ["امتیاز هر خرید", "تمدید یک‌کلیکی"] },
  { key: "INSIDER", title: "اینسایدر", from: 3, perks: ["دراپ‌ها زودتر", "۵٪ تخفیف تمدید"] },
  { key: "PRIME", title: "پرایم", from: 10, perks: ["دراپ‌های اختصاصی", "کارشناس شخصی"] },
] as const;

export function clubOf(all: Order[]) {
  const orders = all.filter(isPaid);
  const points = orders.reduce((s, o) => s + clubPoints(o.total), 0);
  const n = orders.length;
  const tierIndex = n >= 10 ? 2 : n >= 3 ? 1 : 0;
  const next = TIERS[tierIndex + 1];
  return { points, orders: n, tier: TIERS[tierIndex], next, toNext: next ? next.from - n : 0 };
}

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

// ----- Reseller program (sample terms; confirm the real percentages before launch) -----
export type ResellerApp = {
  mobile: string; business: string; kind: string; link: string; volume: string; note: string;
  createdAt: number; status: "pending" | "approved" | "rejected";
};

export const RESELLER_TIERS = [
  { key: "bronze", title: "برنزی", rate: 0.08, need: "از اولین فروش" },
  { key: "silver", title: "نقره‌ای", rate: 0.12, need: "فروش ماهانه بالای ۲۰ میلیون تومان" },
  { key: "gold", title: "طلایی", rate: 0.16, need: "فروش ماهانه بالای ۸۰ میلیون تومان" },
] as const;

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
