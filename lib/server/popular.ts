import { brandOf, productById } from "@/lib/catalog";
import "@/lib/catalog/source"; // fills the catalogue on the server
import { db, dbUrl } from "./db";

/** Fewer paid orders than this say nothing about what is popular. */
const MIN_ORDERS = 20;
const g = globalThis as unknown as { __acc_pop?: { at: number; ids: string[] } };

/** Product families by paid orders in the last 90 days, best first; empty while there are too few to rank. Never throws. */
export async function popularIds(): Promise<string[]> {
  if (!dbUrl()) return [];
  if (g.__acc_pop && Date.now() - g.__acc_pop.at < 10 * 60_000) return g.__acc_pop.ids;
  try {
    const sql = await db();
    const rows = await sql`select l.product_id as id, count(distinct o.code)::int as n from order_lines l join orders o on o.code = l.order_code
      where o.status in ('paid', 'activating', 'active') and o.created_at > now() - interval '90 days' group by l.product_id`;
    const by = new Map<string, number>();
    let total = 0;
    for (const r of rows) { const b = brandOf(productById(r.id)); by.set(b, (by.get(b) ?? 0) + Number(r.n)); total += Number(r.n); }
    const ids = total >= MIN_ORDERS ? [...by].sort((a, b) => b[1] - a[1]).map(([id]) => id) : [];
    g.__acc_pop = { at: Date.now(), ids };
    return ids;
  } catch { return g.__acc_pop?.ids ?? []; }
}
