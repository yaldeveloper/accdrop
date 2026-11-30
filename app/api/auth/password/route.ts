import { changePassword, validPassword } from "@/lib/server/auth";
import { body, fail, json, route, withUser } from "@/lib/server/http";

export const POST = route(async (req: Request) => withUser(async (u) => {
  const { current, next } = await body<{ current: string; next: string }>(req);
  if (typeof current !== "string" || !current) return fail("wrong");
  if (!validPassword(next)) return fail("weak");
  const r = await changePassword(u, current, next);
  return r.ok ? json({ ok: true }) : fail(r.error, r.error === "too_many" ? 429 : 400, { wait: r.wait });
}));
