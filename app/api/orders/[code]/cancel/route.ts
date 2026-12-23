import { body, fail, json, route, withUser } from "@/lib/server/http";
import { hit } from "@/lib/server/limit";
import { requestCancel } from "@/lib/server/orders";

/** The customer cancels a paid order before anything is delivered and asks for a full refund (see the guarantee page). */
export const POST = route(async (req: Request, ctx: { params: Promise<{ code: string }> }) => withUser(async (u) => {
  const limited = await hit(`cancel:${u.mobile}`, 5, 3600);
  if (!limited.ok) return fail("too_many", 429);
  const code = decodeURIComponent((await ctx.params).code).toUpperCase();
  const b = await body<{ reason?: string }>(req);
  const r = await requestCancel(code, u.mobile, String(b.reason ?? ""));
  if ("error" in r) return fail(r.error!, r.error === "not_found" ? 404 : 409);
  return json(r);
}));
