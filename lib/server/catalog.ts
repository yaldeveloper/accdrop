import { request } from "node:http";
import { applyCatalog, type CatalogPatch, type SupplyState } from "@/lib/catalog-sync";
import { rateStale, usdtRate } from "./crypto";
import { db, dbUrl } from "./db";

type Cached = { at: number; data: CatalogPatch[]; supply: SupplyState; lastRun: number };
const g = globalThis as unknown as { __acc_cat?: Cached; __acc_sync_kick?: number };
const TTL = 15_000;

let rate = 0;
let supply: SupplyState = {};
/** The Tether rate the catalog was last priced at (passed to the browser so both sides show the same prices). */
export const catalogRate = () => rate;
/** The supplier prices and stock the catalog was last built with (passed to the browser too). */
export const catalogSupply = () => supply;
/** Makes the next loadCatalog read the database again (after a supplier sync). */
export const dropCatalogCache = () => { g.__acc_cat = undefined; };

/**
 * Asks this server's own /api/cron/sync to refresh the Tether rate and run a supplier sync, when the last sync is older
 * than SYNC_EVERY_MINUTES or the rate is older than 5 minutes. Fire and forget, at most once a minute.
 *
 * Pages are static and rebuilt in the background; any uncached fetch made while one is rebuilt (a supplier list, an
 * exchange rate) fails the rebuild. So the work runs in a request of its own, sent with node:http, which Next.js does
 * not track. Needs CRON_SECRET; on Vercel (no local server) the request just fails and the Vercel cron does the work.
 */
function kickSync(lastRun: number) {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return;
  const now = Date.now();
  if (now - (g.__acc_sync_kick ?? 0) < 60_000) return;
  const every = Math.max(5, Number(process.env.SYNC_EVERY_MINUTES) || 20); // same as syncEvery() in sync.ts
  if (now - lastRun < every * 60_000 && !rateStale()) return;
  g.__acc_sync_kick = now;
  const req = request({ host: "127.0.0.1", port: Number(process.env.PORT) || 3000, path: "/api/cron/sync?visit=1", method: "GET",
    headers: { authorization: `Bearer ${secret}` }, timeout: 120_000 }, (res) => res.resume());
  req.on("timeout", () => req.destroy());
  req.on("error", (e) => console.error("sync kick", e.message));
  req.end();
}

/** Loads admin product edits and the supplier sync (cached briefly), reprices USDT-priced products at the Tether rate
 *  and applies them to the in-memory catalog. Never throws. The rate is the last one read from Wallex or Nobitex; only
 *  `live` callers (checkout, API routes) may ask the exchanges, never a page render (see kickSync). */
export async function loadCatalog(fresh = false, { live = false }: { live?: boolean } = {}): Promise<CatalogPatch[]> {
  rate = await usdtRate({ network: live }).then((r) => r.rate).catch(() => rate);
  if (!dbUrl()) { applyCatalog([], rate); return []; }
  const c = g.__acc_cat;
  if (!fresh && c && Date.now() - c.at < TTL) { supply = c.supply; applyCatalog(c.data, rate, supply); return c.data; }
  try {
    const sql = await db();
    const { supplyState } = await import("./sync");
    const [rows, s] = await Promise.all([sql`select id, data from products order by updated_at`, supplyState().catch(() => ({ state: c?.supply ?? {}, lastRun: Date.now() }))]);
    const data = rows.map((r) => ({ id: r.id as string, ...(r.data as Omit<CatalogPatch, "id">) }));
    g.__acc_cat = { at: Date.now(), data, supply: s.state, lastRun: s.lastRun };
    supply = s.state;
    applyCatalog(data, rate, supply);
    try { kickSync(s.lastRun); } catch (e) { console.error("sync kick", e); }
    return data;
  } catch {
    supply = c?.supply ?? {};
    applyCatalog(c?.data ?? [], rate, supply);
    return c?.data ?? [];
  }
}

export async function saveProduct(patch: CatalogPatch) {
  const sql = await db();
  const { id, ...data } = patch;
  await sql`insert into products (id, data) values (${id}, ${sql.json(data as never)})
    on conflict (id) do update set data = excluded.data, updated_at = now()`;
  return loadCatalog(true);
}

export async function resetProduct(id: string) {
  const sql = await db();
  await sql`delete from products where id = ${id}`;
  return loadCatalog(true);
}
