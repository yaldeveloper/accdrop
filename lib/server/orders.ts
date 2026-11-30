import { randomInt } from "node:crypto";
import { DELIVERY, STATIC_IP, maxUnits, linePrice, productById, PRODUCTS, sellable, type DeliveryType, validOwn } from "@/lib/catalog";
import { livePlan } from "@/lib/numbers";
import { comboById, pricedLines } from "@/lib/combos";
import { loadCatalog } from "./catalog";
import { normalizeUsername, validUsername, type Order, type OrderLine, type OrderStatus } from "@/lib/account";
import { db } from "./db";
import { cardInfo } from "./card";
import { cryptoConfigured, rateIsFresh, startCrypto } from "./crypto";
import { type LegalInfo, type PayMethod } from "@/lib/billing";
import { firstOutOfStock, supplyLine } from "./supplier";
import { cancelNumber, finishNumber, fivesimConfigured, livePrice, publicNumber, refreshNumber, supplyNumber, type NumRecord } from "./fivesim";

type Sql = Awaited<ReturnType<typeof db>>;
const ms = (d: Date | null) => (d ? new Date(d).getTime() : null);

export type LineInput = { id: string; plan: string; type: DeliveryType; email?: string; username?: string; seats?: number; ip?: string; combo?: string };

/** Validates the cart and prices it from the catalog. Prices sent by the browser are ignored.
 * `live` holds the server's current price of each live virtual number plan (from 5sim). */
export function priceLines(input: LineInput[], live: Record<string, number> = {}): { lines: OrderLine[] } | { error: string; index?: number } {
  if (!Array.isArray(input) || !input.length || input.length > 10) return { error: "bad_cart" };
  const lines: OrderLine[] = [];
  for (const [i, l] of input.entries()) {
    const p = PRODUCTS.find((x) => x.id === l?.id);
    if (!p || p.hidden || !(l.type in DELIVERY) || !sellable(p, l)) return { error: "bad_item", index: i };
    if (livePlan(l.plan) && !live[l.plan]) return { error: "number_unavailable", index: i };
    const seats = maxUnits(p) > 1 ? Math.trunc(Number(l.seats ?? 1)) : 1;
    if (!(seats >= 1 && seats <= maxUnits(p))) return { error: "bad_item", index: i };
    const ip = l.ip ? String(l.ip) : undefined;
    if (ip && (!p.ip || !STATIC_IP.countries[ip])) return { error: "bad_item", index: i };
    const need = DELIVERY[l.type].input;
    if (need === "email" && !validOwn(p, l.email ?? "")) return { error: "bad_email", index: i };
    if (need === "username" && !validUsername(l.username ?? "")) return { error: "bad_username", index: i };
    lines.push({
      id: p.id, plan: l.plan, type: l.type, seats, ip,
      price: linePrice({ id: p.id, plan: l.plan, type: l.type, seats, ip, unit: live[l.plan] }),
      email: need === "email" ? l.email!.trim().toLowerCase() : undefined, // or the product's own field, e.g. a Claude Organization ID
      username: need === "username" ? normalizeUsername(l.username!) : undefined,
      combo: comboById(l.combo ? String(l.combo) : undefined)?.id,
    });
  }
  // Combo packs: lines of a pack that is complete in this cart get the pack discount; any other pack tag is dropped.
  const packed = pricedLines(lines.map((l, i) => ({ ...l, unit: live[input[i].plan] })));
  return { lines: lines.map((l, i) => ({ ...l, price: packed[i].price, combo: packed[i].combo })) };
}

export async function discountRate(code: string): Promise<number> {
  const c = code.trim().toUpperCase();
  if (!c) return 0;
  const sql = await db();
  const [d] = await sql`select rate from discounts where code = ${c} and active and (max_uses is null or uses < max_uses)`;
  return d ? Number(d.rate) : 0;
}

export async function createOrder(mobile: string, input: LineInput[], discountCode: string, opts: { invoice?: LegalInfo | null } = {}) {
  // Prices follow the live Tether rate: refuse to price an order while no recent rate is known.
  if (!(await rateIsFresh())) return { error: "rate_unavailable" };
  await loadCatalog();
  const priced = priceLines(input, await livePrices(input));
  if ("error" in priced) return priced;
  const out = await firstOutOfStock(priced.lines);
  if (out >= 0) return { error: "out_of_stock", index: out };
  const sql = await db();
  const code = discountCode.trim().toUpperCase();
  const rate = await discountRate(code);
  const subtotal = priced.lines.reduce((s, l) => s + l.price, 0);
  // Discount codes don't stack on combo packs: those lines already carry the pack discount.
  const discount = Math.round((priced.lines.reduce((s, l) => s + (l.combo ? 0 : l.price), 0) * rate) / 1000) * 1000;
  const total = subtotal - discount;
  let orderCode = "";
  await sql.begin(async (tx) => {
    for (let tries = 0; ; tries++) {
      orderCode = `AD-${randomInt(100000, 1000000)}`;
      const r = await tx`
        insert into orders (code, mobile, status, subtotal, discount, total, discount_code, invoice)
        values (${orderCode}, ${mobile}, 'pending', ${subtotal}, ${discount}, ${total}, ${rate ? code : null},
          ${opts.invoice ? sql.json(opts.invoice) : null})
        on conflict do nothing returning code`;
      if (r.length) break;
      if (tries > 5) throw new Error("could not allocate order code");
    }
    for (const [i, l] of priced.lines.entries()) {
      await tx`insert into order_lines (order_code, idx, product_id, plan, delivery, price, email, username, seats, ip, combo)
        values (${orderCode}, ${i}, ${l.id}, ${l.plan}, ${l.type}, ${l.price}, ${l.email ?? null}, ${l.username ?? null},
          ${l.seats ?? 1}, ${l.ip ?? null}, ${l.combo ?? null})`;
    }
    const email = priced.lines.find((l) => l.email)?.email;
    if (email) await tx`update users set email = ${email} where mobile = ${mobile} and email = ''`;
  });
  return { code: orderCode, total };
}

/** Today's price of every live virtual number in the cart (missing = out of stock or 5sim not connected). */
async function livePrices(input: LineInput[]): Promise<Record<string, number>> {
  const plans = [...new Set((Array.isArray(input) ? input : []).map((l) => String(l?.plan ?? "")).filter((x) => livePlan(x)))];
  if (!plans.length || !fivesimConfigured()) return {};
  const out: Record<string, number> = {};
  await Promise.all(plans.map(async (plan) => {
    const price = await livePrice(plan).catch((e) => { console.error(e); return null; });
    if (price) out[plan] = price;
  }));
  return out;
}

export type { PayMethod };
export const asMethod = (m: unknown): PayMethod => (m === "crypto" ? m : "card");

/** Where the customer pays: the card-to-card page, or the NOWPayments invoice. A free order is marked paid at once. */
export async function payOrder(code: string, mobile: string, method: PayMethod = "card"): Promise<{ url: string } | { error: string }> {
  const sql = await db();
  const [o] = await sql`select status, total from orders where code = ${code} and mobile = ${mobile}`;
  if (!o) return { error: "not_found" };
  if (o.status !== "pending" && o.status !== "canceled") return { url: `/orders/${code}` };
  if (Number(o.total) === 0) { await markPaid(code, "FREE"); return { url: `/orders/${code}` }; }
  if (method === "crypto") {
    if (!cryptoConfigured()) return { error: "crypto_unavailable" };
    const p = await startCrypto(code, Number(o.total));
    await sql`update orders set authority = ${p.authority}, status = 'pending', pay_method = 'crypto' where code = ${code}`;
    return { url: p.url };
  }
  if (!cardInfo()) return { error: "card_unavailable" };
  await sql`update orders set authority = ${"C2C-" + code}, status = 'pending', pay_method = 'card' where code = ${code}`;
  return { url: `/orders/${code}/pay` };
}

export type TransferInput = { last4: string; ref: string; time: string };
/** Card-to-card: the customer reports the transfer (last 4 digits of their card, tracking number, time). An admin checks
 *  the bank account and confirms it; nothing is delivered before that. */
export async function submitTransfer(code: string, mobile: string, t: Partial<TransferInput>) {
  // Persian and Arabic digits are accepted as typed.
  const en = (v: unknown) => String(v ?? "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const last4 = en(t.last4).replace(/\D/g, "");
  const ref = en(t.ref).replace(/[^\dA-Za-z-]/g, "").slice(0, 40);
  const time = en(t.time).trim().slice(0, 40);
  if (!/^\d{4}$/.test(last4)) return { error: "bad_last4" as const };
  if (ref.length < 4) return { error: "bad_ref" as const };
  const sql = await db();
  const r = await sql`update orders set status = 'review',
      transfer = ${sql.json({ last4, ref, time, at: new Date().toISOString() })}
    where code = ${code} and mobile = ${mobile} and pay_method = 'card' and status in ('pending', 'canceled') returning code`;
  return r.length ? { ok: true as const } : { error: "not_pending" as const };
}

/** Admin: the money arrived (mark paid and deliver) or it did not (back to waiting for payment, with a note). */
export async function reviewTransfer(code: string, ok: boolean, reason = "") {
  const sql = await db();
  const [o] = await sql`select status, transfer from orders where code = ${code} and pay_method = 'card'`;
  if (!o || o.status !== "review") return false;
  if (ok) { await markPaid(code, `C2C-${o.transfer?.ref ?? ""}`, o.transfer?.last4 ? `****${o.transfer.last4}` : undefined); return true; }
  await sql`update orders set status = 'pending', transfer = ${sql.json({ ...(o.transfer ?? {}), rejected: reason.slice(0, 300) || "واریز پیدا نشد", rejectedAt: new Date().toISOString() })}
    where code = ${code} and status = 'review'`;
  return true;
}

async function markPaid(code: string, refId: string, cardPan?: string) {
  const sql = await db();
  const r = await sql`update orders set status = 'paid', paid_at = now(), ref_id = ${refId}, card_pan = ${cardPan ?? null}
    where code = ${code} and status in ('pending', 'canceled', 'review') returning discount_code`;
  if (!r.length) return;
  if (r[0].discount_code) await sql`update discounts set uses = uses + 1 where code = ${r[0].discount_code}`;
  await fulfilInstant(sql, code);
}

/** Hands out gift codes from stock for every paid line that is waiting for one. Completes orders that need nothing else. */
export async function fulfilInstant(sql: Sql, onlyOrder?: string) {
  const waiting = await sql`
    select l.id, l.product_id, l.plan, l.order_code, l.seats from order_lines l join orders o on o.code = l.order_code
    where o.status in ('paid', 'activating') and l.delivery = 'code' and l.secret is null
      ${onlyOrder ? sql`and o.code = ${onlyOrder}` : sql``}
    order by o.paid_at, l.idx`;
  const touched = new Set<string>(onlyOrder ? [onlyOrder] : []);
  for (const l of waiting) {
    // One code per unit: a group line gets one per seat, a wholesale line one per account bought.
    const need = Math.max(1, Number(l.seats ?? 1));
    await sql.begin(async (tx) => {
      const cs = await tx`select id, code from gift_codes where product_id = ${l.product_id} and plan = ${l.plan} and line_id is null
        order by id limit ${need} for update skip locked`;
      if (cs.length < need) return;
      await tx`update gift_codes set line_id = ${l.id}, used_at = now() where id in ${tx(cs.map((c) => c.id))}`;
      await tx`update order_lines set secret = ${cs.map((c) => c.code).join("\n")}, delivered_at = now() where id = ${l.id}`;
      touched.add(l.order_code);
    });
    if (touched.has(l.order_code) && (await sql`select 1 from order_lines where id = ${l.id} and secret is not null`).length) continue;
    // Our own stock can't cover the line: buy the codes from the supplier, if this product/plan is connected to one.
    const codes = await supplyLine(l.id, l.product_id, l.plan, need);
    if (codes?.length) {
      const r = await sql`update order_lines set secret = ${codes.join("\n")}, delivered_at = now() where id = ${l.id} and secret is null returning id`;
      if (r.length) touched.add(l.order_code);
    }
  }
  // Live virtual numbers: buy one from 5sim for every paid line that has none yet.
  const numbers = await sql`
    select l.id, l.plan, l.price, l.order_code from order_lines l join orders o on o.code = l.order_code
    where o.status in ('paid', 'activating') and l.delivery = 'number' and l.num is null and l.plan like '5s:%'
      ${onlyOrder ? sql`and o.code = ${onlyOrder}` : sql``}
    order by o.paid_at, l.idx`;
  for (const l of numbers) await supplyNumber(l.id, l.plan, Number(l.price));
  for (const code of touched) await completeIfDelivered(sql, code);
}

/** An order whose every line is an instant line that has been delivered becomes active on its own. */
async function completeIfDelivered(sql: Sql, code: string) {
  const lines = await sql`select delivery, plan, secret, num from order_lines where order_code = ${code}`;
  // A live number is delivered once its verification code has arrived.
  const done = lines.every((l) => (l.delivery === "code" || l.delivery === "number") && l.secret
    && (!livePlan(l.plan) || ((l.num as NumRecord | null)?.codes ?? []).length > 0));
  if (!done) return;
  await sql`update orders set status = 'active', activated_at = now() where code = ${code} and status in ('paid', 'activating')`;
}

export async function loadOrders(where: { mobile?: string; code?: string; status?: string; q?: string; limit?: number }): Promise<Order[]> {
  const sql = await db();
  const q = where.q?.trim();
  const rows = await sql`
    select * from orders where true
      ${where.mobile ? sql`and mobile = ${where.mobile}` : sql``}
      ${where.code ? sql`and code = ${where.code}` : sql``}
      ${where.status ? (where.status === "open" ? sql`and status in ('paid', 'activating')` : sql`and status = ${where.status}`) : sql``}
      ${q ? sql`and (code ilike ${"%" + q + "%"} or mobile like ${"%" + q.replace(/\D/g, "") + "%"})` : sql``}
    order by created_at desc limit ${where.limit ?? 200}`;
  if (!rows.length) return [];
  const lines = await sql`select * from order_lines where order_code in ${sql(rows.map((r) => r.code))} order by idx`;
  return rows.map((o) => ({
    code: o.code, mobile: o.mobile, status: o.status as OrderStatus,
    createdAt: ms(o.created_at)!, paidAt: ms(o.paid_at), activatedAt: ms(o.activated_at),
    subtotal: Number(o.subtotal), discount: Number(o.discount), total: Number(o.total),
    refId: o.ref_id ?? undefined, adminNote: o.admin_note, payMethod: o.pay_method,
    transfer: o.transfer ?? null,
    invoice: o.invoice ?? null, taxId: o.tax_id || undefined,
    lines: lines.filter((l) => l.order_code === o.code).map((l) => ({
      lineId: l.id, id: l.product_id, plan: l.plan, type: l.delivery as DeliveryType, price: Number(l.price),
      email: l.email ?? undefined, username: l.username ?? undefined,
      seats: Number(l.seats ?? 1), ip: l.ip ?? undefined, secret: l.secret ?? undefined, deliveredAt: ms(l.delivered_at),
      supplyRef: l.supply_ref ?? undefined, combo: l.combo ?? undefined,
      number: livePlan(l.plan) ? publicNumber(l.num as NumRecord | null) ?? { status: "BUYING", codes: [], tries: 0 } : undefined,
    })),
  }));
}

/** Customers only see a line's secret (gift code, number, login) once it has been delivered and paid for. */
export const forCustomer = (o: Order): Order => ({
  ...o, adminNote: undefined,
  lines: o.lines.map((l) => {
    const show = o.status === "paid" || o.status === "activating" || o.status === "active";
    return { ...l, supplyRef: undefined, secret: show ? l.secret : undefined, number: show ? l.number : undefined };
  }),
});

/**
 * Customer actions on a live virtual number line: refresh (fetch new SMS), cancel (no code yet), retry (new number after
 * one that got no code), done (close it after the code arrived). Returns the line's number state.
 */
export async function numberAction(code: string, mobile: string | null, lineId: number, action: "refresh" | "cancel" | "retry" | "done") {
  const sql = await db();
  const [l] = await sql`select l.id, l.plan, l.price, o.status from order_lines l join orders o on o.code = l.order_code
    where l.id = ${lineId} and o.code = ${code} ${mobile ? sql`and o.mobile = ${mobile}` : sql``}`;
  if (!l || !livePlan(l.plan)) return { error: "not_found" as const };
  if (!["paid", "activating", "active"].includes(l.status)) return { error: "not_paid" as const };
  let n: NumRecord | null;
  if (action === "cancel") n = await cancelNumber(l.id);
  else if (action === "retry") {
    n = await refreshNumber(l.id);
    if (publicNumber(n)?.canRetry) await supplyNumber(l.id, l.plan, Number(l.price), true);
    n = await refreshNumber(l.id);
  } else if (action === "done") { await finishNumber(l.id); n = await refreshNumber(l.id); }
  else {
    // A paid line that has no number yet (e.g. 5sim was busy right after payment) gets one now.
    if (!(await sql`select 1 from order_lines where id = ${l.id} and num is not null`).length) await supplyNumber(l.id, l.plan, Number(l.price));
    n = await refreshNumber(l.id);
  }
  if (n?.codes?.length) await completeIfDelivered(sql, code);
  return { number: publicNumber(n) };
}

// ----- Admin actions -----
export async function adminUpdateOrder(code: string, patch: { status?: OrderStatus; note?: string; secrets?: Record<string, string>; taxId?: string }) {
  const sql = await db();
  const [o] = await sql`select status from orders where code = ${code}`;
  if (!o) return false;
  for (const [lineId, secret] of Object.entries(patch.secrets ?? {})) {
    const s = secret.trim();
    await sql`update order_lines set secret = ${s || null}, delivered_at = ${s ? sql`now()` : null}
      where id = ${Number(lineId)} and order_code = ${code}`;
  }
  if (patch.note !== undefined) await sql`update orders set admin_note = ${patch.note} where code = ${code}`;
  if (patch.taxId !== undefined) await sql`update orders set tax_id = ${String(patch.taxId).trim().slice(0, 40)} where code = ${code}`;
  // Only paid orders move on to delivery or a refund; only unpaid ones can be canceled.
  const paid = ["paid", "activating", "active"].includes(o.status);
  const allowed = patch.status === "canceled" ? ["pending", "review"].includes(o.status) : paid;
  if (patch.status && patch.status !== o.status && allowed) {
    if (patch.status === "active") {
      await sql`update orders set status = 'active', activated_at = coalesce(activated_at, now()) where code = ${code}`;
      await sql`update order_lines set delivered_at = coalesce(delivered_at, now()) where order_code = ${code}`;
    } else {
      await sql`update orders set status = ${patch.status} where code = ${code}`;
    }
  }
  return true;
}

export async function stockSummary() {
  const sql = await db();
  const rows = await sql`select product_id, plan, count(*) filter (where line_id is null)::int as free, count(*)::int as total
    from gift_codes group by product_id, plan`;
  const waiting = await sql`select l.product_id, l.plan, count(*)::int as n from order_lines l join orders o on o.code = l.order_code
    where o.status in ('paid', 'activating') and l.delivery = 'code' and l.secret is null group by l.product_id, l.plan`;
  return PRODUCTS.filter((p) => Object.values(p.plans).some((o) => o?.code)).flatMap((p) =>
    Object.keys(p.plans).filter((k) => p.plans[k]?.code).map((plan) => {
      const r = rows.find((x) => x.product_id === p.id && x.plan === plan);
      const w = waiting.find((x) => x.product_id === p.id && x.plan === plan);
      return { productId: p.id, plan, free: r?.free ?? 0, total: r?.total ?? 0, waiting: w?.n ?? 0 };
    }));
}

export async function addStock(productId: string, plan: string, codes: string[]) {
  const p = productById(productId);
  if (!p?.plans[plan]?.code) return { error: "bad_item" as const };
  const clean = [...new Set(codes.map((c) => c.trim()).filter((c) => c.length >= 4 && c.length <= 500))];
  if (!clean.length) return { added: 0, duplicates: 0 };
  const sql = await db();
  const r = await sql`insert into gift_codes ${sql(clean.map((code) => ({ product_id: productId, plan, code })))} on conflict (code) do nothing returning id`;
  await fulfilInstant(sql);
  return { added: r.length, duplicates: clean.length - r.length };
}

/** NOWPayments callback (signature already checked): marks the order paid or canceled. */
export async function completeCrypto(orderCode: string, status: string, paymentId: string) {
  const sql = await db();
  const [o] = await sql`select code, status, authority from orders where code = ${orderCode}`;
  if (!o || !String(o.authority ?? "").startsWith("NP-")) return;
  if (status === "finished" || status === "confirmed") await markPaid(o.code, `NP-${paymentId}`, "crypto");
  else if ((status === "failed" || status === "expired") && o.status === "pending") await sql`update orders set status = 'canceled' where code = ${o.code}`;
}
