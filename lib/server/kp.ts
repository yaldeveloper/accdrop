// KP AI reseller API: ready accounts, codes and keys paid from our KP AI balance (USD). Docs: https://api.geminichatkp.xyz/docs
// Orders either come back delivered at once or wait for KP's staff («awaiting_manual»); we place one and read it back
// until its content is ready.
//
// Environment (set in Vercel, never in code):
//   KP_API_KEY       The reseller key («rsk_live_…», sent as X-API-Key).
//   KP_MAX_ORDER     Refuse to auto-buy a single line above this many USD (default 60).
// Fund the balance from the KP Telegram bot (@Chatgptkpbot → wallet → transfer to API balance).
// Without KP_API_KEY nothing is bought; paid lines wait for the admin.
import type { Product } from "@/lib/catalog";
import { db } from "./db";

const BASE = (process.env.KP_API_BASE || "https://api.geminichatkp.xyz").replace(/\/$/, "");
export const kpConfigured = () => !!process.env.KP_API_KEY;
const maxOrder = () => Number(process.env.KP_MAX_ORDER) || 60;

type Err = Error & { status?: number; code?: string };
async function call<T>(path: string, init: RequestInit = {}, timeoutMs = 25000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const headers = new Headers(init.headers);
    headers.set("x-api-key", process.env.KP_API_KEY ?? "");
    headers.set("accept", "application/json");
    if (init.body) headers.set("content-type", "application/json");
    const r = await fetch(BASE + path, { ...init, headers, cache: "no-store", signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j?.ok === false) throw Object.assign(new Error(`kp ${path} ${r.status}: ${j?.error ?? ""}`), { status: r.status, code: String(j?.error ?? "") }) as Err;
    return j as T;
  } finally { clearTimeout(t); }
}

export async function kpBalance(): Promise<{ balance: number; credit: number }> {
  const j = await call<{ balance: number; credit_limit?: number }>("/api/balance");
  return { balance: Number(j.balance), credit: Number(j.credit_limit ?? 0) };
}

export type KpProduct = { id: number; name: string; price: number; stock: number | null; instant: boolean; deliverable: boolean; needsInfo: boolean; info: string };
/** Every product KP sells us, with our price (USD) and live stock (null = no count, e.g. delivered by KP's staff). */
export async function kpProducts(): Promise<KpProduct[]> {
  const get = () => call<{ products?: Record<string, unknown>[] }>("/api/products", {}, 50000);
  const j = await get().catch((e) => { if ((e as Err).status) throw e; return get(); }); // one retry on a timeout or network error
  return (j.products ?? []).map((p) => ({
    id: Number(p.id), name: String(p.name_fa || p.name || p.id), price: Number(p.price) || 0,
    stock: p.stock === null || p.stock === undefined ? null : Number(p.stock), instant: p.instant !== false,
    deliverable: p.deliverable_via_api !== false, needsInfo: p.needs_info === true, info: String(p.info_prompt ?? ""),
  }));
}

type KpOrder = { order_code: string; status: string; total?: number; content?: string[]; delivery_note?: string | null };
const deliveryOf = (o: KpOrder): string[] | null => {
  const items = (o.content ?? []).map(String).filter((x) => x.trim());
  if (o.status !== "delivered" || !items.length) return null;
  return o.delivery_note?.trim() ? [...items, `راهنما: ${o.delivery_note.trim()}`] : items;
};

/**
 * Advances one paid order line that sells a KP product and returns its delivery once ready (else null).
 * State lives in order_lines.supply_ref: «KP-NEW» (claimed), «KP-<order code>» (accepted), «KP-ERR: …» (needs the admin).
 * Safe to call repeatedly: the idempotency key is tied to the line, so a line is bought at most once.
 */
export async function kpSupplyLine(lineId: number, p: Product, plan: string, quantity: number): Promise<string[] | null> {
  const opt = p.kp?.[plan];
  if (!opt || !kpConfigured()) return null;
  const sql = await db();
  const [row] = await sql`select supply_ref from order_lines where id = ${lineId}`;
  let ref: string | null = row?.supply_ref ?? null;
  if (ref?.startsWith("KP-ERR") || ref === "KP-NEW") return null;
  const fail = async (msg: string) => { await sql`update order_lines set supply_ref = ${"KP-ERR: " + msg.slice(0, 200)} where id = ${lineId}`; return null; };
  const release = async () => { await sql`update order_lines set supply_ref = null where id = ${lineId} and supply_ref = 'KP-NEW'`; return null; };

  if (!ref) {
    const claimed = await sql`update order_lines set supply_ref = 'KP-NEW' where id = ${lineId} and supply_ref is null returning id`;
    if (!claimed.length) return null;
    try {
      const q = (await call<{ product?: { price: number; deliverable_via_api?: boolean; needs_info?: boolean } } & { price?: number; deliverable_via_api?: boolean; needs_info?: boolean }>(`/api/product/${opt.id}`));
      const price = Number(q.product?.price ?? q.price);
      const needsInfo = q.product?.needs_info ?? q.needs_info;
      if (needsInfo) return fail(`${opt.id} needs customer info`);
      // Never pay far above the price we planned for, nor above the per-line limit.
      if (!(price > 0) || price * quantity > opt.cost * quantity * 1.15 + 0.3 || price * quantity > maxOrder()) return fail(`${opt.id} price ${price} USD, expected ~${opt.cost}`);
    } catch (e) {
      console.error(e);
      // Product gone from KP: an always-on option (Product.alwaysOn) waits for the admin to deliver it by hand.
      if (p.alwaysOn && (e as Err).status === 404) return fail(`${opt.id} is gone from KP: deliver by hand`);
      return release(); // KP unreachable or product gone: nothing was ordered, try again on the next check.
    }
    try {
      const j = await call<KpOrder>("/api/order", { method: "POST", body: JSON.stringify({ product_id: opt.id, qty: quantity, idempotency_key: `accdrop-line-${lineId}` }) });
      if (!j.order_code) return fail("no order code");
      ref = `KP-${j.order_code}`;
      await sql`update order_lines set supply_ref = ${ref}, supply_cost = ${Number(j.total ?? 0)} where id = ${lineId}`;
      const d = deliveryOf(j);
      if (d) return d;
    } catch (e) {
      console.error(e);
      const code = (e as Err).code, status = (e as Err).status;
      // An always-on option KP is out of: it was sold anyway, so the admin sources it and delivers by hand.
      if (p.alwaysOn && code === "out_of_stock") return fail(`${opt.id} out of stock at KP: deliver by hand`);
      // Nothing was ordered: keep the line waiting and retry once the balance is topped up or the product is back.
      if (code === "insufficient_balance" || code === "out_of_stock" || code === "rate_limited" || status === 429) return release();
      // A timeout or 5xx may have been accepted; the idempotency key makes retrying safe.
      if (!status || status >= 500) return release();
      return fail(String((e as Error).message));
    }
  }

  try {
    const o = await call<KpOrder>(`/api/order/${encodeURIComponent(ref.slice(3))}`);
    if (o.status === "refunded") return fail(`${ref} refunded by KP`);
    return deliveryOf(o);
  } catch (e) {
    console.error(e);
    return null;
  }
}
