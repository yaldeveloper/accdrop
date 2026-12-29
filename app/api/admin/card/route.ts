import { body, fail, json, route, withAdmin } from "@/lib/server/http";
import { adminCard, saveCard, type CardInfo } from "@/lib/server/card";

/** The card customers pay to, and where it comes from (panel, environment or the shop's default). */
export const GET = route(async () => withAdmin(async () => json(await adminCard())));

/** { number, holder, bank }: replaces the card customers pay to, from now on. */
export const POST = route(async (req: Request) => withAdmin(async (u) => {
  const r = await saveCard(await body<Partial<CardInfo>>(req), u.mobile);
  return "error" in r ? fail(r.error) : json(await adminCard());
}));
