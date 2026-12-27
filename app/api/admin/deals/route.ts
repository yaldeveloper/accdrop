import { revalidatePath } from "next/cache";
import { PRODUCTS, dealPrice, optionLabel, planKeys, withoutDeal, type DeliveryType, type Product } from "@/lib/catalog";
import { usdtRate } from "@/lib/server/crypto";
import { db } from "@/lib/server/db";
import { dropCatalogCache, loadCatalog } from "@/lib/server/catalog";
import { body, fail, json, route, withAdmin } from "@/lib/server/http";

/** Longest a flash deal may run, so a typo in the end time can't leave a discount on for months. */
const MAX_DAYS = 14;

/** What the supplier charges us for an option, in Toman at today's Tether rate (null when the option has no supplier cost,
 *  e.g. delivered by hand). Supplier options are always the «code» delivery. Admin only: costs never reach a customer. */
const costOf = (p: Product, plan: string, type: string, rate: number) => {
  const usd = type === "code" ? (p.kp?.[plan] ?? p.irm?.[plan] ?? p.qd?.[plan] ?? p.cb?.[plan])?.cost : undefined;
  return usd && rate > 0 ? Math.ceil(usd * rate) : null;
};
const rateNow = () => usdtRate({ network: false }).then((r) => r.rate).catch(() => 0);

const snapshot = async () => {
  await loadCatalog(true);
  const rate = await rateNow();
  const sql = await db();
  const rows = await sql`select * from flash_deals order by (ends_at > now() and active) desc, ends_at desc limit 60`;
  const byId = (id: string) => PRODUCTS.find((p) => p.id === id);
  return {
    now: Date.now(),
    deals: rows.map((d) => ({ id: Number(d.id), productId: d.product_id as string, name: byId(d.product_id)?.name ?? d.product_id,
      plan: (d.plan as string | null) ?? null, planLabel: d.plan ? (byId(d.product_id) ? optionLabel(byId(d.product_id)!, d.plan) : d.plan) : null,
      off: Number(d.off), starts: new Date(d.starts_at).getTime(), ends: new Date(d.ends_at).getTime(), active: !!d.active })),
    // Regular prices (never deal prices), so the admin sees what the deal takes off.
    products: PRODUCTS.map(withoutDeal).map((p) => ({ id: p.id, name: p.name, plans: planKeys(p).map((k) => ({ key: k, label: optionLabel(p, k),
      prices: Object.entries(p.plans[k] ?? {}).map(([t, v]) => ({ type: t as DeliveryType, price: v as number, out: !!p.out?.includes(`${k}|${t}`), cost: costOf(p, k, t, rate) })) })) })),
  };
};

const changed = () => { dropCatalogCache(); revalidatePath("/", "layout"); };

export const GET = route(async () => withAdmin(async () => json(await snapshot())));

/** Creates a deal ({ productId, plan?, percent, starts?, ends }) or ends one early ({ id, stop: true }). */
export const POST = route(async (req: Request) => withAdmin(async () => {
  const b = await body<{ id: number; stop: boolean; productId: string; plan: string | null; percent: number; starts: number | null; ends: number }>(req);
  const sql = await db();
  if (b.stop) {
    await sql`update flash_deals set active = false where id = ${Math.trunc(Number(b.id))}`;
    changed();
    return json(await snapshot());
  }
  await loadCatalog(true);
  const p = PRODUCTS.find((x) => x.id === b.productId);
  const plan = b.plan ? String(b.plan) : null;
  const off = Math.trunc(Number(b.percent));
  const now = Date.now();
  const starts = b.starts ? Number(b.starts) : now;
  const ends = Number(b.ends);
  if (!p || (plan && !p.plans[plan])) return fail("bad_product");
  if (!(off >= 1 && off <= 90)) return fail("bad_percent");
  if (!(starts >= now - 60_000 && ends > Math.max(now, starts) + 60_000 && ends - starts <= MAX_DAYS * 86_400_000)) return fail("bad_time");
  const regular = withoutDeal(p);
  if (!planKeys(regular).some((k) => (!plan || k === plan) && Object.values(regular.plans[k] ?? {}).some((v) => dealPrice(v as number, off) < (v as number)))) return fail("bad_percent");
  // Never below what the supplier charges for an option we know the cost of.
  const rate = await rateNow();
  const loss = planKeys(regular).filter((k) => !plan || k === plan).flatMap((k) => Object.entries(regular.plans[k] ?? {})
    .filter(([t, v]) => { const c = costOf(regular, k, t, rate); return c !== null && dealPrice(v as number, off) < c; }).map(([t]) => `${optionLabel(regular, k)} · ${t}`));
  if (loss.length) return fail("below_cost", 400, { options: loss });
  // One deal per product at a time: a new one replaces any that has not ended.
  await sql.begin(async (tx) => {
    await tx`update flash_deals set active = false where product_id = ${p.id} and active and ends_at > now()`;
    await tx`insert into flash_deals (product_id, plan, off, starts_at, ends_at) values (${p.id}, ${plan}, ${off}, ${new Date(starts)}, ${new Date(ends)})`;
  });
  changed();
  return json(await snapshot());
}));
