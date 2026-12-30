// Reseller program on the server: the admin's setting (our profit per unit in dollars, and whether reseller prices apply
// to real orders), each option's reseller price, and the reseller price of a cart. The pricing rule is in lib/reseller.ts.
//
// Setting, in the settings table under 'reseller': { low: 0.5, high: 1, threshold: 2000000, on: true, at, by }. While the
// admin has it off, approved resellers pay the site price and are told their prices will be announced soon.
import type { OrderLine } from "@/lib/account";
import { DEFAULT_RULE, MAX_USD, guaranteedFor, optionKey, partnerLinePrice, partnerUnit, type ResellerReport, type ResellerRule } from "@/lib/reseller";
import { db, dbUrl } from "./db";
import { pricingRows } from "./pricing";

export type ResellerConfig = ResellerRule & { on: boolean; at?: string; by?: string };

const usdOk = (n: number) => n > 0 && n <= MAX_USD;
const sig = (r: ResellerRule) => `${r.low}|${r.high}|${r.threshold}`;

const g = globalThis as unknown as { __acc_rs?: { v: ResellerConfig; t: number }; __acc_rs_units?: { sig: string; v: Map<string, number>; t: number } };

/** The admin's setting, read at most every 20 seconds per server process (at once after a save). */
export async function resellerConfig(): Promise<ResellerConfig> {
  if (g.__acc_rs && Date.now() - g.__acc_rs.t < 20_000) return g.__acc_rs.v;
  let v: ResellerConfig = { ...DEFAULT_RULE, on: true };
  try {
    if (dbUrl()) {
      const sql = await db();
      const [r] = await sql`select value from settings where key = 'reseller'`;
      const x = r?.value ?? {};
      if (r) v = {
        low: usdOk(Number(x.low)) ? Number(x.low) : DEFAULT_RULE.low,
        high: usdOk(Number(x.high)) ? Number(x.high) : DEFAULT_RULE.high,
        threshold: Number(x.threshold) >= 0 ? Number(x.threshold) : DEFAULT_RULE.threshold,
        on: x.on !== false, at: x.at, by: x.by,
      };
    }
  } catch (e) {
    console.error("[reseller] setting not read", (e as Error).message);
    if (g.__acc_rs) return g.__acc_rs.v;
  }
  g.__acc_rs = { v, t: Date.now() };
  return v;
}

export async function saveResellerConfig(c: { low?: unknown; high?: unknown; threshold?: unknown; on?: unknown }, by: string): Promise<ResellerConfig | { error: string }> {
  const low = Math.round(Number(c.low) * 100) / 100, high = Math.round(Number(c.high) * 100) / 100;
  const threshold = Math.round(Number(c.threshold) / 1000) * 1000;
  if (!usdOk(low) || !usdOk(high)) return { error: "bad_amount" };
  if (!(threshold >= 0 && threshold < 1e9)) return { error: "bad_threshold" };
  const v: ResellerConfig = { low, high, threshold, on: c.on === true, at: new Date().toISOString(), by };
  const sql = await db();
  await sql`insert into settings (key, value) values ('reseller', ${sql.json(v)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  g.__acc_rs = { v, t: Date.now() };
  g.__acc_rs_units = undefined;
  return v;
}

/** Each option's reseller unit price under `rule`, by option key, at today's Tether rate. Options with no reseller price
 *  are left out. Kept for a minute: costs follow the Tether rate and the supplier. */
export async function partnerUnits(rule: ResellerRule): Promise<Map<string, number>> {
  const c = g.__acc_rs_units;
  if (c && c.sig === sig(rule) && Date.now() - c.t < 60_000) return c.v;
  const { rows, rate } = await pricingRows();
  const v = new Map<string, number>();
  for (const r of rows) {
    const u = partnerUnit(r.price, r.cost, rule, rate, guaranteedFor(r.productId, r.plan));
    if (u !== null) v.set(r.key, u);
  }
  g.__acc_rs_units = { sig: sig(rule), v, t: Date.now() };
  return v;
}

/** True for a reseller the admin approved. */
export async function isPartner(mobile: string) {
  const sql = await db();
  return (await sql`select 1 from resellers where mobile = ${mobile} and status = 'approved'`).length > 0;
}

/** The reseller prices this customer pays now (option key → unit price), or null when they don't get any: not an approved
 *  reseller, or reseller prices are off. */
export async function pricesFor(mobile: string | null | undefined): Promise<Map<string, number> | null> {
  if (!mobile) return null;
  const cfg = await resellerConfig();
  if (!cfg.on || !(await isPartner(mobile))) return null;
  return partnerUnits(cfg);
}

/** Each line's price for this customer as a reseller, or null when they don't get reseller prices. */
export async function partnerQuote(mobile: string | null | undefined, lines: Pick<OrderLine, "id" | "plan" | "type" | "seats" | "ip">[]): Promise<number[] | null> {
  const units = await pricesFor(mobile);
  if (!units) return null;
  return lines.map((l) => partnerLinePrice(l, units.get(optionKey(l))));
}

/** Paid orders only: waiting, canceled and refunded ones don't count. */
const DONE = ["paid", "activating", "active"];

/** Jalali «YYYY/MM» of a time, in Tehran. */
const jMonth = (d: Date) => {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit" }).formatToParts(d);
  const y = parts.find((x) => x.type === "year")!.value, m = parts.find((x) => x.type === "month")!.value;
  return `${y}/${m.padStart(2, "0")}`;
};

/** A reseller's purchases: how many paid orders, what they paid, and what they saved against the site price (their profit
 *  when they sell at the site price), for this Jalali month, the last one, all time, and each of the last six months. */
export async function resellerReport(mobile: string): Promise<ResellerReport> {
  const sql = await db();
  const rows = await sql`select created_at, total + credit as paid, case when partner then discount else 0 end as saved
    from orders where mobile = ${mobile} and status = any(${DONE})`;
  const keys: string[] = [];
  for (let back = 0; keys.length < 6 && back < 400; back += 5) {
    const k = jMonth(new Date(Date.now() - back * 86_400_000));
    if (!keys.includes(k)) keys.unshift(k);
  }
  const by = new Map(keys.map((k) => [k, { orders: 0, spent: 0, saved: 0 }]));
  const total = { orders: 0, spent: 0, saved: 0 };
  for (const r of rows) {
    const add = (t: { orders: number; spent: number; saved: number }) => { t.orders++; t.spent += Number(r.paid); t.saved += Number(r.saved); };
    add(total);
    const m = by.get(jMonth(new Date(r.created_at)));
    if (m) add(m);
  }
  const month = by.get(keys[keys.length - 1])!, last = by.get(keys[keys.length - 2])!;
  return {
    periods: [{ label: "month", ...month }, { label: "last", ...last }, { label: "all", ...total }],
    months: keys.map((k) => ({ month: k, ...by.get(k)! })),
  };
}

/** Admin: every reseller's paid orders and sales, by mobile. */
export async function resellerTotals(): Promise<Map<string, { orders: number; spent: number; saved: number; last: number | null }>> {
  const sql = await db();
  const rows = await sql`select o.mobile, count(*)::int as orders, coalesce(sum(o.total + o.credit), 0)::bigint as spent,
      coalesce(sum(case when o.partner then o.discount else 0 end), 0)::bigint as saved, max(o.created_at) as last
    from orders o join resellers r on r.mobile = o.mobile where o.status = any(${DONE}) group by o.mobile`;
  return new Map(rows.map((r) => [r.mobile as string, { orders: Number(r.orders), spent: Number(r.spent), saved: Number(r.saved), last: r.last ? new Date(r.last).getTime() : null }]));
}

/** Admin: each option with what it costs us, the site price and the reseller price under the saved rule. */
export async function adminPreview() {
  const { rows, rate } = await pricingRows();
  return {
    rate,
    rows: rows.filter((r) => !r.out).map((r) => ({ key: r.key, name: r.name, label: r.label, price: r.price, cost: r.cost, guaranteed: guaranteedFor(r.productId, r.plan) })),
  };
}
