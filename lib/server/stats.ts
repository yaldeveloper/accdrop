// The shop's own visit statistics: anonymous events from lib/analytics.ts (sent to /api/ev), kept in Postgres for 90 days.
// Each visitor is a random id made in their browser. No IP, mobile, account, email or order details are stored.
// Purchases and revenue are not taken from these events: they come from the orders table, so nothing is counted twice.
import { db } from "./db";

/** Events stored. Anything else a browser sends is dropped. */
export const STORED = ["page_view", "view_item", "add_to_cart", "begin_checkout", "add_payment_info", "payment_submitted", "search", "support_opened"] as const;
type Stored = (typeof STORED)[number];
const isStored = (n: unknown): n is Stored => typeof n === "string" && (STORED as readonly string[]).includes(n);

export const KEEP_DAYS = 90;
const MAX_BATCH = 30;
const ID = /^[a-z0-9]{8,24}$/;
const UNSAFE = /@|(\+?98|0)9\d{9}|\d{16}/;
export const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|axios|go-http/i;

const text = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t && !UNSAFE.test(t) ? t : null;
};

/** Where a visit came from, as one short word: instagram, google, telegram, torob… or the referring site's host. */
export function sourceOf(ref: unknown): string | null {
  const r = text(ref, 120)?.toLowerCase();
  if (!r) return null;
  const host = r.replace(/^https?:\/\//, "").split(/[/?#]/)[0].replace(/^(www|m|l|lm)\./, "");
  if (!host) return null;
  if (/(^|\.)instagram\.com$|^ig$/.test(host) || r === "instagram") return "instagram";
  if (/(^|\.)google\./.test(host) || r === "google") return "google";
  if (/(^|\.)(t\.me|telegram\.(org|me))$/.test(host) || r === "telegram") return "telegram";
  if (/(^|\.)torob\.com$/.test(host) || r === "torob") return "torob";
  if (/(^|\.)emalls\.ir$/.test(host)) return "emalls";
  if (/(^|\.)(bing\.com|duckduckgo\.com|yandex\.\w+)$/.test(host)) return "search";
  if (/(^|\.)(twitter\.com|x\.com|t\.co)$/.test(host)) return "x";
  if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return "whatsapp";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
  if (/(^|\.)accdrop\.ir$/.test(host) || host === "localhost") return null;
  return host.slice(0, 40);
}

export type Incoming = { v?: unknown; s?: unknown; d?: unknown; e?: unknown };

/** Saves one batch from a browser in a single insert. Returns how many events were kept. */
export async function recordEvents(b: Incoming) {
  const vid = typeof b.v === "string" && ID.test(b.v) ? b.v : null;
  const sid = typeof b.s === "string" && ID.test(b.s) ? b.s : null;
  if (!vid || !sid || !Array.isArray(b.e)) return 0;
  const device = b.d === "mobile" ? "mobile" : "desktop";
  const rows = b.e.slice(0, MAX_BATCH).flatMap((x) => {
    const e = (x ?? {}) as Record<string, unknown>;
    if (!isStored(e.n)) return [];
    const path = (text(e.p, 120) ?? "").split(/[?#]/)[0];
    if (path.startsWith("/admin")) return [];
    const value = typeof e.val === "number" && Number.isFinite(e.val) && e.val >= 0 && e.val < 1e12 ? Math.round(e.val) : null;
    const item = e.n === "search" ? text(e.i, 40)?.toLowerCase() ?? null : typeof e.i === "string" && /^[\w.-]{1,60}$/.test(e.i) ? e.i : null;
    if (e.n === "search" && !item) return [];
    return [{ vid, sid, name: e.n, path, item, source: e.n === "page_view" ? sourceOf(e.src) : null, device, value }];
  });
  if (!rows.length) return 0;
  const sql = await db();
  await sql`insert into site_events ${sql(rows, "vid", "sid", "name", "path", "item", "source", "device", "value")}`;
  return rows.length;
}

/** Drops raw events older than KEEP_DAYS. Called by the sync cron; cheap thanks to the index on `at`. */
export async function purgeEvents() {
  const sql = await db();
  const r = await sql`delete from site_events where at < now() - make_interval(days => ${KEEP_DAYS})`;
  return r.count;
}

const TZ = "Asia/Tehran";

/** Everything the admin's statistics page shows, for the last `days` days (1 = today since midnight, Tehran time). */
export async function siteStats(days: number) {
  const sql = await db();
  const d = Math.min(KEEP_DAYS, Math.max(1, Math.round(days)));
  // Start of the range: midnight in Tehran, d-1 days ago.
  const [{ since }] = await sql`select (date_trunc('day', now() at time zone ${TZ}) - make_interval(days => ${d - 1})) at time zone ${TZ} as since`;
  const [tot] = await sql`
    select count(distinct sid) filter (where name = 'page_view')::int as visits,
           count(distinct vid) filter (where name = 'page_view')::int as visitors,
           count(*) filter (where name = 'page_view')::int as pages,
           count(distinct sid) filter (where name = 'page_view' and device = 'mobile')::int as mobile,
           count(distinct sid) filter (where name = 'view_item')::int as s_item,
           count(distinct sid) filter (where name = 'add_to_cart')::int as s_cart,
           count(distinct sid) filter (where name = 'begin_checkout')::int as s_checkout,
           count(distinct sid) filter (where name = 'add_payment_info')::int as s_order,
           count(distinct sid) filter (where name = 'payment_submitted')::int as s_paid
    from site_events where at >= ${since}`;
  const daily = await sql`
    select to_char(at at time zone ${TZ}, 'YYYY-MM-DD') as day, count(distinct sid)::int as visits, count(distinct vid)::int as visitors
    from site_events where at >= ${since} and name = 'page_view' group by 1 order by 1`;
  const products = await sql`
    select item, count(distinct sid) filter (where name = 'view_item')::int as views, count(distinct sid) filter (where name = 'add_to_cart')::int as carts
    from site_events where at >= ${since} and item is not null and name in ('view_item', 'add_to_cart') group by item order by views desc, carts desc limit 15`;
  const sources = await sql`
    select coalesce(source, 'direct') as source, count(*)::int as visits from (
      select distinct on (sid) sid, source from site_events where at >= ${since} and name = 'page_view' order by sid, at
    ) s group by 1 order by 2 desc limit 10`;
  const pages = await sql`
    select path, count(*)::int as views from site_events where at >= ${since} and name = 'page_view' group by path order by views desc limit 10`;
  const searches = await sql`
    select item as term, count(*)::int as n, bool_and(coalesce(value, 0) = 0) as empty
    from site_events where at >= ${since} and name = 'search' and item is not null group by item order by n desc limit 12`;
  const [ord] = await sql`
    select count(*) filter (where created_at >= ${since})::int as created,
           count(*) filter (where paid_at >= ${since} and status in ('paid', 'activating', 'active'))::int as paid,
           coalesce(sum(total) filter (where paid_at >= ${since} and status in ('paid', 'activating', 'active')), 0)::bigint as revenue
    from orders where created_at >= ${since} or paid_at >= ${since}`;
  const sold = await sql`
    select l.product_id as item, count(*)::int as n, sum(l.price)::bigint as revenue
    from order_lines l join orders o on o.code = l.order_code
    where o.paid_at >= ${since} and o.status in ('paid', 'activating', 'active') group by 1 order by 2 desc limit 15`;
  return {
    days: d, keepDays: KEEP_DAYS,
    visits: tot.visits, visitors: tot.visitors, pageViews: tot.pages, mobile: tot.mobile,
    funnel: { visits: tot.visits, item: tot.s_item, cart: tot.s_cart, checkout: tot.s_checkout, order: tot.s_order, submitted: tot.s_paid },
    orders: { created: ord.created, paid: ord.paid, revenue: Number(ord.revenue) },
    daily: daily.map((r) => ({ day: r.day as string, visits: r.visits as number, visitors: r.visitors as number })),
    products: products.map((r) => ({ id: r.item as string, views: r.views as number, carts: r.carts as number })),
    sold: sold.map((r) => ({ id: r.item as string, n: r.n as number, revenue: Number(r.revenue) })),
    sources: sources.map((r) => ({ source: r.source as string, visits: r.visits as number })),
    pages: pages.map((r) => ({ path: r.path as string, views: r.views as number })),
    searches: searches.map((r) => ({ term: r.term as string, n: r.n as number, empty: !!r.empty })),
  };
}
export type SiteStats = Awaited<ReturnType<typeof siteStats>>;
