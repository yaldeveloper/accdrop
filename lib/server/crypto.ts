// Crypto payments through NOWPayments (USDT and other coins; the customer picks the coin on the invoice page), and the
// live Toman price of Tether that every USDT-priced product follows.
// Set NOWPAYMENTS_API_KEY and NOWPAYMENTS_IPN_SECRET to switch crypto payments on.
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, dbUrl } from "./db";

export const cryptoConfigured = () => !!process.env.NOWPAYMENTS_API_KEY && !!process.env.NOWPAYMENTS_IPN_SECRET;
export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

type Rate = { at: number; rate: number; source: string };
const g = globalThis as unknown as { __acc_usdt?: Rate; __acc_usdt_try?: number; __acc_manual?: Rate | null; __acc_manual_at?: number };
/** A live rate older than this loses to a newer manual rate set on /admin/supplier. */
const FRESH_MS = 6 * 3600_000;
const sane = (n: number) => Number.isFinite(n) && n > 10_000 && n < 10_000_000;
/** Last resort when no live or manual rate was ever known: CRYPTO_RATE_TOMAN, or a built-in value. */
const fallback = (): Rate => {
  const n = Number(process.env.CRYPTO_RATE_TOMAN);
  return { at: 0, rate: sane(n) ? Math.round(n) : 270_000, source: "default" };
};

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

async function saved(key: string): Promise<Rate | null> {
  if (!dbUrl()) return null;
  try {
    const sql = await db();
    const [r] = await sql`select value from settings where key = ${key}`;
    const v = r?.value as Rate | undefined;
    return v && sane(v.rate) ? v : null;
  } catch { return null; }
}

/** The rate the admin typed on /admin/supplier, if any (read from the database at most once a minute). */
async function manual(): Promise<Rate | null> {
  if (g.__acc_manual !== undefined && Date.now() - (g.__acc_manual_at ?? 0) < 60_000) return g.__acc_manual;
  g.__acc_manual = await saved("usdt_manual");
  g.__acc_manual_at = Date.now();
  return g.__acc_manual;
}

/** Admin: sets the Tether rate by hand, used while Wallex and Nobitex can't be reached. 0 clears it. */
export async function setManualRate(rate: number) {
  const sql = await db();
  if (!rate) {
    await sql`delete from settings where key = 'usdt_manual'`;
    g.__acc_manual = null;
  } else {
    if (!sane(rate)) return false;
    g.__acc_manual = { at: Date.now(), rate: Math.round(rate), source: "manual" };
    await sql`insert into settings (key, value) values ('usdt_manual', ${sql.json(g.__acc_manual)})
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  g.__acc_manual_at = Date.now();
  return true;
}

const LIVE_MS = 5 * 60_000;
/** Whether the live rate is older than 5 minutes (or was never read), so the next live read would ask the exchanges. */
export const rateStale = () => !g.__acc_usdt || Date.now() - g.__acc_usdt.at >= LIVE_MS;

/** Toman price of one Tether. Live from Wallex or Nobitex (cached 5 minutes and saved in the database). When neither can
 *  be reached, the newest of the last live rate and the admin's manual rate is used, so the shop never stops selling.
 *  With `network: false` the exchanges are not asked, only the saved rates are read: page renders must use that, because
 *  an uncached fetch while a static page is being rebuilt makes Next.js fail the whole page (Internal Server Error). */
export async function usdtRate({ network = true }: { network?: boolean } = {}): Promise<Rate> {
  const c = g.__acc_usdt ?? (g.__acc_usdt = (await saved("usdt_rate")) ?? undefined);
  const live = await (async () => {
    if (!network || (c && Date.now() - c.at < LIVE_MS)) return c;
    // Unreachable exchanges are retried at most once a minute, not on every request.
    if (Date.now() - (g.__acc_usdt_try ?? 0) < 60_000) return c;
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
    return c;
  })();
  if (live && Date.now() - live.at < FRESH_MS) return live;
  const m = await manual();
  const best = [live, m].filter((x): x is Rate => !!x).sort((a, b) => b.at - a.at)[0];
  return best ?? fallback();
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
