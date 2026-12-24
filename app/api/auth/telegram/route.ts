import { currentUser, telegramLogin } from "@/lib/server/auth";
import { verifyInitData } from "@/lib/server/bot/webapp";
import { body, fail, json, route } from "@/lib/server/http";

/** Sign-in inside the bot's Mini App (lib/server/bot/webapp.ts): `initData` is the launch data Telegram signed with the
 *  bot's token. `not_linked` means this Telegram account has not shared its phone number with the bot yet. */
export const POST = route(async (req: Request) => {
  const { initData } = await body<{ initData: string }>(req);
  const v = verifyInitData(typeof initData === "string" ? initData : "");
  if (!v) return fail("bad_init_data", 401);
  if (await currentUser()) return json({ ok: true });
  const r = await telegramLogin(v.user.id, true);
  return r.ok ? json({ ok: true }) : fail(r.error, r.error === "too_many" ? 429 : 401, { wait: r.wait });
});
