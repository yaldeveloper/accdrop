// Friend referrals: shared types and wording, used by the account panel, checkout and the admin page.
import { fa, money } from "./format";

/**
 * What the shop gives for a friend who buys. The inviter gets store credit once the friend's first qualifying order has
 * been delivered and `holdDays` have passed without a refund. Either a fixed amount (Toman) or a percent of that order,
 * up to `cap` Toman (0 = no cap). With both `amount` and `percent` at 0 the program is off.
 */
export type ReferralConfig = { amount: number; percent: number; cap: number; minOrder: number; holdDays: number };
export const REFERRAL_DEFAULT: ReferralConfig = { amount: 0, percent: 0, cap: 0, minOrder: 0, holdDays: 0 };
export const referralOn = (c: ReferralConfig) => c.amount > 0 || c.percent > 0;

/** The reward for one order of `total` Toman, rounded down to a thousand. */
export function rewardFor(c: ReferralConfig, total: number) {
  const raw = c.percent > 0 ? (total * c.percent) / 100 : c.amount;
  const capped = c.percent > 0 && c.cap > 0 ? Math.min(raw, c.cap) : raw;
  return Math.max(0, Math.floor(capped / 1000) * 1000);
}

/** «۵۰٬۰۰۰ تومان» or «۱۰٪ خرید اول دوستتان (تا ۱۰۰٬۰۰۰ تومان)». */
export function rewardText(c: ReferralConfig) {
  if (c.percent > 0) return `${fa(c.percent)}٪ مبلغ اولین خرید دوستتان${c.cap > 0 ? ` (تا ${money(c.cap)} تومان)` : ""}`;
  return `${money(c.amount)} تومان`;
}

/** One invited friend, as the inviter sees them: the mobile is masked. */
export type Invitee = { mobile: string; joinedAt: number; state: "joined" | "ordered" | "waiting" | "rewarded"; reward?: number; rewardAt?: number; readyAt?: number };
/** One line of the credit history. */
export type CreditItem = { at: number; amount: number; kind: "referral" | "adjust" | "order" | "held" | "returned"; ref?: string; note?: string };
export type ReferralView = {
  on: boolean; config: ReferralConfig; code: string;
  balance: number; earned: number; invitees: Invitee[]; history: CreditItem[];
};

/** «0912***4567» */
export const maskMobile = (m: string) => (m.length >= 11 ? `${m.slice(0, 4)}***${m.slice(-4)}` : m);
