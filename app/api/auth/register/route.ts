import { normalizeMobile, validMobile } from "@/lib/account";
import { register, validPassword } from "@/lib/server/auth";
import { body, fail, json, route } from "@/lib/server/http";

export const POST = route(async (req: Request) => {
  const { mobile, password, name } = await body<{ mobile: string; password: string; name: string }>(req);
  if (!validMobile(String(mobile ?? ""))) return fail("bad_input");
  if (!validPassword(password)) return fail("weak");
  const r = await register(normalizeMobile(mobile!), password, String(name ?? "").trim());
  return r.ok ? json({ ok: true }) : fail(r.error, r.error === "too_many" ? 429 : 409, { wait: r.wait });
});
