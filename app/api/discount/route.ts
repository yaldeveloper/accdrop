import { fail, json, route } from "@/lib/server/http";
import { clientIp, hit } from "@/lib/server/limit";
import { discountRate } from "@/lib/server/orders";

/** Checks a discount code. Limited to 20 tries per IP every 10 minutes so codes can't be guessed. */
export const GET = route(async (req: Request) => {
  const limited = await hit(`discount:${await clientIp()}`, 20, 600);
  if (!limited.ok) return fail("too_many", 429);
  return json({ rate: await discountRate(new URL(req.url).searchParams.get("code") ?? "") });
});
