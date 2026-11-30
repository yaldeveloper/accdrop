import { validEmail } from "@/lib/account";
import { currentUser } from "@/lib/server/auth";
import { cardInfo } from "@/lib/server/card";
import { cryptoConfigured } from "@/lib/server/crypto";
import { db } from "@/lib/server/db";
import { body, fail, json, route, withUser } from "@/lib/server/http";

export const GET = route(async () => json({ user: await currentUser(), pay: { card: !!cardInfo(), crypto: cryptoConfigured() } }));

export const PATCH = route(async (req: Request) => withUser(async (u) => {
  const { name, email } = await body<{ name: string; email: string }>(req);
  if (email !== undefined && email !== "" && !validEmail(email)) return fail("bad_email");
  if (name !== undefined && name.length > 80) return fail("bad_name");
  const sql = await db();
  await sql`update users set name = ${name?.trim() ?? u.name}, email = ${email?.trim().toLowerCase() ?? u.email} where mobile = ${u.mobile}`;
  return json({ user: await currentUser() });
}));
