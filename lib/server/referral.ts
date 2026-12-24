// Friend referrals and store credit.
//
// Every account has a short code; the invite link is the site with ?ref=CODE. An account created from that link remembers
// who invited it (only a brand-new account, never one that already ordered, and never the inviter themself). Once the
// friend's first qualifying order has been delivered and the hold has passed without a refund, the inviter gets store
// credit (grantReferrals, run by the scheduled sync and when either side opens their panel). Credit is spent at checkout;
// credit paid on an order that is later canceled or refunded comes back by itself, because the balance is worked out from
// the orders rather than stored.
import { randomInt } from "node:crypto";
import { REFERRAL_DEFAULT, maskMobile, referralOn, rewardFor, type CreditItem, type Invitee, type ReferralConfig, type ReferralView } from "@/lib/referral";
import { db } from "./db";

type Sql = Awaited<ReturnType<typeof db>>;
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /^[A-Z2-9]{4,12}$/;

const num = (v: unknown, max: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0; };
/** Keeps only sane values; amounts are Toman. */
export function cleanConfig(v: Partial<ReferralConfig> | null | undefined): ReferralConfig {
  return {
    amount: num(v?.amount, 100_000_000), percent: num(v?.percent, 50), cap: num(v?.cap, 100_000_000),
    minOrder: num(v?.minOrder, 1_000_000_000), holdDays: num(v?.holdDays, 60),
  };
}

export async function referralConfig(sql?: Sql): Promise<ReferralConfig> {
  sql ??= await db();
  const [r] = await sql`select value from settings where key = 'referral'`;
  return r ? cleanConfig(r.value) : { ...REFERRAL_DEFAULT };
}

export async function saveReferralConfig(v: Partial<ReferralConfig>) {
  const sql = await db();
  const c = cleanConfig(v);
  await sql`insert into settings (key, value) values ('referral', ${sql.json(c)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return c;
}

/** Credit the account can spend now (Toman). Credit held by an order waiting for payment is not spendable. */
export async function creditBalance(mobile: string, sql?: Sql) {
  sql ??= await db();
  const [r] = await sql`select
    coalesce((select sum(amount) from credit_entries where mobile = ${mobile}), 0)::bigint
    - coalesce((select sum(credit) from orders where mobile = ${mobile} and status not in ('canceled', 'refunded')), 0)::bigint as b`;
  return Math.max(0, Number(r?.b ?? 0));
}

/** The account's invite code, made on first use. */
export async function ensureRefCode(mobile: string, sql?: Sql) {
  sql ??= await db();
  const [u] = await sql`select ref_code from users where mobile = ${mobile}`;
  if (u?.ref_code) return String(u.ref_code);
  for (let tries = 0; tries < 8; tries++) {
    const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
    const r = await sql`update users set ref_code = ${code} where mobile = ${mobile} and ref_code is null
      and not exists (select 1 from users where ref_code = ${code}) returning ref_code`;
    if (r.length) return code;
    const [again] = await sql`select ref_code from users where mobile = ${mobile}`;
    if (again?.ref_code) return String(again.ref_code);
  }
  throw new Error("could not allocate a referral code");
}

/** Called right after an account is created: links it to the owner of `code`. Ignored for an unknown code, the account's
 *  own code, a blocked inviter, or an account that already has orders or an inviter. */
export async function attachReferrer(mobile: string, code: unknown) {
  const c = String(code ?? "").trim().toUpperCase();
  if (!CODE_RE.test(c)) return false;
  const sql = await db();
  const r = await sql`update users u set referred_by = i.mobile, referred_at = now()
    from users i
    where u.mobile = ${mobile} and i.ref_code = ${c} and i.mobile <> u.mobile and not i.blocked and u.referred_by is null
      and not exists (select 1 from orders o where o.mobile = u.mobile)
    returning u.mobile`;
  return r.length > 0;
}

/** Gives every reward that is due: a friend whose first qualifying order is delivered and past the hold. Each friend
 *  rewards their inviter once (a unique index on the entry makes a second run do nothing). */
export async function grantReferrals(sql?: Sql) {
  sql ??= await db();
  const c = await referralConfig(sql);
  if (!referralOn(c)) return 0;
  const due = await sql`
    select u.mobile as friend, u.referred_by as inviter, o.code, o.total from users u
    join users i on i.mobile = u.referred_by and not i.blocked
    join lateral (
      select code, total from orders o where o.mobile = u.mobile and o.status = 'active' and o.total > 0 and o.total >= ${c.minOrder}
        and o.created_at >= u.referred_at and o.activated_at <= now() - make_interval(days => ${c.holdDays})
      order by o.activated_at limit 1
    ) o on true
    where u.referred_by is not null
      and not exists (select 1 from credit_entries e where e.kind = 'referral' and e.ref = u.mobile)`;
  let n = 0;
  for (const d of due) {
    const amount = rewardFor(c, Number(d.total));
    if (amount <= 0) continue;
    const r = await sql`insert into credit_entries (mobile, amount, kind, ref, order_code, note)
      values (${d.inviter}, ${amount}, 'referral', ${d.friend}, ${d.code}, ${"دعوت " + maskMobile(d.friend)})
      on conflict do nothing returning id`;
    n += r.length;
  }
  return n;
}

/** Everything the «invite friends» page shows. */
export async function referralView(mobile: string): Promise<ReferralView> {
  const sql = await db();
  const [config, code] = await Promise.all([referralConfig(sql), ensureRefCode(mobile, sql)]);
  await grantReferrals(sql).catch((e) => console.error("grant referrals", e));
  const friends = await sql`
    select u.mobile, u.referred_at, e.amount, e.created_at as reward_at,
      (select min(o.activated_at) from orders o where o.mobile = u.mobile and o.status = 'active' and o.created_at >= u.referred_at
        and o.total > 0 and o.total >= ${config.minOrder}) as delivered_at,
      exists (select 1 from orders o where o.mobile = u.mobile and o.status in ('review', 'paid', 'activating', 'active')) as ordered
    from users u left join credit_entries e on e.kind = 'referral' and e.ref = u.mobile
    where u.referred_by = ${mobile} order by u.referred_at desc limit 200`;
  const invitees: Invitee[] = friends.map((f) => {
    const base = { mobile: maskMobile(f.mobile), joinedAt: ms(f.referred_at) };
    if (f.amount !== null) return { ...base, state: "rewarded", reward: Number(f.amount), rewardAt: ms(f.reward_at) };
    if (f.delivered_at) return { ...base, state: "waiting", readyAt: ms(f.delivered_at) + config.holdDays * 86_400_000 };
    return { ...base, state: f.ordered ? "ordered" : "joined" };
  });
  const entries = await sql`select amount, kind, note, created_at from credit_entries where mobile = ${mobile} order by created_at desc limit 100`;
  const orders = await sql`select code, credit, status, created_at from orders where mobile = ${mobile} and credit > 0 order by created_at desc limit 100`;
  const history: CreditItem[] = [
    ...entries.map((e) => ({ at: ms(e.created_at), amount: Number(e.amount), kind: e.kind === "referral" ? "referral" as const : "adjust" as const, note: e.note || undefined })),
    ...orders.flatMap((o) => {
      const used: CreditItem = { at: ms(o.created_at), amount: -Number(o.credit), kind: ["pending", "review"].includes(o.status) ? "held" : "order", ref: o.code };
      return ["canceled", "refunded"].includes(o.status) ? [used, { ...used, at: used.at + 1, amount: Number(o.credit), kind: "returned" as const }] : [used];
    }),
  ].sort((a, b) => b.at - a.at);
  const earned = invitees.reduce((s, i) => s + (i.reward ?? 0), 0);
  return { on: referralOn(config), config, code, balance: await creditBalance(mobile, sql), earned, invitees, history };
}

// ----- Admin -----

/** Admin: the program's numbers and the latest invited accounts. */
export async function adminReferrals() {
  const sql = await db();
  const config = await referralConfig(sql);
  await grantReferrals(sql).catch((e) => console.error("grant referrals", e));
  const [s] = await sql`select
    (select count(*) from users where referred_by is not null)::int as invited,
    (select count(*) from credit_entries where kind = 'referral')::int as rewarded,
    coalesce((select sum(amount) from credit_entries where kind = 'referral'), 0)::bigint as given,
    coalesce((select sum(credit) from orders where status not in ('canceled', 'refunded')), 0)::bigint as spent`;
  const rows = await sql`
    select u.mobile, u.name, u.referred_by, u.referred_at, e.amount, e.order_code,
      (select count(*) from orders o where o.mobile = u.mobile and o.status in ('paid', 'activating', 'active'))::int as paid
    from users u left join credit_entries e on e.kind = 'referral' and e.ref = u.mobile
    where u.referred_by is not null order by u.referred_at desc limit 200`;
  return {
    config,
    stats: { invited: s.invited, rewarded: s.rewarded, given: Number(s.given), spent: Number(s.spent) },
    rows: rows.map((r) => ({ mobile: r.mobile, name: r.name, inviter: r.referred_by, at: ms(r.referred_at), paid: r.paid,
      reward: r.amount === null ? null : Number(r.amount), order: r.order_code ?? null })),
  };
}

/** Admin: adds credit to an account (or takes it back with a negative amount), with a note the customer sees. */
export async function adjustCredit(mobile: string, amount: number, note: string) {
  const a = Math.trunc(Number(amount));
  if (!a || Math.abs(a) > 100_000_000) return { ok: false as const, error: "bad_amount" as const };
  const sql = await db();
  const [u] = await sql`select 1 from users where mobile = ${mobile}`;
  if (!u) return { ok: false as const, error: "not_found" as const };
  await sql`insert into credit_entries (mobile, amount, kind, note) values (${mobile}, ${a}, 'adjust', ${note.trim().slice(0, 200)})`;
  return { ok: true as const, balance: await creditBalance(mobile, sql) };
}
