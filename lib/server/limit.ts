// Fixed-window rate limits kept in Postgres, so they hold across server instances and restarts.
import { headers } from "next/headers";
import { db } from "./db";

/** Counts one hit on `key`. Refused once `max` hits happened in the last `windowS` seconds; `wait` is seconds left. */
export async function hit(key: string, max: number, windowS: number): Promise<{ ok: true } | { ok: false; wait: number }> {
  const sql = await db();
  const [r] = await sql`
    insert into rate_limits (key, window_start, hits) values (${key}, now(), 1)
    on conflict (key) do update set
      hits = case when rate_limits.window_start < now() - make_interval(secs => ${windowS}) then 1 else rate_limits.hits + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowS}) then now() else rate_limits.window_start end
    returning hits, extract(epoch from (window_start + make_interval(secs => ${windowS}) - now()))::int as wait`;
  return r.hits > max ? { ok: false, wait: Math.max(1, Number(r.wait)) } : { ok: true };
}

/** Forgets a key, e.g. failed logins after a successful one. */
export async function clearHits(key: string) {
  const sql = await db();
  await sql`delete from rate_limits where key = ${key}`;
}

/** The client's IP as the hosting proxy reports it (first x-forwarded-for entry), or "unknown". */
export async function clientIp() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 64);
}
