// Accounts: mobile number + password (no SMS). Passwords are hashed with scrypt and a per-user salt.
// Admins are the mobiles in ADMIN_MOBILES; they sign in only with ADMIN_PASSWORD_HASH from the environment (create one with
// `npm run hash-password`), so nobody can claim an admin number by registering it first.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { MIN_PASSWORD } from "@/lib/account";
import { db } from "./db";
import { clearHits, clientIp, hit } from "./limit";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;

const COOKIE = "ad_s";
const SESSION_DAYS = 30;
const N = 16384, R = 8, P = 1, LEN = 32;

/** AUTH_SECRET signs session hashes. Required in production; a fixed value is used only in local development. */
export function authSecret() {
  const s = process.env.AUTH_SECRET ?? "";
  if (s.length >= 32) return s;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("AUTH_SECRET must be set (32+ characters)");
  return "accdrop-local-development-secret-only";
}
const hash = (s: string) => createHash("sha256").update(`${authSecret()}:${s}`).digest("hex");

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw.normalize("NFKC"), salt, LEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  // ":" separators, not "$": env loaders expand "$…" inside values.
  return `scrypt:${N}:${R}:${P}:${salt.toString("base64")}:${key.toString("base64")}`;
}

export async function checkPassword(pw: string, stored: string | null | undefined) {
  const parts = (stored ?? "").trim().split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    // Spend the same time as a real check, so a missing account can't be told apart by timing.
    await scrypt(pw, Buffer.alloc(16), LEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
    return false;
  }
  const [, n, r, p, salt, want] = parts;
  const wantBuf = Buffer.from(want, "base64");
  const got = await scrypt(pw.normalize("NFKC"), Buffer.from(salt, "base64"), wantBuf.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return got.length === wantBuf.length && timingSafeEqual(got, wantBuf);
}

export type SessionUser = { mobile: string; name: string; email: string; createdAt: number; isAdmin: boolean };

export const isAdminMobile = (m: string) =>
  (process.env.ADMIN_MOBILES || "").split(/[,\s]+/).filter(Boolean).includes(m);

export const validPassword = (pw: unknown): pw is string => typeof pw === "string" && pw.length >= MIN_PASSWORD && pw.length <= 128;

type Result = { ok: true } | { ok: false; error: string; wait?: number };

/** Login attempts: 10 per mobile and 30 per IP every 15 minutes. */
async function throttle(mobile: string): Promise<Result | null> {
  const ip = await clientIp();
  for (const [key, max] of [[`login:m:${mobile}`, 10], [`login:ip:${ip}`, 30]] as const) {
    const r = await hit(key, max, 900);
    if (!r.ok) return { ok: false, error: "too_many", wait: r.wait };
  }
  return null;
}

export async function register(mobile: string, password: string, name: string): Promise<Result> {
  if (isAdminMobile(mobile)) return { ok: false, error: "reserved" };
  const ip = await clientIp();
  const r = await hit(`register:ip:${ip}`, 5, 3600);
  if (!r.ok) return { ok: false, error: "too_many", wait: r.wait };
  const sql = await db();
  const pw = await hashPassword(password);
  const [u] = await sql`
    insert into users (mobile, name, password_hash) values (${mobile}, ${name.slice(0, 80)}, ${pw})
    on conflict (mobile) do update set password_hash = excluded.password_hash, name = case when users.name = '' then excluded.name else users.name end
      where users.password_hash is null and not users.blocked
        -- Verified by Telegram: only its owner may set the password, from the bot (lib/server/bot).
        and not exists (select 1 from bot_chats b where b.mobile = users.mobile)
    returning mobile`;
  if (!u) return { ok: false, error: "exists" };
  await startSession(mobile);
  return { ok: true };
}

export async function login(mobile: string, password: string): Promise<Result> {
  const limited = await throttle(mobile);
  if (limited) return limited;
  const sql = await db();
  if (isAdminMobile(mobile)) {
    if (!(await checkPassword(password, process.env.ADMIN_PASSWORD_HASH))) return { ok: false, error: "wrong" };
    await sql`insert into users (mobile) values (${mobile}) on conflict (mobile) do nothing`;
  } else {
    const [u] = await sql`select password_hash, blocked from users where mobile = ${mobile}`;
    if (!(await checkPassword(password, u?.password_hash))) return { ok: false, error: "wrong" };
    if (u.blocked) return { ok: false, error: "blocked" };
  }
  await clearHits(`login:m:${mobile}`);
  await startSession(mobile);
  return { ok: true };
}

/** Changes the password and signs out every other session of the account. */
export async function changePassword(u: SessionUser, current: string, next: string): Promise<Result> {
  if (u.isAdmin) return { ok: false, error: "admin_env" };
  const limited = await throttle(u.mobile);
  if (limited) return limited;
  const sql = await db();
  const [row] = await sql`select password_hash from users where mobile = ${u.mobile}`;
  if (!(await checkPassword(current, row?.password_hash))) return { ok: false, error: "wrong" };
  await sql`update users set password_hash = ${await hashPassword(next)} where mobile = ${u.mobile}`;
  await sql`delete from sessions where mobile = ${u.mobile}`;
  await startSession(u.mobile);
  return { ok: true };
}

/** Admin: sets a new password for a customer who lost theirs, and signs them out everywhere. */
export async function adminSetPassword(mobile: string, password: string) {
  if (isAdminMobile(mobile)) return false;
  const sql = await db();
  const r = await sql`update users set password_hash = ${await hashPassword(password)} where mobile = ${mobile} returning mobile`;
  await sql`delete from sessions where mobile = ${mobile}`;
  return r.length > 0;
}

/** `embedded`: the page runs inside Telegram's Mini App frame (web.telegram.org shows it in an iframe), where a "lax" cookie
 *  is not sent; it gets a partitioned cross-site cookie instead, which only that frame can read. */
async function startSession(mobile: string, embedded = false) {
  const sql = await db();
  const token = randomBytes(32).toString("base64url");
  await sql`delete from sessions where mobile = ${mobile} and expires_at < now()`;
  await sql`insert into sessions (token_hash, mobile, expires_at) values (${hash(token)}, ${mobile}, ${new Date(Date.now() + SESSION_DAYS * 86400_000)})`;
  const secure = process.env.NODE_ENV === "production";
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, path: "/", maxAge: SESSION_DAYS * 86400,
    ...(embedded && secure ? { sameSite: "none" as const, secure: true, partitioned: true } : { sameSite: "lax" as const, secure }),
  });
}

/** Signs in the customer whose Telegram account shared its phone number with the shop bot (bot_chats.mobile): Telegram
 *  verified that number, as for the bot's own orders. Admins still sign in only with their password. */
export async function telegramLogin(tgUser: number, embedded: boolean): Promise<Result> {
  const r = await hit(`login:tg:${tgUser}`, 20, 900);
  if (!r.ok) return { ok: false, error: "too_many", wait: r.wait };
  const sql = await db();
  const [u] = await sql`
    select u.mobile, u.blocked from bot_chats b join users u on u.mobile = b.mobile
    where b.tg_user = ${tgUser} order by b.updated_at desc limit 1`;
  if (!u) return { ok: false, error: "not_linked" };
  if (u.blocked) return { ok: false, error: "blocked" };
  if (isAdminMobile(u.mobile)) return { ok: false, error: "admin" };
  await startSession(u.mobile, embedded);
  return { ok: true };
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const sql = await db();
  const [u] = await sql`
    select u.mobile, u.name, u.email, u.created_at from sessions s join users u on u.mobile = s.mobile
    where s.token_hash = ${hash(token)} and s.expires_at > now() and not u.blocked`;
  if (!u) return null;
  return { mobile: u.mobile, name: u.name, email: u.email, createdAt: new Date(u.created_at).getTime(), isAdmin: isAdminMobile(u.mobile) };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) { const sql = await db(); await sql`delete from sessions where token_hash = ${hash(token)}`; }
  jar.delete(COOKIE);
}
