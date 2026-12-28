// LittleFox API (https://littlefox-api.ru/docs): a second supplier for products KP doesn't sell (Grok + Cursor, Suno, Veo3,
// Claude/Codex API tokens...). For now only its catalogue and stock are read; orders are placed by hand in LittleFox's bot.
// Only the products in lib/catalog/products/littlefox.ts (and options linked in the admin panel) are sold; nothing is auto-published.
//
// Environment (set on the server, never in code):
//   LITTLEFOX_API_KEY   The key («lf_live_…», sent as a Bearer token). Create it in the bot: Profile → API key.
// The wallet (USD) is topped up inside the bot. Reading the catalogue and balance is free.
const BASE = (process.env.LITTLEFOX_API_BASE || "https://littlefox-api.ru/api/v1").replace(/\/$/, "");
export const lfConfigured = () => !!process.env.LITTLEFOX_API_KEY;

async function call<T>(path: string, timeoutMs = 25000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(BASE + path, { headers: { authorization: `Bearer ${process.env.LITTLEFOX_API_KEY ?? ""}`, accept: "application/json" }, cache: "no-store", signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j?.ok === false) throw new Error(`littlefox ${path.split("?")[0]} ${r.status}: ${String(j?.error?.message ?? j?.error ?? "").slice(0, 80)}`);
    return (j?.data ?? j) as T;
  } finally { clearTimeout(t); }
}

export async function lfBalance(): Promise<number> {
  const j = await call<{ balance?: string | number }>("/me?currency=USD");
  return Number(j.balance ?? 0);
}

export type LfProduct = { id: number; name: string; maker: string; price: number; stock: number | null; available: boolean };
/** The whole catalogue in USD (test products left out). */
export async function lfProducts(): Promise<LfProduct[]> {
  const out: LfProduct[] = [];
  for (let page = 1; page <= 10; page++) {
    const j = await call<{ items?: Record<string, unknown>[]; has_more?: boolean }>(`/products?page=${page}&limit=100&lang=en&currency=USD`, 30000);
    for (const p of j.items ?? []) {
      if (p.is_test === true) continue;
      out.push({
        id: Number(p.id), name: String(p.name ?? p.id), maker: String((p.category as { name?: unknown } | null)?.name ?? ""), price: Number(p.price) || 0,
        stock: p.stock_unlimited === true || p.stock === null || p.stock === undefined ? null : Number(p.stock), available: p.available === true,
      });
    }
    if (!j.has_more) break;
  }
  return out;
}
