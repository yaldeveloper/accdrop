// irMarket buyer API: accounts and keys bought from our irMarket wallet (USD). Docs: https://api.irmarket.store/buyer/docs
// A purchase answers «delivered» with the accounts, or «processing» while irMarket still prepares it; we place one and read it
// back until the accounts are in.
//
// Environment (set in Vercel, never in code):
//   IRMARKET_API_KEY   The buyer key («anb_…», sent as X-API-Key).
//   IRM_MAX_ORDER      Refuse to auto-buy a single line above this many USD (default 60).
// Top the wallet up inside irMarket's Telegram bot. Without IRMARKET_API_KEY nothing is bought; paid lines wait for the admin.
import type { Product } from "@/lib/catalog";
import { db } from "./db";

const BASE = (process.env.IRMARKET_API_BASE || "https://api.irmarket.store").replace(/\/$/, "");
export const irmConfigured = () => !!process.env.IRMARKET_API_KEY;
const maxOrder = () => Number(process.env.IRM_MAX_ORDER) || 60;

type Err = Error & { status?: number; code?: string };
async function call<T>(path: string, init: RequestInit = {}, timeoutMs = 25000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const headers = new Headers(init.headers);
    headers.set("x-api-key", process.env.IRMARKET_API_KEY ?? "");
    headers.set("accept", "application/json");
    if (init.body) headers.set("content-type", "application/json");
    const r = await fetch(BASE + path, { ...init, headers, cache: "no-store", signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j?.success === false) {
      const detail = typeof j?.detail === "string" ? j.detail : typeof j?.error === "string" ? j.error : "";
      throw Object.assign(new Error(`irmarket ${path} ${r.status}: ${detail.slice(0, 80)}`), { status: r.status, code: detail }) as Err;
    }
    return j as T;
  } finally { clearTimeout(t); }
}

export async function irmBalance(): Promise<number> {
  const j = await call<{ balance?: number; balance_usd?: number }>("/api/buyer/balance");
  return Number(j.balance_usd ?? j.balance ?? 0);
}

export type IrmProduct = { id: number; name: string; price: number; stock: number | null; inStock: boolean; needsInput: boolean; perUnit: boolean };
/** Every product irMarket sells us, with our price (USD) and live stock (null = unmetered). */
export async function irmProducts(): Promise<IrmProduct[]> {
  // The full list is large and irMarket is slow at times (the sync saw «operation was aborted» in about 3 of 10 runs
  // at 25 s): wait longer and try once more before giving up, because a failed read leaves every irMarket option stale.
  const get = () => call<{ products?: Record<string, unknown>[] }>("/api/buyer/products", {}, 50000);
  const j = await get().catch((e) => { if ((e as Err).status) throw e; return get(); });
  return (j.products ?? []).map((p) => ({
    id: Number(p.id), name: String(p.name || p.name_fa || p.id), price: Number(p.price_usd) || 0,
    stock: p.stock === null || p.stock === undefined ? null : Number(p.stock), inStock: p.in_stock === true,
    needsInput: p.requires_email === true || p.requires_password === true || p.requires_link === true || p.requires_comments === true,
    perUnit: (p.pricing_unit ?? "unit") === "unit",
  }));
}

type IrmOrder = { order_id?: number; status?: string; total_usd?: number; accounts?: string[]; refunded?: boolean };
const deliveryOf = (o: IrmOrder): string[] | null => {
  const items = (o.accounts ?? []).map(String).filter((x) => x.trim());
  return o.status === "delivered" && items.length ? items : null;
};

/**
 * Advances one paid order line that sells an irMarket product and returns its delivery once ready (else null).
 * State lives in order_lines.supply_ref: «IRM-NEW» (claimed), «IRM-<order id>» (accepted), «IRM-ERR: …» (needs the admin).
 * Safe to call repeatedly: the idempotency key is tied to the line, so a line is bought at most once.
 */
export async function irmSupplyLine(lineId: number, p: Product, plan: string, quantity: number): Promise<string[] | null> {
  const opt = p.irm?.[plan];
  if (!opt || !irmConfigured()) return null;
  const sql = await db();
  const [row] = await sql`select supply_ref from order_lines where id = ${lineId}`;
  let ref: string | null = row?.supply_ref ?? null;
  if (ref?.startsWith("IRM-ERR") || ref === "IRM-NEW") return null;
  const fail = async (msg: string) => { await sql`update order_lines set supply_ref = ${"IRM-ERR: " + msg.slice(0, 200)} where id = ${lineId}`; return null; };
  const release = async () => { await sql`update order_lines set supply_ref = null where id = ${lineId} and supply_ref = 'IRM-NEW'`; return null; };

  if (!ref) {
    const claimed = await sql`update order_lines set supply_ref = 'IRM-NEW' where id = ${lineId} and supply_ref is null returning id`;
    if (!claimed.length) return null;
    try {
      const q = await call<{ product?: { price_usd: number; in_stock?: boolean; requires_email?: boolean }; price_usd?: number; in_stock?: boolean; requires_email?: boolean }>(`/api/buyer/products/${opt.id}`);
      const price = Number(q.product?.price_usd ?? q.price_usd);
      const needsEmail = q.product?.requires_email ?? q.requires_email;
      if (needsEmail) return fail(`${opt.id} needs the customer's email`);
      if (!(price > 0) || price * quantity > opt.cost * quantity * 1.15 + 0.3 || price * quantity > maxOrder()) return fail(`${opt.id} price ${price} USD, expected ~${opt.cost}`);
    } catch (e) {
      console.error(e);
      return release(); // irMarket unreachable or product not available right now: nothing was ordered, try again on the next check.
    }
    try {
      const j = await call<IrmOrder>("/api/buyer/purchase", { method: "POST", body: JSON.stringify({ product_id: opt.id, quantity, idempotency_key: `accdrop-line-${lineId}` }) });
      if (!j.order_id) return fail("no order id");
      ref = `IRM-${j.order_id}`;
      await sql`update order_lines set supply_ref = ${ref}, supply_cost = ${Number(j.total_usd ?? 0)} where id = ${lineId}`;
      if (j.status === "failed") return fail(`${ref} failed${j.refunded ? " (refunded)" : ""}`);
      const d = deliveryOf(j);
      if (d) return d;
    } catch (e) {
      console.error(e);
      const status = (e as Err).status;
      // 402: wallet or daily cap, 409: stock, 429: rate limit, 404: not available. Nothing was ordered: wait and retry.
      if (status === 402 || status === 404 || status === 409 || status === 429 || !status || status >= 500) return release();
      return fail(String((e as Error).message));
    }
  }

  try {
    const o = await call<IrmOrder>(`/api/buyer/orders/${encodeURIComponent(ref.slice(4))}`);
    if (o.status === "failed" || o.status === "cancelled") return fail(`${ref} ${o.status}${o.refunded ? " (refunded)" : ""}`);
    return deliveryOf(o);
  } catch (e) {
    console.error(e);
    return null;
  }
}
