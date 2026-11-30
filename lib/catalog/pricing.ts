// USDT → Toman pricing. Products carry their selling price in USDT; the Toman price follows the live Tether rate.
import type { DeliveryType } from "./types";

/** Toman per USDT used only to render prices before the first live rate arrives (build time). Orders always use the live
 *  rate from Wallex or Nobitex (lib/server/crypto.ts) and are refused while none is known. */
export const BASE_RATE = 270_000;
/** Toman price of a USDT amount at `rate`, rounded up to 10,000 Toman. */
export const tomanAt = (usdt: number, rate: number) => Math.ceil((usdt * rate) / 10_000) * 10_000;
/** A plan with every delivery type priced from `usdt` at `rate`. */
export const planAt = (plan: Partial<Record<DeliveryType, number>> | undefined, usdt: number | Partial<Record<DeliveryType, number>>, rate: number) =>
  Object.fromEntries(Object.keys(plan ?? (typeof usdt === "number" ? { code: 0 } : usdt)).map((t) => {
    const v = typeof usdt === "number" ? usdt : usdt[t as DeliveryType];
    return [t, v ? tomanAt(v, rate) : plan?.[t as DeliveryType] ?? 0];
  })) as Partial<Record<DeliveryType, number>>;
