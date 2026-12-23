import { normalizeMobile, validMobile } from "@/lib/account";
import { body, fail, json, route, withAdmin } from "@/lib/server/http";
import { adjustCredit, adminReferrals, saveReferralConfig } from "@/lib/server/referral";
import type { ReferralConfig } from "@/lib/referral";

export const GET = route(async () => withAdmin(async () => json(await adminReferrals())));

/** Saves the reward settings. */
export const POST = route(async (req: Request) => withAdmin(async () => {
  await saveReferralConfig(await body<ReferralConfig>(req));
  return json(await adminReferrals());
}));

/** Adds (or with a negative amount takes back) store credit on one account. */
export const PATCH = route(async (req: Request) => withAdmin(async () => {
  const b = await body<{ mobile: string; amount: number; note: string }>(req);
  if (!validMobile(String(b.mobile ?? ""))) return fail("bad_mobile");
  const r = await adjustCredit(normalizeMobile(String(b.mobile)), Number(b.amount), String(b.note ?? ""));
  if (!r.ok) return fail(r.error, r.error === "not_found" ? 404 : 400);
  return json(r);
}));
