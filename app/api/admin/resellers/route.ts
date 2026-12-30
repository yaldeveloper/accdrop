import { db } from "@/lib/server/db";
import { body, fail, json, route, withAdmin } from "@/lib/server/http";
import { adminPreview, resellerConfig, resellerTotals, saveResellerConfig } from "@/lib/server/reseller";

const all = async () => {
  const sql = await db();
  const [rows, totals, config, preview] = await Promise.all([
    sql`select r.*, u.name from resellers r join users u on u.mobile = r.mobile order by (r.status = 'pending') desc, r.created_at desc`,
    resellerTotals(), resellerConfig(), adminPreview(),
  ]);
  const zero = { orders: 0, spent: 0, saved: 0, last: null };
  return json({
    resellers: rows.map((r) => ({ ...r, createdAt: new Date(r.created_at).getTime(), ...(totals.get(r.mobile) ?? zero) })),
    config, rate: preview.rate, preview: preview.rows,
  });
};

/** Applications with each reseller's paid orders, the pricing rule, and every option's reseller price preview. */
export const GET = route(async () => withAdmin(all));

/** Approves or rejects an application. */
export const PATCH = route(async (req: Request) => withAdmin(async () => {
  const { mobile, status } = await body<{ mobile: string; status: string }>(req);
  if (!["approved", "rejected", "pending"].includes(status ?? "")) return fail("bad_status");
  const sql = await db();
  await sql`update resellers set status = ${status!}, decided_at = now() where mobile = ${mobile ?? ""}`;
  return json({ ok: true });
}));

/** { low, high, threshold, on }: saves the reseller pricing rule. */
export const POST = route(async (req: Request) => withAdmin(async (u) => {
  const r = await saveResellerConfig(await body(req), u.mobile);
  return "error" in r ? fail(r.error) : all();
}));
