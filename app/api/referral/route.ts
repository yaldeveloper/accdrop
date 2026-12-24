import { json, route, withUser } from "@/lib/server/http";
import { referralView } from "@/lib/server/referral";

/** The signed-in customer's invite code, invited friends, rewards and credit history. */
export const GET = route(async () => withUser(async (u) => json(await referralView(u.mobile))));
