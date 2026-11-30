import { normalizeMobile, validMobile } from "@/lib/account";
import { login } from "@/lib/server/auth";
import { body, fail, json, route } from "@/lib/server/http";

export const POST = route(async (req: Request) => {
  const { mobile, password } = await body<{ mobile: string; password: string }>(req);
  if (!validMobile(String(mobile ?? "")) || typeof password !== "string" || !password || password.length > 128) return fail("bad_input");
  const r = await login(normalizeMobile(mobile!), password);
  return r.ok ? json({ ok: true }) : fail(r.error, r.error === "too_many" ? 429 : 401, { wait: r.wait });
});
