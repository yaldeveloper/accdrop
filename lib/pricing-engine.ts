// Smart pricing (admin «قیمت‌گذاری»): from what an option costs us today and what rival shops ask, the price we should sell
// it at. Nothing here changes a price: the panel lists the suggestions and the admin approves them (lib/server/pricing.ts).
//
// The rule, per option:
//   floor  = cost + minimum profit (the admin's per-option minimum, or DEFAULT_MARGIN of the cost, at least DEFAULT_MIN)
//   rival  = the cheapest rival price we know (read daily from their shops, or typed in by the admin)
//   target = just under the cheapest rival (UNDERCUT) when we are not already under them, never below the floor; the
//            floor when today's price is under it (a cost or Tether rise). Prices are never raised to follow rivals up.
// A suggestion is made only when the target differs from today's price by more than NOISE, so the list stays short.

/** Default minimum profit: this share of the cost… */
export const DEFAULT_MARGIN = 0.15;
/** …and at least this many Toman. */
export const DEFAULT_MIN = 30_000;
/** How far under the cheapest rival we go. */
export const UNDERCUT = 10_000;
/** Price moves smaller than this share of the price (or 10,000 Toman) are not suggested. */
export const NOISE = 0.015;

const up = (n: number) => Math.ceil(n / 10_000) * 10_000;
const down = (n: number) => Math.floor(n / 10_000) * 10_000;

export type PriceInput = {
  /** What one unit costs us today, in Toman. */
  cost: number;
  /** Today's selling price, in Toman. */
  price: number;
  /** The admin's minimum profit in Toman, if set. */
  minProfit?: number | null;
  /** Cheapest rival price in Toman, if known. */
  rival?: number | null;
};

export type PriceStatus =
  /** A rival is cheaper than our floor: we can't match them without going under the minimum profit. */
  | "rival_below_floor"
  /** Today's price is under the floor (a cost rise): the suggestion raises it. */
  | "below_floor"
  /** Today's price is not under the cheapest rival yet: the suggestion lowers it to just under them. */
  | "above_rival"
  | "ok";

export type PriceAdvice = { floor: number; minProfit: number; target: number; profit: number; change: boolean; status: PriceStatus };

export const defaultMinProfit = (cost: number) => Math.max(DEFAULT_MIN, Math.ceil((cost * DEFAULT_MARGIN) / 1_000) * 1_000);

export function advise({ cost, price, minProfit, rival }: PriceInput): PriceAdvice {
  const min = minProfit ?? defaultMinProfit(cost);
  const floor = up(cost + min);
  let status: PriceStatus = "ok";
  // Prices only come down to meet rivals; a raise is suggested only to get back to the floor.
  let target = price;
  let rivalLow = false;
  if (rival && rival > 0) {
    const under = down(rival - UNDERCUT);
    rivalLow = under < floor;
    if (rivalLow) status = "rival_below_floor";
    if (under < price) target = Math.max(floor, under);
  }
  if (price < floor) { target = floor; status = "below_floor"; }
  const change = Math.abs(target - price) >= Math.max(10_000, price * NOISE);
  if (change && status === "ok") status = "above_rival";
  if (!change) status = rivalLow ? "rival_below_floor" : "ok";
  return { floor, minProfit: min, target: change ? target : price, profit: (change ? target : price) - cost, change, status };
}
