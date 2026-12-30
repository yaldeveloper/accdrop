import { brandOf, familySoldOut, listed, planKeys, productById, type Product } from "@/lib/catalog";
import "@/lib/catalog/source"; // fills the catalogue on the server
import { shelfOf } from "@/lib/shelves";
import { untimed } from "@/lib/terms";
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

/** Curated order of the first products until there are enough real sales to rank. */
const PICKS = ["chatgpt", "gemini", "claude-pro-renew", "canva-pro", "capcut", "spotify", "tgpremium", "perplexity", "linkedin", "microsoft-365", "duolingo", "itunes-us"];

/** The products to show first, in stock only: by real sales when `ranked`, else the shop's own picks. The site's home page and the bot share it. */
export async function topProducts(n: number): Promise<{ ranked: boolean; items: Product[] }> {
  const open = listed().filter((p) => !familySoldOut(p) && shelfOf(p) !== "vpn");
  const byId = (ids: string[]) => ids.map((id) => open.find((p) => brandOf(p) === id)).filter((p): p is Product => !!p);
  const sold = byId(await popularIds());
  const ranked = sold.length >= 4;
  // Imported products still under the supplier's own title are sold on their shelf, not shown off here.
  const titled = open.filter((p) => !untimed(p, planKeys(p)[0]));
  return { ranked, items: [...new Set([...(ranked ? sold : byId(PICKS)), ...titled])].slice(0, n) };
}
