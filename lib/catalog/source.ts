// The products as written in code, with supplier ids, supplier costs and USDT prices. Server only: this file and
// ./products/* must never be imported by a client component, or our costs end up in the browser's JavaScript.
// The browser gets the finished catalogue through lib/catalog/public.ts.
import "server-only";
import { ALL_PRODUCTS, PRODUCTS } from "./index";
import { BASE_RATE, planAt } from "./pricing";
import { KP } from "./products/kp";
import { KP_MORE } from "./products/kp-more";
import { DIRECT } from "./products/direct";
import { IRM_MORE } from "./products/irm-more";
import { LITTLEFOX } from "./products/littlefox";
import type { Product } from "./types";

// The other suppliers' catalogues (products/insight.ts, quickdigi.ts, canboso.ts, cryptorefills.ts) are kept but not listed:
// KP AI sells most products; ./products/irm-more.ts adds what irMarket carries and KP doesn't (needs IRMARKET_API_KEY);
// ./products/littlefox.ts the LittleFox products chosen by hand (stock follows LittleFox when LITTLEFOX_API_KEY is set). The
// older irMarket catalogue (./products/irmarket.ts) stays switched off: several of its irMarket ids no longer exist.
const LISTED: Product[] = [...KP, ...KP_MORE, ...IRM_MORE, ...LITTLEFOX, ...DIRECT];
// Price every USDT option at the build-time rate; the server reprices at the live rate on every catalogue load.
for (const p of LISTED) for (const [k, v] of Object.entries(p.usdt ?? {})) p.plans[k] = planAt(p.plans[k], v, BASE_RATE);

/** The products as defined in code, before supplier sync and admin edits. */
export const CODE_PRODUCTS: readonly Product[] = structuredClone(LISTED);

if (!ALL_PRODUCTS.length) {
  ALL_PRODUCTS.push(...LISTED);
  PRODUCTS.push(...LISTED.filter((p) => !p.hidden));
}
