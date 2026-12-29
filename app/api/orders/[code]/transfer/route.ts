import { body, fail, json, route, withUser } from "@/lib/server/http";
import { db } from "@/lib/server/db";
import { cardInfo } from "@/lib/server/card";
import { hit } from "@/lib/server/limit";
import { PAY_HOURS, expireUnpaid, submitTransfer, type TransferInput } from "@/lib/server/orders";

type Ctx = { params: Promise<{ code: string }> };
const codeOf = async (ctx: Ctx) => decodeURIComponent((await ctx.params).code).toUpperCase();

/** What the card-to-card page shows: the card to pay to, the exact amount, and the order's state. */
export const GET = route(async (_req: Request, ctx: Ctx) => withUser(async (u) => {
  const code = await codeOf(ctx);
  const sql = await db();
  await expireUnpaid(sql);
  const [o] = await sql`select code, status, total, pay_method, transfer, created_at from orders where code = ${code} and mobile = ${u.mobile}`;
  if (!o) return fail("not_found", 404);
  const card = await cardInfo();
  if (!card) return fail("card_unavailable", 503);
  return json({ code: o.code, status: o.status, total: Number(o.total), card, transfer: o.transfer ?? null, createdAt: new Date(o.created_at).getTime(), payHours: PAY_HOURS });
}));

/** { receipt (image data URL), ref }: the customer sends the receipt. An admin confirms it before anything is delivered. */
export const POST = route(async (req: Request, ctx: Ctx) => withUser(async (u) => {
  const limited = await hit(`transfer:${u.mobile}`, 10, 3600);
  if (!limited.ok) return fail("too_many", 429, { wait: (limited as { wait: number }).wait });
  const r = await submitTransfer(await codeOf(ctx), u.mobile, await body<TransferInput>(req));
  return "error" in r ? fail(r.error ?? "bad_input", 400) : json({ ok: true });
}));
