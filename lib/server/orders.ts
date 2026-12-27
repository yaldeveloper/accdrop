import { randomInt } from "node:crypto";
import { DELIVERY, STATIC_IP, codeBase, maxUnits, linePrice, productById, PRODUCTS, sellable, type DeliveryType, validOwn } from "@/lib/catalog";
import { loadCatalog } from "./catalog";
import { RESELLER_RATE, cancelable, normalizeUsername, validUsername, type Order, type OrderLine, type OrderStatus } from "@/lib/account";
import { db } from "./db";
import { cardInfo } from "./card";
import { cryptoConfigured, startCrypto } from "./crypto";
import { type LegalInfo, type PayMethod } from "@/lib/billing";
import { supplyLine } from "./supplier";
import { orderAlert } from "./alerts";
import { createTicket } from "./tickets";
import { grantReferrals } from "./referral";

/** Tells the customer on Telegram, if they use the shop bot (loaded lazily: the bot imports this file). */
const notify = (code: string) => { void import("./bot/notify").then((m) => m.notifyOrder(code)).catch(() => {}); };

type Sql = Awaited<ReturnType<typeof db>>;
const ms = (d: Date | null) => (d ? new Date(d).getTime() : null);

export type LineInput = { id: string; plan: string; type: DeliveryType; email?: string; username?: string; seats?: number; ip?: string };

/** Validates the cart and prices it from the catalog. Prices sent by the browser are ignored. */
export function priceLines(input: LineInput[]): { lines: OrderLine[] } | { error: string; index?: number } {
  if (!Array.isArray(input) || !input.length || input.length > 10) return { error: "bad_cart" };
  const lines: OrderLine[] = [];
  for (const [i, l] of input.entries()) {
    const p = PRODUCTS.find((x) => x.id === l?.id);
    if (!p || p.hidden || typeof l.type !== "string" || !Object.hasOwn(DELIVERY, l.type) || !sellable(p, l)) return { error: "bad_item", index: i };
    const seats = maxUnits(p) > 1 ? Math.trunc(Number(l.seats ?? 1)) : 1;
    if (!(seats >= 1 && seats <= maxUnits(p))) return { error: "bad_item", index: i };
    const ip = l.ip ? String(l.ip) : undefined;
    if (ip && (!p.ip || !STATIC_IP.countries[ip])) return { error: "bad_item", index: i };
    const need = DELIVERY[l.type].input;
    if (need === "email" && !validOwn(p, l.email ?? "")) return { error: "bad_email", index: i };
    if (need === "username" && !validUsername(l.username ?? "")) return { error: "bad_username", index: i };
    lines.push({
      id: p.id, plan: l.plan, type: l.type, seats, ip,
      price: linePrice({ id: p.id, plan: l.plan, type: l.type, seats, ip }),
      // An email is stored in lower case; a product's own field («email password», an Organization ID) exactly as typed.
      email: need === "email" ? (p.ask ? l.email!.trim() : l.email!.trim().toLowerCase()) : undefined,
      username: need === "username" ? normalizeUsername(l.username!) : undefined,
    });
  }
  return { lines };
}

/** Hours a card order may wait for its receipt. After that it is canceled: its Toman price was fixed at the Tether rate
 *  of the moment it was placed, and the supplier's price or stock may have moved since. */
export const PAY_HOURS = Math.max(1, Number(process.env.ORDER_PAY_HOURS) || 24);

/** Cancels card orders that never got a receipt within PAY_HOURS. A rejected receipt keeps the order open, so the
 *  customer can send the right one. */
export async function expireUnpaid(sql?: Sql) {
  sql ??= await db();
  await sql`update orders set status = 'canceled', admin_note = case when admin_note = '' then 'منقضی شد: رسیدی ثبت نشد' else admin_note end
    where status = 'pending' and pay_method = 'card' and transfer is null and created_at < now() - make_interval(hours => ${PAY_HOURS})`;
}

/** The discount of a code that is active and has uses left. Orders still open with the code (waiting for payment or for
 *  the receipt to be checked) hold a use, so a one-time code can't go on several orders at once. */
export async function discountRate(code: string): Promise<number> {
  const c = code.trim().toUpperCase();
  if (!c) return 0;
  const sql = await db();
  await expireUnpaid(sql);
  const [d] = await sql`select rate from discounts d where code = ${c} and active and (max_uses is null or uses
    + (select count(*) from orders o where o.discount_code = d.code and o.status in ('pending', 'review'))::int < max_uses)`;
  return d ? Number(d.rate) : 0;
}

/** True for a reseller the admin approved. */
export async function isPartner(mobile: string) {
  const sql = await db();
  return (await sql`select 1 from resellers where mobile = ${mobile} and status = 'approved'`).length > 0;
}

/** An unpaid order for exactly these lines that this customer placed in the last two minutes. */
async function sameRecentOrder(sql: Sql, mobile: string, lines: OrderLine[], total: number) {
  const sig = (id: string, plan: string, type: string, target: string, seats: number, ip: string) => [id, plan, type, target, seats, ip].join("|");
  const want = lines.map((l) => sig(l.id, l.plan, l.type, l.email ?? l.username ?? "", l.seats ?? 1, l.ip ?? "")).join("\n");
  const rows = await sql`select o.code, l.product_id, l.plan, l.delivery, l.email, l.username, l.seats, l.ip from orders o
    join order_lines l on l.order_code = o.code
    where o.mobile = ${mobile} and o.status = 'pending' and o.total + o.credit = ${total} and o.created_at > now() - interval '2 minutes'
    order by o.created_at desc, l.idx`;
  const byCode = new Map<string, string[]>();
  for (const r of rows) byCode.set(r.code, [...(byCode.get(r.code) ?? []), sig(r.product_id, r.plan, r.delivery, r.email ?? r.username ?? "", Number(r.seats ?? 1), r.ip ?? "")]);
  return [...byCode].find(([, v]) => v.join("\n") === want)?.[0];
}

/** `expect` is the total the customer saw before store credit. With `useCredit`, the account's spendable credit pays as much
 *  of the order as it covers; the returned total is what is left to pay (0 when credit covers it all). */
export async function createOrder(mobile: string, input: LineInput[], discountCode: string, opts: { invoice?: LegalInfo | null; expect?: number; useCredit?: boolean } = {}):
  Promise<{ code: string; total: number } | { error: string; index?: number } | { error: string; prices: number[]; rate: number }> {
  await loadCatalog(false, { live: true });
  const priced = priceLines(input);
  if ("error" in priced) return priced;
  // Every product stays on sale: a line the supplier can't cover right now is delivered by hand after payment.
  const sql = await db();
  const entered = discountCode.trim().toUpperCase();
  let rate = await discountRate(entered);
  let code = rate ? entered : null;
  // An approved reseller pays the partner price; a discount code is used instead only when it takes off more.
  if (RESELLER_RATE > rate && await isPartner(mobile)) { rate = RESELLER_RATE; code = null; }
  const subtotal = priced.lines.reduce((s, l) => s + l.price, 0);
  // Lines on a flash deal already carry their discount: a code or the partner rate applies to the rest of the cart.
  const discount = Math.round((codeBase(priced.lines) * rate) / 1000) * 1000;
  const total = subtotal - discount;
  // The price moved between opening checkout and this request: nothing is ordered until the customer sees the new one.
  if (opts.expect !== undefined && opts.expect !== total) return { error: "price_changed", prices: priced.lines.map((l) => l.price), rate };
  // The same order sent twice (a second tap, or a retry after a lost answer) opens the first one again.
  const again = await sameRecentOrder(sql, mobile, priced.lines, total);
  if (again) return { code: again, total };
  let orderCode = "", credit = 0;
  await sql.begin(async (tx) => {
    if (opts.useCredit && total > 0) {
      // One order at a time per account takes credit, so the same credit can't pay two orders placed together.
      await tx`select pg_advisory_xact_lock(hashtext(${"credit:" + mobile}))`;
      const [b] = await tx`select
        coalesce((select sum(amount) from credit_entries where mobile = ${mobile}), 0)::bigint
        - coalesce((select sum(credit) from orders where mobile = ${mobile} and status not in ('canceled', 'refunded')), 0)::bigint as b`;
      credit = Math.max(0, Math.min(total, Number(b?.b ?? 0)));
    }
    for (let tries = 0; ; tries++) {
      orderCode = `AD-${randomInt(100000, 1000000)}`;
      const r = await tx`
        insert into orders (code, mobile, status, subtotal, discount, total, credit, discount_code, invoice)
        values (${orderCode}, ${mobile}, 'pending', ${subtotal}, ${discount}, ${total - credit}, ${credit}, ${code},
          ${opts.invoice ? sql.json(opts.invoice) : null})
        on conflict do nothing returning code`;
      if (r.length) break;
      if (tries > 5) throw new Error("could not allocate order code");
    }
    for (const [i, l] of priced.lines.entries()) {
      await tx`insert into order_lines (order_code, idx, product_id, plan, delivery, price, email, username, seats, ip)
        values (${orderCode}, ${i}, ${l.id}, ${l.plan}, ${l.type}, ${l.price}, ${l.email ?? null}, ${l.username ?? null},
          ${l.seats ?? 1}, ${l.ip ?? null})`;
    }
    // Only a plain email goes to the profile, never a product's own field (it may hold a password).
    const email = priced.lines.find((l) => l.email && !productById(l.id).ask)?.email;
    if (email) await tx`update users set email = ${email} where mobile = ${mobile} and email = ''`;
  });
  return { code: orderCode, total: total - credit };
}

export type { PayMethod };
export const asMethod = (m: unknown): PayMethod => (m === "crypto" ? m : "card");

/** Where the customer pays: the card-to-card page, or the NOWPayments invoice. A free order is marked paid at once. */
export async function payOrder(code: string, mobile: string, method: PayMethod = "card"): Promise<{ url: string } | { error: string }> {
  const sql = await db();
  await expireUnpaid(sql);
  const [o] = await sql`select status, total from orders where code = ${code} and mobile = ${mobile}`;
  if (!o) return { error: "not_found" };
  // A canceled order (expired, or canceled by the admin) is not paid any more: its price is old. Order again.
  if (o.status === "canceled") return { error: "expired" };
  if (o.status !== "pending") return { url: `/orders/${code}` };
  if (Number(o.total) === 0) {
    await sql`update orders set pay_method = 'credit' where code = ${code} and credit > 0`;
    await markPaid(code, "FREE");
    return { url: `/orders/${code}` };
  }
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

export type TransferInput = { receipt: string; ref: string };
const RECEIPT_MAX = 900_000;
/** A receipt picture sent as a data URL (the page shrinks it first). Only real jpeg, png and webp files are kept. */
function parseReceipt(v: unknown): { mime: string; data: Buffer } | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof v === "string" ? v : "");
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  if (data.length < 200 || data.length > RECEIPT_MAX) return null;
  const ok = m[1] === "image/jpeg" ? data[0] === 0xff && data[1] === 0xd8 : m[1] === "image/png" ? data.subarray(1, 4).toString() === "PNG" : data.subarray(0, 4).toString() === "RIFF" && data.subarray(8, 12).toString() === "WEBP";
  return ok ? { mime: m[1], data } : null;
}
/** Card-to-card: the customer sends the receipt (a picture and/or the tracking number from the bank). An admin checks the
 *  bank account and confirms it; nothing is delivered before that. */
export async function submitTransfer(code: string, mobile: string, t: Partial<TransferInput>) {
  // Persian and Arabic digits are accepted as typed.
  const en = (v: unknown) => String(v ?? "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const ref = en(t.ref).replace(/[^\dA-Za-z-]/g, "").slice(0, 40);
  const receipt = t.receipt ? parseReceipt(t.receipt) : null;
  if (t.receipt && !receipt) return { error: "bad_receipt" as const };
  if (!receipt && ref.length < 4) return { error: "no_receipt" as const };
  const sql = await db();
  await expireUnpaid(sql);
  const res = await sql.begin(async (tx) => {
    const r = await tx`update orders set status = 'review',
        transfer = ${tx.json({ ...(ref ? { ref } : {}), receipt: !!receipt, at: new Date().toISOString() })}
      where code = ${code} and mobile = ${mobile} and pay_method = 'card' and status = 'pending' returning code, total`;
    if (!r.length) return { error: "not_pending" as const };
    if (receipt) await tx`insert into order_receipts (order_code, mime, data) values (${code}, ${receipt.mime}, ${receipt.data})
      on conflict (order_code) do update set mime = excluded.mime, data = excluded.data, created_at = now()`;
    else await tx`delete from order_receipts where order_code = ${code}`;
    return { ok: true as const, total: Number(r[0].total) };
  });
  if ("ok" in res) orderAlert("💳 اک‌دراپ: رسید کارت‌به‌کارت برای بررسی", code, [
    `مبلغ: ${Number(res.total ?? 0).toLocaleString("en-US")} تومان`,
    ref ? `شماره پیگیری: ${ref}` : "", receipt ? "تصویر رسید پیوست شده" : "",
    "واریز را در حساب بانکی چک کن و در پنل تأیید یا رد کن.",
  ].filter(Boolean));
  if ("ok" in res) notify(code);
  return res;
}

/** The receipt picture of an order, for the admin. */
export async function loadReceipt(code: string) {
  const sql = await db();
  const [r] = await sql`select mime, data from order_receipts where order_code = ${code}`;
  return r ? { mime: String(r.mime), data: r.data as Buffer } : null;
}

/** Admin: the money arrived (mark paid and deliver) or it did not (back to waiting for payment, with a note). */
export async function reviewTransfer(code: string, ok: boolean, reason = "") {
  const sql = await db();
  const [o] = await sql`select status, transfer from orders where code = ${code} and pay_method = 'card'`;
  if (!o || o.status !== "review") return false;
  if (ok) { await markPaid(code, `C2C-${o.transfer?.ref ?? code}`, o.transfer?.last4 ? `****${o.transfer.last4}` : undefined); return true; }
  await sql`update orders set status = 'pending', transfer = ${sql.json({ ...(o.transfer ?? {}), rejected: reason.slice(0, 300) || "واریز پیدا نشد", rejectedAt: new Date().toISOString() })}
    where code = ${code} and status = 'review'`;
  notify(code);
  return true;
}

async function markPaid(code: string, refId: string, cardPan?: string) {
  const sql = await db();
  const r = await sql`update orders set status = 'paid', paid_at = now(), ref_id = ${refId}, card_pan = ${cardPan ?? null}
    where code = ${code} and status in ('pending', 'canceled', 'review') returning discount_code`;
  if (!r.length) return;
  if (r[0].discount_code) await sql`update discounts set uses = uses + 1 where code = ${r[0].discount_code}`;
  await fulfilInstant(sql, code);
  notify(code);
}

/** Hands out gift codes from stock for every paid line that is waiting for one. Completes orders that need nothing else. */
export async function fulfilInstant(sql: Sql, onlyOrder?: string) {
  const waiting = await sql`
    select l.id, l.product_id, l.plan, l.order_code, l.seats from order_lines l join orders o on o.code = l.order_code
    where o.status in ('paid', 'activating') and l.delivery = 'code' and l.secret is null and o.cancel_requested_at is null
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
    const [before] = await sql`select supply_ref from order_lines where id = ${l.id}`;
    const codes = await supplyLine(l.id, l.product_id, l.plan, need);
    if (codes?.length) {
      const r = await sql`update order_lines set secret = ${codes.join("\n")}, delivered_at = now() where id = ${l.id} and secret is null returning id`;
      if (r.length) touched.add(l.order_code);
    } else {
      // The supplier refused or failed: the line now waits for the admin. Alert once, when the error first appears.
      const [after] = await sql`select supply_ref from order_lines where id = ${l.id}`;
      const err = String(after?.supply_ref ?? "");
      if (err.includes("ERR") && err !== String(before?.supply_ref ?? "")) orderAlert("🚨 اک‌دراپ: خرید خودکار از تأمین‌کننده نشد", l.order_code, [
        `محصول: ${l.product_id} (${l.plan})، تعداد ${need}`, `خطا: ${err.slice(0, 300)}`,
        "مشتری پول داده و منتظر است: کد را دستی تحویل بده یا مشکل تأمین‌کننده را رفع کن.",
      ]);
    }
  }
  for (const code of touched) { await completeIfDelivered(sql, code); if (code !== onlyOrder) notify(code); }
}

/**
 * The customer cancels an order that is paid (or whose receipt is waiting for review) and has nothing delivered, as the
 * guarantee page promises: automatic delivery stops at once, a ticket opens for the refund and the admin is alerted.
 * The admin then refunds it (status «refunded») or, if the customer changes their mind, delivers by hand.
 */
export async function requestCancel(code: string, mobile: string, reason: string) {
  const sql = await db();
  const [o] = await loadOrders({ code, mobile });
  if (!o) return { error: "not_found" as const };
  if (!cancelable(o)) return { error: o.cancelRequestedAt ? "already" as const : "not_cancelable" as const };
  const r = await sql`update orders set cancel_requested_at = now() where code = ${code} and mobile = ${mobile} and cancel_requested_at is null
    and status in ('review', 'paid', 'activating')
    and not exists (select 1 from order_lines l where l.order_code = orders.code and (l.secret is not null or l.delivered_at is not null))
    returning code`;
  if (!r.length) return { error: "not_cancelable" as const };
  const why = reason.trim().slice(0, 300);
  const t = await createTicket(mobile, {
    topic: "order", orderCode: code, subject: "انصراف و بازگشت وجه",
    body: [`سفارش ${code} را قبل از تحویل لغو کردم و بازگشت کامل مبلغ (${o.total.toLocaleString("en-US")} تومان) را می‌خواهم.`,
      why ? `دلیل: ${why}` : "", "شماره کارت یا شبای مقصد بازگشت وجه را در پاسخ همین تیکت می‌نویسم."].filter(Boolean).join("\n"),
  });
  orderAlert("↩️ اک‌دراپ: مشتری قبل از تحویل انصراف داد", code, [
    `مبلغ: ${o.total.toLocaleString("en-US")} تومان • وضعیت: ${o.status}`, why ? `دلیل: ${why}` : "",
    "تحویل خودکار این سفارش متوقف شد. مبلغ را برگردان و در پنل «بازگشت وجه» بزن.",
  ].filter(Boolean));
  return { ok: true as const, ticket: "id" in t ? t.id : null };
}

/** Run by the scheduled sync: tries again every paid line still waiting for its automatic delivery (a supplier that was
 *  out of stock, unreachable or short of balance a moment ago), and alerts the admin once about each line that has
 *  waited more than LATE_MINUTES since payment (a supplier error was already alerted when it happened). Also cancels
 *  card orders left unpaid past PAY_HOURS. */
const LATE_MINUTES = 15;
export async function retryWaitingLines() {
  const sql = await db();
  await expireUnpaid(sql);
  await fulfilInstant(sql);
  await grantReferrals(sql).catch((e) => console.error("grant referrals", e));
  const late = await sql`
    update order_lines l set late_alerted_at = now() from orders o
    where o.code = l.order_code and o.status in ('paid', 'activating') and l.delivery = 'code' and l.secret is null
      and l.late_alerted_at is null and o.cancel_requested_at is null and coalesce(l.supply_ref, '') not like '%ERR%' and o.paid_at < now() - make_interval(mins => ${LATE_MINUTES})
    returning l.order_code, l.product_id, l.plan, l.supply_ref`;
  for (const l of late) orderAlert("⏳ اک‌دراپ: سفارش پرداخت‌شده هنوز تحویل نشده", l.order_code, [
    `محصول: ${l.product_id} (${l.plan})، بیش از ${LATE_MINUTES} دقیقه از پرداخت گذشته`,
    l.supply_ref ? `وضعیت تأمین‌کننده: ${String(l.supply_ref).slice(0, 300)}` : "هنوز از تأمین‌کننده خریده نشده (موجودی کیف پول یا انبار را چک کن)",
    "کد را دستی تحویل بده یا مشکل تأمین‌کننده را رفع کن.",
  ]);
  return late.length;
}

/** An order whose every line is an instant line that has been delivered becomes active on its own. */
async function completeIfDelivered(sql: Sql, code: string) {
  const lines = await sql`select delivery, secret from order_lines where order_code = ${code}`;
  const done = lines.every((l) => l.delivery === "code" && l.secret);
  if (!done) return;
  await sql`update orders set status = 'active', activated_at = now() where code = ${code} and status in ('paid', 'activating')`;
  await grantReferrals(sql).catch((e) => console.error("grant referrals", e));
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
    subtotal: Number(o.subtotal), discount: Number(o.discount), total: Number(o.total), credit: Number(o.credit ?? 0),
    refId: o.ref_id ?? undefined, adminNote: o.admin_note, payMethod: o.pay_method,
    transfer: o.transfer ?? null,
    invoice: o.invoice ?? null, taxId: o.tax_id || undefined, cancelRequestedAt: ms(o.cancel_requested_at),
    lines: lines.filter((l) => l.order_code === o.code).map((l) => ({
      lineId: l.id, id: l.product_id, plan: l.plan, type: l.delivery as DeliveryType, price: Number(l.price),
      email: l.email ?? undefined, username: l.username ?? undefined,
      seats: Number(l.seats ?? 1), ip: l.ip ?? undefined, secret: l.secret ?? undefined, deliveredAt: ms(l.delivered_at),
      supplyRef: l.supply_ref ?? undefined,
    })),
  }));
}

/** Customers only see a line's secret (gift code, login) once it has been delivered and paid for. */
export const forCustomer = (o: Order): Order => ({
  ...o, adminNote: undefined,
  lines: o.lines.map((l) => {
    const show = o.status === "paid" || o.status === "activating" || o.status === "active";
    return { ...l, supplyRef: undefined, secret: show ? l.secret : undefined };
  }),
});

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
      await grantReferrals(sql).catch((e) => console.error("grant referrals", e));
    } else {
      await sql`update orders set status = ${patch.status} where code = ${code}`;
    }
  }
  notify(code);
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
