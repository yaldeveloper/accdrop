import { fail, route, withAdmin } from "@/lib/server/http";
import { loadReceipt } from "@/lib/server/orders";

/** The receipt picture a customer sent with a card-to-card payment. Admin only. */
export const GET = route(async (_req: Request, ctx: { params: Promise<{ code: string }> }) => withAdmin(async () => {
  const r = await loadReceipt(decodeURIComponent((await ctx.params).code).toUpperCase());
  if (!r) return fail("not_found", 404);
  return new Response(new Uint8Array(r.data), { headers: { "content-type": r.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
}));
