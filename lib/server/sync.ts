// Automatic supplier sync: reads every supplier's price list and stock and records, per option we buy automatically,
// what it costs now and whether it can be delivered. lib/catalog-sync.ts turns that into live selling prices (the margin
// over cost stays the same) and marks options the supplier can't deliver as out (not buyable; an option with our own codes left stays on sale). It also remembers every product the
// suppliers offer, so the admin panel can list ones the store does not sell yet.
//
// Supplier in use: KP AI. irMarket, Insight, QuickDigi and Canboso stay supported but sell nothing today. Alerts
// for an option going out, a big price move or a low wallet go to the admin panel and, if set up, Telegram (alerts.ts).
//
// Runs from the server cron (/api/cron/sync, every 15 minutes), from «همگام‌سازی الان» in the admin panel, and when a page
// is served and the last run is older than SYNC_EVERY_MINUTES (default 20): the page asks /api/cron/sync in a request of
// its own, never inside its render (lib/server/catalog.ts). Runs never overlap.
import { ALL_PRODUCTS, DELIVERY, optionLabel, type DeliveryType, type Product } from "@/lib/catalog";
import { MAX_DROP, MAX_RISE, codeProduct, costRatio, linkKey, slotPrice, type SupplyState } from "@/lib/catalog-sync";
import { alertsConfigured, sendAlerts } from "./alerts";
import { cbConfigured, cbProducts } from "./canboso";
import { db, dbUrl } from "./db";
import { irmBalance, irmConfigured, irmProducts } from "./irmarket";
import { lfBalance, lfConfigured, lfProducts } from "./littlefox";
import { kpBalance, kpConfigured, kpProducts } from "./kp";
import { importNewProducts } from "./kp-import";
import { qdConfigured, qdProducts } from "./quickdigi";
import { supplierConfigured, supplierMap, supplierProducts } from "./supplier";

export const syncEvery = () => Math.max(5, Number(process.env.SYNC_EVERY_MINUTES) || 20);

type Src = "ix" | "qd" | "cb" | "kp" | "irm" | "lf";
const SOURCES: Src[] = ["ix", "qd", "cb", "kp", "irm", "lf"];
const SRC_NAME: Record<Src, string> = { ix: "Insight", qd: "QuickDigi", cb: "Canboso", kp: "KP AI", irm: "irMarket", lf: "LittleFox" };
/** `plan` is the option key, or «plan~type» for an option the admin linked by hand (Product.links): those only follow the
 *  supplier's stock, never its price, and are not bought automatically. */
export type Slot = { productId: string; plan: string; src: Src; extId: string; linked?: boolean };
export type Ext = { id: string; name: string; cost: number | null; available: boolean; stock: number | null; note?: string; info?: string; maker?: string };

export type SyncChange = { productId: string; plan: string; kind: "price" | "out" | "back" | "jump"; from?: number; to?: number };
/** A supplier wallet read during the run (USD). `low` is below KP_LOW_BALANCE / IRM_LOW_BALANCE (default 20). */
export type SyncWallet = { src: Src; balance: number | null; low: boolean; error?: string };
export type SyncSummary = { at: string; checked: number; out: number; changes: SyncChange[]; errors: string[]; newAtSuppliers: number;
  wallets?: SyncWallet[]; alerts?: string[]; alerted?: boolean;
  /** Options held back because our supplier wallet can't pay for them (WALLET_GUARD). */
  short?: number };

/** An option bought automatically is not sold while our wallet at its supplier can't pay for it, so no customer pays for
 *  something that then waits for a top-up (set WALLET_GUARD=0 to keep selling). It comes back on the first run after a top-up. */
const walletGuard = () => process.env.WALLET_GUARD !== "0";
const lowAt = (src: Src) => Number(process.env[src === "kp" ? "KP_LOW_BALANCE" : src === "lf" ? "LF_LOW_BALANCE" : "IRM_LOW_BALANCE"]) || 20;

/** Options bought automatically, with the supplier that actually fills them (same order as supplyLine). */
async function slots(): Promise<Slot[]> {
  const out: Slot[] = [];
  const taken = new Set<string>();
  for (const p of ALL_PRODUCTS) {
    const c = codeProduct(p.id);
    if (!c) continue;
    for (const k of Object.keys(c.plans)) {
      if (!("code" in (c.plans[k] ?? {})) || c.cr?.[k]) continue;
      const qd = c.qd?.[k], cb = c.cb?.[k], kp = c.kp?.[k], irm = c.irm?.[k];
      if (qd) out.push({ productId: c.id, plan: k, src: "qd", extId: qd.id });
      else if (cb) out.push({ productId: c.id, plan: k, src: "cb", extId: cb.id });
      else if (kp) out.push({ productId: c.id, plan: k, src: "kp", extId: String(kp.id) });
      else if (irm) out.push({ productId: c.id, plan: k, src: "irm", extId: String(irm.id) });
      else continue;
      taken.add(`${c.id}|${k}`);
    }
  }
  // Options linked to a KP or irMarket product in the code (e.g. Telegram Premium), then the ones the admin linked in the
  // product panel (a link edited there wins over the code's).
  const linked = new Map<string, Slot>();
  for (const p of ALL_PRODUCTS) for (const [slot, l] of Object.entries(p.links ?? {})) {
    if ((l.src === "kp" || l.src === "irm" || l.src === "lf") && l.id) linked.set(`${p.id}|${linkKey(slot)}`, { productId: p.id, plan: linkKey(slot), src: l.src, extId: String(l.id), linked: true });
  }
  if (dbUrl()) {
    const sql = await db();
    for (const r of await sql`select id, data from products`) {
      const links = (r.data as { product?: Product })?.product?.links ?? {};
      for (const [slot, l] of Object.entries(links)) {
        if ((l.src === "kp" || l.src === "irm" || l.src === "lf") && l.id) linked.set(`${r.id}|${linkKey(slot)}`, { productId: String(r.id), plan: linkKey(slot), src: l.src, extId: String(l.id), linked: true });
      }
    }
  }
  out.push(...linked.values());
  if (supplierConfigured()) for (const m of await supplierMap()) {
    const c = codeProduct(m.productId);
    if (!c || !("code" in (c.plans[m.plan] ?? {})) || c.cr?.[m.plan] || taken.has(`${m.productId}|${m.plan}`)) continue;
    out.push({ productId: m.productId, plan: m.plan, src: "ix", extId: String(m.supplierId) });
  }
  return out;
}

/** Every supplier's price list in one shape; null for a supplier that is not set up or did not answer. */
async function lists(errors: string[], used: Set<Src>): Promise<Record<Src, Ext[] | null>> {
  const guard = async (src: Src, f: () => Promise<Ext[]>) => {
    try { return await f(); } catch (e) { errors.push(`${src}: ${String((e as Error).message).slice(0, 160)}`); return null; }
  };
  const [ix, qd, cb, kp, irm, lf] = await Promise.all([
    supplierConfigured() ? guard("ix", async () => (await supplierProducts()).map((p) => ({
      id: String(p.id), name: p.name, cost: p.cost || null, available: p.available, stock: p.unlimited ? null : p.stock }))) : null,
    qdConfigured() ? guard("qd", async () => (await qdProducts()).map((p) => ({
      // QuickDigi fills orders automatically only below 15 USDT.
      id: p.id, name: p.name, cost: p.price || null, available: p.available && (p.stock === null || p.stock > 0) && p.price < 15, stock: p.stock,
      note: p.price >= 15 ? "over_15" : undefined }))) : null,
    cbConfigured() ? guard("cb", async () => (await cbProducts()).map((p) => ({
      id: p.id, name: p.name, cost: p.currency === "USD" && p.price > 0 ? p.price : null,
      available: p.type === "account" && p.currency === "USD" && p.price > 0 && (p.available === null || p.available > 0), stock: p.available }))) : null,
    // KP: a product delivered by KP's staff has no stock count but still takes orders. One that needs the customer's
    // details is still in stock; it just can't be bought automatically, so the admin delivers it (note «needs_info»).
    kpConfigured() && used.has("kp") ? guard("kp", async () => (await kpProducts()).map((p) => ({
      id: String(p.id), name: p.name, cost: p.price > 0 ? p.price : null, stock: p.stock,
      available: p.price > 0 && p.deliverable && (p.stock === null || p.stock > 0),
      note: p.needsInfo ? "needs_info" : !p.instant ? "manual" : undefined, info: p.info }))) : null,
    irmConfigured() && used.has("irm") ? guard("irm", async () => (await irmProducts()).map((p) => ({
      id: String(p.id), name: p.name, cost: p.price > 0 && p.perUnit ? p.price : null, stock: p.stock,
      available: p.price > 0 && p.perUnit && p.inStock,
      note: p.needsInput ? "needs_info" : undefined }))) : null,
    // LittleFox is read whenever it has a key, so new products there are found even before any option is linked to it.
    lfConfigured() ? guard("lf", async () => (await lfProducts()).map((p) => ({
      id: String(p.id), name: p.name, maker: p.maker, cost: p.price > 0 ? p.price : null, stock: p.stock, available: p.price > 0 && p.available }))) : null,
  ]);
  return { ix, qd, cb, kp, irm, lf };
}

/** KP and irMarket wallets (the suppliers in use), for the low-balance alert. */
async function wallets(used: Set<Src>): Promise<SyncWallet[]> {
  const read = async (src: Src, f: () => Promise<number>): Promise<SyncWallet> => {
    try { const b = await f(); return { src, balance: b, low: b < lowAt(src) }; }
    catch (e) { return { src, balance: null, low: false, error: String((e as Error).message).slice(0, 120) }; }
  };
  return Promise.all([
    ...(kpConfigured() && used.has("kp") ? [read("kp", async () => (await kpBalance()).balance)] : []),
    ...(irmConfigured() && used.has("irm") ? [read("irm", irmBalance)] : []),
    ...(lfConfigured() ? [read("lf", lfBalance)] : []),
  ]);
}

const optName = (productId: string, plan: string) => {
  const p = codeProduct(productId) ?? ALL_PRODUCTS.find((x) => x.id === productId);
  const [k, t] = plan.split("~");
  return p ? `${p.name} (${optionLabel(p, k)}${t ? ` • ${DELIVERY[t as DeliveryType]?.title ?? t}` : ""})` : productId;
};
const usd = (n?: number) => (n === undefined ? "?" : `$${n.toFixed(2)}`);

/** What the admin should hear about from this run: only things that changed since the previous run. */
function alertLines(changes: SyncChange[], all: Slot[], now: SyncWallet[], before: SyncWallet[] | undefined, short = 0, shortBefore = 0): string[] {
  const src = (c: SyncChange) => SRC_NAME[all.find((s) => s.productId === c.productId && s.plan === c.plan)?.src ?? "kp"];
  const lines: string[] = [];
  for (const c of changes) {
    if (c.kind === "out" && codeProduct(c.productId)?.alwaysOn) lines.push(`🟠 ناموجود شد نزد ${src(c)}: ${optName(c.productId, c.plan)}. در سایت فروش ادامه دارد؛ سفارش‌های تازه‌اش منتظر تحویل دستی تو می‌مانند.`);
    else if (c.kind === "out") lines.push(`🔴 ناموجود شد نزد ${src(c)}: ${optName(c.productId, c.plan)}. در سایت «ناموجود» شد تا دوباره موجود شود.`);
    else if (c.kind === "back") lines.push(`🟢 دوباره موجود شد: ${optName(c.productId, c.plan)}`);
    else if (c.kind === "jump") lines.push(`🚨 تغییر قیمت بزرگ نزد ${src(c)}: ${optName(c.productId, c.plan)} ${usd(c.from)} ← ${usd(c.to)}. خودکار اعمال نشد؛ قیمت را در پنل محصول بررسی کن.`);
    else if (c.from && c.to && Math.abs(c.to / c.from - 1) >= 0.2) lines.push(`📈 قیمت ${optName(c.productId, c.plan)} نزد ${src(c)} ${usd(c.from)} ← ${usd(c.to)} شد؛ قیمت فروش با همان درصد سود به‌روز شد.`);
  }
  for (const w of now) {
    const was = before?.find((x) => x.src === w.src);
    if (w.low && !was?.low) lines.push(`💰 موجودی کیف پول ${SRC_NAME[w.src]} کم است: ${usd(w.balance ?? 0)}. ${w.src === "lf" ? "برای سفارش دستی از ربات LittleFox باید شارژ شود." : walletGuard() ? "گزینه‌هایی که با این موجودی خریده نمی‌شوند در سایت «ناموجود» شدند و بعد از شارژ خودشان برمی‌گردند." : "تا شارژ نشود، سفارش‌ها خودکار خریده نمی‌شوند."}`);
  }
  if (short && !shortBefore && !now.some((w) => w.low && !before?.find((x) => x.src === w.src)?.low))
    lines.push(`💰 ${short} گزینه در سایت «ناموجود» شد چون موجودی کیف پول تأمین‌کننده برای خریدشان کافی نیست. بعد از شارژ خودشان برمی‌گردند.`);
  return lines;
}

/** One sync run. Returns null when there is no database or another run started less than `minGap` minutes ago. */
export async function runSync(trigger: string, minGap = syncEvery()): Promise<SyncSummary | null> {
  if (!dbUrl()) return null;
  const sql = await db();
  const claimed = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(731107)`;
    return tx`insert into sync_runs (trigger) select ${trigger}
      where not exists (select 1 from sync_runs where started_at > now() - make_interval(mins => ${minGap})
        or (finished_at is null and started_at > now() - interval '5 minutes'))
      returning id`;
  });
  const runId = claimed[0]?.id as number | undefined;
  if (!runId) return null;

  const errors: string[] = [];
  const changes: SyncChange[] = [];
  const [prevRun] = await sql`select summary from sync_runs where id < ${runId} and finished_at is not null order by id desc limit 1`;
  let all: Slot[] = [];
  const importedLines: string[] = [];
  let summary: SyncSummary = { at: new Date().toISOString(), checked: 0, out: 0, changes, errors, newAtSuppliers: 0 };
  try {
    all = await slots();
    // Only suppliers that still have an option mapped are polled (irMarket is switched off once nothing uses it).
    const used = new Set(all.map((x) => x.src));
    const [ext, w] = await Promise.all([lists(errors, used), wallets(used)]);
    summary.wallets = w;
    const own = new Map((await sql`select product_id, plan, count(*)::int as n from gift_codes where line_id is null group by 1, 2`)
      .map((r) => [`${r.product_id}|${r.plan}`, Number(r.n)]));
    const prev = new Map((await sql`select product_id, plan, src, ext_id, cost, available, state from supplier_stock`)
      .map((r) => [`${r.product_id}|${r.plan}`, r]));

    // A list that lacks most of the products we buy from that supplier is treated as a bad answer, not as everything
    // being sold out: the last known state stays.
    for (const src of SOURCES) {
      const list = ext[src];
      const ours = all.filter((s) => s.src === src);
      if (!list || !ours.length) continue;
      const missing = ours.filter((s) => !list.some((x) => x.id === s.extId)).length;
      if (!list.length || (ours.length >= 4 && missing > ours.length / 2)) { errors.push(`${src}: list is missing ${missing} of ${ours.length} products, ignored`); ext[src] = null; }
    }

    // New KP products (not seen on the first read, not on the site) are published straight away with generic text.
    // LittleFox is not: its products are chosen by hand in lib/catalog/products/littlefox.ts (or linked from the admin panel),
    // since many carry warranties of an hour or a day that generic text would not state.
    for (const src of ["kp"] as const) {
      const l = ext[src];
      if (!l) continue;
      const added = await importNewProducts(sql, src, l, all).catch((e) => { errors.push(`import ${src}: ${String((e as Error).message).slice(0, 120)}`); return []; });
      for (const a of added) { all.push(a.slot); importedLines.push(a.line); }
    }

    const keep: string[] = [];
    for (const s of all) {
      const key = `${s.productId}|${s.plan}`;
      const list = ext[s.src];
      if (!list) { keep.push(key); continue; } // supplier unreachable: keep the last known state
      const code = codeProduct(s.productId);
      const e = list.find((x) => x.id === s.extId);
      const cost = e?.cost ?? null;
      const available = !!e?.available;
      const ownLeft = (own.get(key) ?? 0) > 0;
      const out = !available && !ownLeft;
      const wallet = summary.wallets?.find((x) => x.src === s.src);
      const need = cost ?? (s.src === "kp" ? code?.kp?.[s.plan]?.cost : s.src === "irm" ? code?.irm?.[s.plan]?.cost : undefined);
      // An always-on option (Product.alwaysOn) stays on sale with an empty wallet: its orders wait for a top-up or the admin.
      const short = walletGuard() && !code?.alwaysOn && (s.src === "kp" || s.src === "irm") && !s.linked && !out && !ownLeft && !!wallet && wallet.balance !== null && !!need && wallet.balance < need;
      const old = prev.get(key);
      const same = old && old.src === s.src && old.ext_id === s.extId;
      const oldState = (same ? old.state : null) as SupplyState[string][string] | null;
      const state: SupplyState[string][string] = {};
      if (cost) state.c = cost;
      if (out) state.o = 1;
      if (short) { state.w = 1; summary.short = (summary.short ?? 0) + 1; }
      if (s.src === "ix" && cost && code) {
        // Insight Store costs are not in code: the first cost seen is the one today's selling price was set for.
        // A new selling price in code starts over from the cost at that moment.
        const price = slotPrice(code, s.plan);
        const kept = oldState?.b && oldState.p === price;
        state.b = kept ? oldState!.b : cost;
        state.p = price;
      }
      summary.checked++;
      if ((out || short) && !code?.alwaysOn) summary.out++;
      const r = s.linked || !code ? 1 : costRatio(code, s.plan, state);
      const oldCost = same && old.cost !== null ? Number(old.cost) : null;
      if (same && Boolean(old.available) !== available) changes.push({ productId: s.productId, plan: s.plan, kind: available ? "back" : "out" });
      if (!s.linked && cost && oldCost && Math.abs(cost - oldCost) >= 0.01) changes.push({ productId: s.productId, plan: s.plan, kind: r > MAX_RISE || r < MAX_DROP ? "jump" : "price", from: oldCost, to: cost });
      const changed = !same || Boolean(old.available) !== available || JSON.stringify(oldState) !== JSON.stringify(state);
      await sql`insert into supplier_stock (product_id, plan, src, ext_id, cost, available, stock, note, state, checked_at, changed_at)
        values (${s.productId}, ${s.plan}, ${s.src}, ${s.extId}, ${cost}, ${available}, ${e?.stock ?? null}, ${e ? e.note ?? null : "missing"}, ${sql.json(state as never)}, now(), now())
        on conflict (product_id, plan) do update set src = excluded.src, ext_id = excluded.ext_id, cost = excluded.cost, available = excluded.available,
          stock = excluded.stock, note = excluded.note, state = excluded.state, checked_at = now(),
          changed_at = case when ${changed} then now() else supplier_stock.changed_at end`;
      keep.push(key);
    }
    // Options no longer bought automatically.
    for (const key of prev.keys()) if (!keep.includes(key)) {
      const [productId, plan] = key.split("|");
      await sql`delete from supplier_stock where product_id = ${productId} and plan = ${plan}`;
    }

    // Everything the suppliers sell, to spot new products.
    for (const src of SOURCES) {
      const list = ext[src];
      if (!list?.length) continue;
      const rows = list.map((x) => ({ src, ext_id: x.id, name: x.name.slice(0, 200), cost: x.cost, available: x.available }));
      for (let i = 0; i < rows.length; i += 200) {
        await sql`insert into supplier_seen ${sql(rows.slice(i, i + 200), "src", "ext_id", "name", "cost", "available")}
          on conflict (src, ext_id) do update set name = excluded.name, cost = excluded.cost, available = excluded.available, last_seen = now()`;
      }
    }
    summary.newAtSuppliers = (await newAtSuppliers(all)).length;
  } catch (e) {
    errors.push(String((e as Error).message).slice(0, 200));
  } finally {
    summary = { ...summary, at: new Date().toISOString() };
    try {
      const before = prevRun?.summary as SyncSummary | undefined;
      summary.alerts = [...(importedLines.length > 6 ? [...importedLines.slice(0, 5), `🆕 و ${importedLines.length - 5} محصول جدید دیگر هم روی سایت آمد؛ فهرستشان را در پنل ادمین ببین.`] : importedLines),
        ...alertLines(changes, all, summary.wallets ?? [], before?.wallets, summary.short ?? 0, before?.short ?? 0)];
      if (summary.alerts.length) summary.alerted = await sendAlerts(summary.alerts);
    } catch (e) { console.error("alerts", e); }
    await sql`update sync_runs set finished_at = now(), summary = ${sql.json(summary as never)} where id = ${runId}`.catch(() => {});
    await sql`delete from sync_runs where id < ${runId - 500}`.catch(() => {});
  }
  const { dropCatalogCache } = await import("./catalog");
  dropCatalogCache();
  return summary;
}

/** The supplier state the catalog applies (see lib/catalog-sync.ts). */
export async function supplyState(): Promise<{ state: SupplyState; lastRun: number }> {
  const sql = await db();
  const [rows, [run]] = await Promise.all([
    sql`select product_id, plan, state from supplier_stock`,
    sql`select extract(epoch from max(started_at))::float8 * 1000 as at from sync_runs`,
  ]);
  const state: SupplyState = {};
  for (const r of rows) if (r.state) (state[r.product_id] ??= {})[r.plan] = r.state as SupplyState[string][string];
  return { state, lastRun: Number(run?.at ?? 0) };
}

/** Products a supplier started selling in the last 14 days that the store does not sell. */
async function newAtSuppliers(mapped?: Slot[]) {
  const sql = await db();
  const used = new Set((mapped ?? await slots()).map((s) => `${s.src}|${s.extId}`));
  const rows = await sql`select src, ext_id, name, cost, available, first_seen from supplier_seen
    where first_seen > now() - interval '14 days' and last_seen > now() - interval '2 days'
      and first_seen > (select min(first_seen) + interval '1 hour' from supplier_seen s2 where s2.src = supplier_seen.src)
    order by first_seen desc limit 100`;
  return rows.filter((r) => !used.has(`${r.src}|${r.ext_id}`)).map((r) => ({
    src: r.src as Src, id: r.ext_id as string, name: r.name as string, cost: r.cost === null ? null : Number(r.cost), available: !!r.available, since: (r.first_seen as Date).toISOString(),
  }));
}

/** Admin view: recent runs, every option bought automatically with its state, and new supplier products. */
export async function syncReport() {
  const sql = await db();
  const [runs, rows, fresh] = await Promise.all([
    sql`select id, trigger, started_at, finished_at, summary from sync_runs order by id desc limit 10`,
    sql`select product_id, plan, src, ext_id, cost, available, stock, note, state, checked_at, changed_at from supplier_stock order by product_id, plan`,
    newAtSuppliers(),
  ]);
  return {
    every: syncEvery(), telegram: alertsConfigured(),
    runs: runs.map((r) => ({ id: r.id, trigger: r.trigger, startedAt: r.started_at, finishedAt: r.finished_at, summary: r.summary as SyncSummary | null })),
    options: rows.map((r) => {
      const code = codeProduct(r.product_id);
      const state = (r.state ?? {}) as SupplyState[string][string];
      const ratio = code ? costRatio(code, r.plan, state) : 1;
      return {
        productId: r.product_id as string, plan: r.plan as string, name: code?.name ?? r.product_id, src: r.src as Src, extId: r.ext_id as string,
        cost: r.cost === null ? null : Number(r.cost), available: !!r.available, stock: r.stock === null ? null : Number(r.stock), note: r.note as string | null,
        out: !code?.alwaysOn && (!!state.o || !!state.w || ratio > MAX_RISE), walletShort: !!state.w, ratio, held: ratio > MAX_RISE || ratio < MAX_DROP, changedAt: r.changed_at,
      };
    }),
    fresh,
  };
}

/**
 * Admin audit: our catalogue against what KP AI and irMarket really list (from the last successful reads, supplier_seen).
 * Per supplier: how many products it lists, how many we sell, how many are gone from its list. Per option we buy: the
 * supplier's own name for the mapped product (a name that doesn't fit our option means a wrong mapping), its cost against
 * the cost in code, and whether it is in stock. Plus the supplier products that are in stock but unsold, with the closest
 * product of ours by name.
 */
export async function auditReport() {
  const sql = await db();
  const [seen, mapped, stock] = await Promise.all([
    sql`select src, ext_id, name, cost, available, first_seen, last_seen from supplier_seen`,
    slots(),
    sql`select product_id, plan, src, ext_id, cost, available, stock, note from supplier_stock`,
  ]);
  const seenBy = new Map(seen.map((r) => [`${r.src}|${r.ext_id}`, r]));
  const stockBy = new Map(stock.map((r) => [`${r.product_id}|${r.plan}`, r]));
  const used = new Set(mapped.map((s) => `${s.src}|${s.extId}`));
  const newest = (src: string) => Math.max(0, ...seen.filter((r) => r.src === src).map((r) => (r.last_seen as Date).getTime()));
  const goneAfter = (src: string) => newest(src) - 36 * 3600_000; // not seen for a day and a half while the supplier list was read
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿ ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);
  const ours = ALL_PRODUCTS.map((p) => ({ id: p.id, name: p.name, w: words(`${p.name} ${p.maker}`) }));
  const closest = (name: string) => {
    const w = new Set(words(name));
    let best: { id: string; name: string; score: number } | null = null;
    for (const o of ours) { const score = o.w.filter((x) => w.has(x)).length; if (score && (!best || score > best.score)) best = { id: o.id, name: o.name, score }; }
    return best ? { id: best.id, name: best.name } : null;
  };
  const suppliers = (["kp", "irm", "lf"] as Src[]).map((src) => {
    const rows = seen.filter((r) => r.src === src);
    const ourRows = mapped.filter((s) => s.src === src);
    return {
      src, name: SRC_NAME[src], listed: rows.length, listedInStock: rows.filter((r) => r.available && (r.last_seen as Date).getTime() > goneAfter(src)).length,
      soldByUs: ourRows.length, soldButGone: ourRows.filter((s) => { const r = seenBy.get(`${src}|${s.extId}`); return !r || (r.last_seen as Date).getTime() <= goneAfter(src); }).length,
      soldButOut: ourRows.filter((s) => stockBy.get(`${s.productId}|${s.plan}`)?.available === false).length,
      lastRead: newest(src) ? new Date(newest(src)).toISOString() : null,
    };
  });
  const options = mapped.filter((s) => s.src === "kp" || s.src === "irm" || s.src === "lf").map((s) => {
    const code = codeProduct(s.productId);
    const r = seenBy.get(`${s.src}|${s.extId}`);
    const st = stockBy.get(`${s.productId}|${s.plan}`);
    const codeCost = (s.src === "kp" ? code?.kp?.[s.plan]?.cost : s.src === "irm" ? code?.irm?.[s.plan]?.cost : undefined) ?? null;
    return {
      option: optName(s.productId, s.plan), src: s.src, extId: s.extId, supplierName: r?.name ?? null,
      gone: !r || (r.last_seen as Date).getTime() <= goneAfter(s.src),
      codeCost, supplierCost: r?.cost === null || r?.cost === undefined ? null : Number(r.cost), inStock: !!r?.available, stock: st?.stock ?? null, note: st?.note ?? null,
    };
  });
  const unsold = seen.filter((r) => (r.src === "kp" || r.src === "irm" || r.src === "lf") && r.available && !used.has(`${r.src}|${r.ext_id}`) && (r.last_seen as Date).getTime() > goneAfter(r.src))
    .map((r) => ({ src: r.src as string, id: r.ext_id as string, name: r.name as string, cost: r.cost === null ? null : Number(r.cost), closest: closest(r.name as string) }))
    .sort((a, b) => Number(!!b.closest) - Number(!!a.closest) || a.name.localeCompare(b.name));
  return { suppliers, options, unsold };
}
