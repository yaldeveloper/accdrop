// Public track record, measured from real orders and reviews only: nothing here is typed in by hand. A number is shown
// only once there is enough data behind it (PROOF_MIN, default 20), so a young shop shows nothing rather than a tiny or
// flattering sample.
import { db, dbUrl } from "./db";

export type Proof = {
  /** Orders fully delivered, all time. */
  delivered: number | null;
  /** Median minutes from the customer's payment (card receipt sent, or crypto paid) to the last item delivered, last 60 days. */
  medianMinutes: number | null;
  /** Share of those orders delivered within an hour, 0–1. */
  withinHour: number | null;
  /** Orders in that 60-day sample. */
  sample: number;
  /** Approved reviews from verified buyers: count and average rating. */
  reviews: { count: number; avg: number } | null;
};

const min = () => Math.max(5, Number(process.env.PROOF_MIN) || 20);
let cache: { at: number; v: Proof } | null = null;

export async function proof(): Promise<Proof> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const empty: Proof = { delivered: null, medianMinutes: null, withinHour: null, sample: 0, reviews: null };
  if (!dbUrl()) return empty;
  const sql = await db();
  const [[all], [speed], [rv]] = await Promise.all([
    sql`select count(*)::int as delivered from orders where status = 'active'`,
    sql`with t as (
          select o.code, extract(epoch from (max(l.delivered_at) - coalesce((o.transfer->>'at')::timestamptz, o.paid_at))) / 60 as m
          from orders o join order_lines l on l.order_code = o.code
          where o.status = 'active' and o.paid_at > now() - interval '60 days'
          group by o.code, o.transfer, o.paid_at
          having bool_and(l.delivered_at is not null))
        select count(*)::int as n, percentile_cont(0.5) within group (order by m)::float8 as median,
               avg((m <= 60)::int)::float8 as hour
        from t where m >= 0`,
    sql`select count(*)::int as n, coalesce(avg(rating), 0)::float8 as avg from reviews where status = 'approved' and verified`,
  ]);
  const enough = (n: number) => n >= min();
  const v: Proof = {
    delivered: enough(all.delivered) ? all.delivered : null,
    medianMinutes: enough(speed.n) ? Math.max(1, Math.round(speed.median)) : null,
    withinHour: enough(speed.n) ? speed.hour : null,
    sample: speed.n,
    reviews: rv.n >= Math.ceil(min() / 2) ? { count: rv.n, avg: Math.round(rv.avg * 10) / 10 } : null,
  };
  cache = { at: Date.now(), v };
  return v;
}
