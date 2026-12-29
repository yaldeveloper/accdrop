// Smart pricing on the server: per option, today's cost, our price, the cheapest rival and the suggested price
// (lib/pricing-engine.ts). Rival prices are read once a day from the shops in lib/pricing-rivals.ts or typed in by the admin.
// Nothing changes a price until the admin approves it in /admin/pricing; approving writes the new Toman price as an admin
// edit, like the product form does. A Telegram alert goes out when new suggestions are waiting.
import { ALL_PRODUCTS, optionLabel, type DeliveryType } from "@/lib/catalog";
import { codeProduct, planSig } from "@/lib/catalog-sync";
import { advise, defaultMinProfit, DEFAULT_MARGIN, DEFAULT_MIN, type PriceStatus } from "@/lib/pricing-engine";
import { OPTION_RULES, PRODUCT_RULES, RIVALS, RIVAL_MAX_DAYS, SHOPS, SNAPSHOT, SNAPSHOT_AT, SNAPSHOT_MAX_DAYS, type ShopId } from "@/lib/pricing-rivals";
import { alertsConfigured, sendAlerts } from "./alerts";
import { loadCatalog, saveProduct } from "./catalog";
import { usdtRate } from "./crypto";
import { db } from "./db";

const DAY = 86_400_000;
const READ_EVERY = 20 * 3_600_000;

let schema: Promise<void> | undefined;
async function sqlx() {
  const sql = await db();
  schema ??= sql.unsafe(`
    create table if not exists price_rules (
      key text primary key,
      min_profit bigint,
      cost_usd numeric,
      rival_price bigint,
      rival_note text not null default '',
      rival_at timestamptz,
      updated_at timestamptz not null default now()
    );
    create table if not exists rival_prices (
      key text not null,
      shop text not null,
      ext_id text not null,
      price bigint,
      in_stock boolean not null default false,
      error text,
      checked_at timestamptz not null default now(),
      primary key (key, shop, ext_id)
    );`).then(() => undefined).catch((e) => { schema = undefined; throw e; });
  await schema;
  return sql;
}

export type RivalSeen = { shop: string; price: number; at: string; source: "auto" | "manual" | "snapshot"; inStock?: boolean; error?: string };
export type PricingRow = {
  key: string; productId: string; plan: string; type: DeliveryType; name: string; label: string; out: boolean;
  costUsd: number | null; cost: number | null; costSource: "supplier" | "code" | "manual" | null;
  price: number; rival: RivalSeen | null; rivals: RivalSeen[];
  minProfit: number | null; minProfitSet: boolean; ruleText: string;
  floor: number | null; target: number | null; profit: number | null; profitNow: number | null; change: boolean; status: PriceStatus | "no_cost";
};

const keyOf = (productId: string, plan: string, type: string) => `${productId}|${plan}|${type}`;
const fresh = (at: string | Date | null | undefined, days: number) => !!at && Date.now() - new Date(at).getTime() < days * DAY;

/** Every option on sale, with what it costs us and what we would sell it for. */
export async function pricingRows(): Promise<{ rate: number; rows: PricingRow[]; readAt: string | null; shops: string[]; defaults: { margin: number; min: number } }> {
  await loadCatalog();
  const sql = await sqlx();
  const [{ rate }, stock, rules, seen, [read]] = await Promise.all([
    usdtRate({ network: false }),
    sql`select product_id, plan, cost from supplier_stock`,
    sql`select key, min_profit, cost_usd, rival_price, rival_note, rival_at from price_rules`,
    sql`select key, shop, price, in_stock, error, checked_at from rival_prices`,
    sql`select value from settings where key = 'pricing_read_at'`,
  ]);
  const costBy = new Map(stock.map((r) => [`${r.product_id}|${r.plan}`, r.cost === null ? null : Number(r.cost)]));
  const ruleBy = new Map(rules.map((r) => [r.key as string, r]));
  const seenBy = new Map<string, RivalSeen[]>();
  for (const r of seen) {
    const shop = SHOPS[r.shop as ShopId]?.name ?? String(r.shop);
    const list = seenBy.get(r.key) ?? [];
    list.push({ shop, price: Number(r.price ?? 0), at: (r.checked_at as Date).toISOString(), source: "auto", inStock: !!r.in_stock, error: (r.error as string) || undefined });
    seenBy.set(r.key, list);
  }
  const rows: PricingRow[] = [];
  for (const p of ALL_PRODUCTS) {
    if (p.hidden) continue;
    const code = codeProduct(p.id);
    for (const [plan, opts] of Object.entries(p.plans)) for (const [t, price] of Object.entries(opts ?? {})) {
      if (!price) continue;
      const type = t as DeliveryType;
      const key = keyOf(p.id, plan, type);
      const rule = ruleBy.get(key);
      // Cost in USD: the supplier's price today (an auto-bought «code» option, or an option linked by hand), else the cost
      // in code, else the one the admin typed.
      let costUsd: number | null = null; let costSource: PricingRow["costSource"] = null;
      const sup = type === "code" ? costBy.get(`${p.id}|${plan}`) : costBy.get(`${p.id}|${plan}~${type}`);
      const inCode = type === "code" ? (code?.kp?.[plan]?.cost ?? code?.irm?.[plan]?.cost ?? code?.qd?.[plan]?.cost ?? code?.cb?.[plan]?.cost ?? code?.cr?.[plan]?.cost) : undefined;
      if (rule?.cost_usd !== null && rule?.cost_usd !== undefined) { costUsd = Number(rule.cost_usd); costSource = "manual"; }
      else if (sup) { costUsd = sup; costSource = "supplier"; }
      else if (inCode) { costUsd = inCode; costSource = "code"; }
      const rivals: RivalSeen[] = (seenBy.get(key) ?? []).filter((r) => RIVALS[key]?.length);
      if (rule?.rival_price) rivals.push({ shop: (rule.rival_note as string) || "دستی", price: Number(rule.rival_price), at: (rule.rival_at as Date | null)?.toISOString() ?? new Date().toISOString(), source: "manual" });
      const snap = SNAPSHOT[key];
      if (snap) rivals.push({ shop: snap.shop, price: snap.price, at: new Date(SNAPSHOT_AT).toISOString(), source: "snapshot" });
      const usable = rivals.filter((r) => r.price > 0 && !r.error && r.inStock !== false && fresh(r.at, r.source === "snapshot" ? SNAPSHOT_MAX_DAYS : r.source === "auto" ? 3 : RIVAL_MAX_DAYS));
      const rival = usable.length ? usable.reduce((a, b) => (b.price < a.price ? b : a)) : null;
      const pr = PRODUCT_RULES[p.id];
      const set = rule?.min_profit !== null && rule?.min_profit !== undefined;
      const base: Omit<PricingRow, "floor" | "target" | "profit" | "profitNow" | "change" | "status" | "minProfit" | "ruleText"> = {
        key, productId: p.id, plan, type, name: p.name, label: optionLabel(p, plan), out: !!p.out?.includes(`${plan}|${type}`),
        costUsd, cost: costUsd === null ? null : Math.round(costUsd * rate), costSource, price, rival, rivals, minProfitSet: set,
      };
      if (base.cost === null) { rows.push({ ...base, minProfit: set ? Number(rule!.min_profit) : null, ruleText: "", floor: null, target: null, profit: null, profitNow: null, change: false, status: "no_cost" }); continue; }
      const cost = base.cost;
      const min = set ? Number(rule!.min_profit) : OPTION_RULES[key] ?? (pr ? Math.max(pr.min, Math.ceil((cost * pr.margin) / 1_000) * 1_000) : defaultMinProfit(cost));
      const ruleText = set ? "دستی" : OPTION_RULES[key] ? "قانون این گزینه" : pr ? `${Math.round(pr.margin * 100)}٪ هزینه` : `${Math.round(DEFAULT_MARGIN * 100)}٪ هزینه`;
      const a = advise({ cost, price, minProfit: min, rival: rival?.price ?? null });
      rows.push({ ...base, minProfit: a.minProfit, ruleText, floor: a.floor, target: a.target, profit: a.profit, profitNow: price - cost, change: a.change && !base.out, status: a.status });
    }
  }
  return { rate, rows, readAt: (read?.value as { at?: string } | undefined)?.at ?? null, shops: Object.values(SHOPS).map((s) => s.name), defaults: { margin: DEFAULT_MARGIN, min: DEFAULT_MIN } };
}

/** Admin: saves an option's minimum profit (Toman), its cost when no supplier gives one (USD) and a rival price seen by
 *  hand (Toman, with the shop's name). null clears a field. */
export async function saveRule(key: string, r: { minProfit?: number | null; costUsd?: number | null; rivalPrice?: number | null; rivalNote?: string }) {
  const sql = await sqlx();
  const [old] = await sql`select min_profit, cost_usd, rival_price, rival_note, rival_at from price_rules where key = ${key}`;
  const next = {
    min_profit: r.minProfit !== undefined ? r.minProfit : old?.min_profit ?? null,
    cost_usd: r.costUsd !== undefined ? r.costUsd : old?.cost_usd ?? null,
    rival_price: r.rivalPrice !== undefined ? r.rivalPrice : old?.rival_price ?? null,
    rival_note: r.rivalNote !== undefined ? r.rivalNote.slice(0, 60) : (old?.rival_note as string) ?? "",
    rival_at: r.rivalPrice !== undefined ? (r.rivalPrice ? new Date() : null) : old?.rival_at ?? null,
  };
  if (next.min_profit === null && next.cost_usd === null && next.rival_price === null) { await sql`delete from price_rules where key = ${key}`; return; }
  await sql`insert into price_rules (key, min_profit, cost_usd, rival_price, rival_note, rival_at, updated_at)
    values (${key}, ${next.min_profit}, ${next.cost_usd}, ${next.rival_price}, ${next.rival_note}, ${next.rival_at}, now())
    on conflict (key) do update set min_profit = excluded.min_profit, cost_usd = excluded.cost_usd, rival_price = excluded.rival_price,
      rival_note = excluded.rival_note, rival_at = excluded.rival_at, updated_at = now()`;
}

/** Admin: applies the suggested prices of these options (or the price given), as an admin edit of each product. Returns
 *  the options changed. */
export async function applyPrices(items: { key: string; price?: number }[]) {
  const { rows } = await pricingRows();
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const sql = await db();
  const patches = new Map((await sql`select id, data from products`).map((r) => [r.id as string, r.data as Record<string, unknown>]));
  const byProduct = new Map<string, { plan: string; type: DeliveryType; price: number }[]>();
  for (const it of items) {
    const row = byKey.get(it.key);
    const price = Math.round(Number(it.price ?? row?.target ?? 0) / 10_000) * 10_000;
    if (!row || !(price > 0)) continue;
    // Never below cost, whatever was sent.
    if (row.cost !== null && price < row.cost) continue;
    const list = byProduct.get(row.productId) ?? [];
    list.push({ plan: row.plan, type: row.type, price });
    byProduct.set(row.productId, list);
  }
  const done: string[] = [];
  for (const [id, changes] of byProduct) {
    const live = ALL_PRODUCTS.find((p) => p.id === id);
    if (!live) continue;
    const prev = patches.get(id) as { isNew?: boolean; product?: Record<string, unknown>; content?: unknown; base?: Record<string, unknown>; contentBase?: unknown } | undefined;
    const plans = structuredClone(live.plans);
    for (const c of changes) { plans[c.plan] = { ...plans[c.plan], [c.type]: c.price }; done.push(keyOf(id, c.plan, c.type)); }
    const code = codeProduct(id);
    const product = { ...(prev?.product ?? {}), plans };
    const base = prev?.isNew || !code ? prev?.base : { ...(prev?.base ?? {}), plans: planSig(code) };
    await saveProduct({ id, ...(prev ?? {}), product, ...(base ? { base } : {}) } as never);
  }
  return done;
}

/** Reads every rival price in RIVALS from the shops' public Store API. */
export async function readRivals() {
  const sql = await sqlx();
  let ok = 0; let failed = 0;
  for (const [key, list] of Object.entries(RIVALS)) for (const r of list) {
    const shop = SHOPS[r.shop];
    let price: number | null = null; let inStock = false; let error: string | null = null;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15_000);
    try {
      const res = await fetch(`${shop.base}/wp-json/wc/store/v1/products/${r.id}?_fields=id,prices,is_in_stock`, { cache: "no-store", signal: ctl.signal, headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json() as { prices?: { price?: string; currency_minor_unit?: number; currency_code?: string }; is_in_stock?: boolean };
      const raw = Number(j.prices?.price) / 10 ** (j.prices?.currency_minor_unit ?? 0);
      // Persian WooCommerce reports Toman as IRT; IRR is Rial.
      price = j.prices?.currency_code === "IRR" ? Math.round(raw / 10) : Math.round(raw);
      inStock = !!j.is_in_stock;
      if (!(price > 0)) throw new Error("no price");
      ok++;
    } catch (e) { error = String((e as Error).message).slice(0, 120); failed++; } finally { clearTimeout(t); }
    await sql`insert into rival_prices (key, shop, ext_id, price, in_stock, error, checked_at) values (${key}, ${r.shop}, ${String(r.id)}, ${price}, ${inStock}, ${error}, now())
      on conflict (key, shop, ext_id) do update set price = coalesce(excluded.price, rival_prices.price), in_stock = excluded.in_stock, error = excluded.error, checked_at = now()`;
  }
  await sql`insert into settings (key, value) values ('pricing_read_at', ${sql.json({ at: new Date().toISOString(), ok, failed })})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return { ok, failed };
}

/** From the daily cron: reads rival prices at most every 20 hours, then tells the admin on Telegram when the list of
 *  suggestions has changed since the last alert. */
export async function dailyPricing() {
  const sql = await sqlx();
  const [r] = await sql`select value from settings where key = 'pricing_read_at'`;
  const at = (r?.value as { at?: string } | undefined)?.at;
  if (at && Date.now() - new Date(at).getTime() < READ_EVERY) return null;
  const read = await readRivals();
  const { rows } = await pricingRows();
  const waiting = rows.filter((x) => x.change);
  const sig = waiting.map((x) => `${x.key}=${x.target}`).sort().join(",");
  const [last] = await sql`select value from settings where key = 'pricing_alerted'`;
  if (waiting.length && alertsConfigured() && (last?.value as { sig?: string } | undefined)?.sig !== sig) {
    const site = (process.env.SITE_URL || "").replace(/\/$/, "");
    const fmt = (n: number) => n.toLocaleString("fa-IR");
    const lines = waiting.slice(0, 15).map((x) => `${x.name} ${x.label}: ${fmt(x.price)} ← ${fmt(x.target!)}`);
    if (await sendAlerts([...lines, "", `تأیید در ${site}/admin/pricing`], `💡 اک‌دراپ: ${fmt(waiting.length)} پیشنهاد قیمت`)) {
      await sql`insert into settings (key, value) values ('pricing_alerted', ${sql.json({ sig, at: new Date().toISOString() })})
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
  }
  return { ...read, waiting: waiting.length };
}
