import { normalizeMobile, validMobile } from "@/lib/account";
import { register, validPassword } from "@/lib/server/auth";
import { attachReferrer } from "@/lib/server/referral";
import { body, fail, json, route } from "@/lib/server/http";

export const POST = route(async (req: Request) => {
  const { mobile, password, name, ref } = await body<{ mobile: string; password: string; name: string; ref: string }>(req);
  if (!validMobile(String(mobile ?? ""))) return fail("bad_input");
  if (!validPassword(password)) return fail("weak");
  const r = await register(normalizeMobile(mobile!), password, String(name ?? "").trim());
  // Opened from a friend's invite link: remember who invited this account (never blocks signing up).
  if (r.ok && ref) await attachReferrer(normalizeMobile(mobile!), ref).catch((e) => console.error("attach referrer", e));
  return r.ok ? json({ ok: true }) : fail(r.error, r.error === "too_many" ? 429 : 409, { wait: r.wait });
});
