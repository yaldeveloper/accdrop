// Crypto payments through NOWPayments (USDT and other coins; the customer picks the coin on the invoice page), and the
// live Toman price of Tether that every USDT-priced product follows.
// Set NOWPAYMENTS_API_KEY and NOWPAYMENTS_IPN_SECRET to switch crypto payments on.
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, dbUrl } from "./db";

export const cryptoConfigured = () => !!process.env.NOWPAYMENTS_API_KEY && !!process.env.NOWPAYMENTS_IPN_SECRET;
export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

type Rate = { at: number; rate: number; source: string };
const g = globalThis as unknown as { __acc_usdt?: Rate; __acc_usdt_try?: number };
/** Orders are refused when the newest live rate is older than this, so nothing is sold at a stale price. */
const FRESH_MS = 6 * 3600_000;
const sane = (n: number) => Number.isFinite(n) && n > 10_000 && n < 10_000_000;

async function getJson(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(url, { cache: "no-store", signal: ctl.signal, headers: { accept: "application/json", "user-agent": "AccDrop/1.0" } });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

/** Iranian exchanges, tried in order. Each returns Toman per USDT. */
const SOURCES: [string, () => Promise<number>][] = [
  ["wallex", async () => Number((await getJson("https://api.wallex.ir/v1/markets"))?.result?.symbols?.USDTTMN?.stats?.lastPrice)],
  ["nobitex", async () => Number((await getJson("https://api.nobitex.ir/market/stats?srcCurrency=usdt&dstCurrency=rls"))?.stats?.["usdt-rls"]?.latest) / 10],
  ["nobitex-ob", async () => Number((await getJson("https://api.nobitex.ir/v3/orderbook/USDTIRT"))?.lastTradePrice) / 10],
];

async function saved(): Promise<Rate | null> {
  if (!dbUrl()) return null;
  try {
    const sql = await db();
    const [r] = await sql`select value from settings where key = 'usdt_rate'`;
    const v = r?.value as Rate | undefined;
    return v && sane(v.rate) ? v : null;
  } catch { return null; }
}

/** Live Toman price of one Tether from Wallex or Nobitex, cached 5 minutes and saved in the database. When both are
 *  unreachable the last saved rate is used (see rateIsFresh). */
export async function usdtRate(): Promise<{ rate: number; source: string; at: number }> {
  const c = g.__acc_usdt ?? (g.__acc_usdt = (await saved()) ?? undefined);
  if (c && Date.now() - c.at < 5 * 60_000) return c;
  // Unreachable exchanges are retried at most once a minute, not on every request.
  if (c && Date.now() - (g.__acc_usdt_try ?? 0) < 60_000) return c;
  g.__acc_usdt_try = Date.now();
  for (const [source, get] of SOURCES) {
    const rate = Math.round(await get().catch(() => NaN));
    if (!sane(rate)) continue;
    // A jump of more than 30% against the last rate is more likely a broken feed than the market: try the next source.
    if (c && Math.abs(rate - c.rate) / c.rate > 0.3 && Date.now() - c.at < FRESH_MS) { console.error(`[rate] ${source} says ${rate}, last ${c.rate}; ignored`); continue; }
    g.__acc_usdt = { at: Date.now(), rate, source };
    if (dbUrl()) await db().then((sql) => sql`insert into settings (key, value) values ('usdt_rate', ${sql.json(g.__acc_usdt!)})
      on conflict (key) do update set value = excluded.value, updated_at = now()`).catch(() => {});
    return g.__acc_usdt;
  }
  if (!c) console.error("[rate] no live USDT rate from Wallex or Nobitex");
  return c ?? { rate: 0, source: "none", at: 0 };
}

/** Whether a live rate from the last few hours is known. Checkout is closed while it is not. */
export async function rateIsFresh() {
  const r = await usdtRate();
  return r.rate > 0 && Date.now() - r.at < FRESH_MS;
}

/** Order total in Tether (2 decimals, rounded up). */
export const usdtOf = (toman: number, rate: number) => Math.ceil((toman / rate) * 100) / 100;

export async function startCrypto(code: string, totalToman: number): Promise<{ url: string; authority: string }> {
  const { rate } = await usdtRate();
  if (!rate) throw new Error("no USDT rate");
  const r = await fetch("https://api.nowpayments.io/v1/invoice", {
    method: "POST", cache: "no-store",
    headers: { "content-type": "application/json", "x-api-key": process.env.NOWPAYMENTS_API_KEY! },
    body: JSON.stringify({
      price_amount: usdtOf(totalToman, rate), price_currency: "usd", // 1 USDT is priced as 1 USD
      order_id: code, order_description: `AccDrop order ${code}`,
      ipn_callback_url: `${siteUrl()}/api/pay/crypto`,
      success_url: `${siteUrl()}/orders/${code}?from=pay`, cancel_url: `${siteUrl()}/orders/${code}`,
    }),
  });
  const j = await r.json().catch(() => null);
  if (!j?.id || !j?.invoice_url) throw new Error(`nowpayments invoice failed: ${JSON.stringify(j)}`);
  return { url: j.invoice_url, authority: `NP-${j.id}` };
}

const sortDeep = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortDeep) : v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sortDeep((v as Record<string, unknown>)[k])])) : v;

/** Checks the x-nowpayments-sig header (HMAC-SHA512 of the body with keys sorted). */
export function validIpn(raw: string, sig: string | null) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret || !sig) return false;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return false; }
  const want = createHmac("sha512", secret).update(JSON.stringify(sortDeep(parsed))).digest("hex");
  return want.length === sig.length && timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}
