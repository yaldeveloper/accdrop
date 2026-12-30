// Postgres connection and schema. Works with any Postgres (Neon / Vercel Postgres, an Iranian host, or local).
// Set DATABASE_URL (or POSTGRES_URL). Tables are created on first use, so no migration step is needed to start.
import postgres from "postgres";

const g = globalThis as unknown as { __acc_sql?: postgres.Sql; __acc_schema?: Promise<void> };

export const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

function client() {
  const url = dbUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!g.__acc_sql) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    g.__acc_sql = postgres(url, { ssl: local ? false : "require", max: 5, idle_timeout: 20, onnotice: () => {} });
  }
  return g.__acc_sql;
}

const SCHEMA = `
create table if not exists users (
  mobile text primary key,
  name text not null default '',
  email text not null default '',
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  mobile text not null references users(mobile) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists discounts (
  code text primary key,
  rate numeric not null,
  active boolean not null default true,
  uses int not null default 0,
  max_uses int,
  created_at timestamptz not null default now()
);
create table if not exists orders (
  code text primary key,
  mobile text not null references users(mobile),
  status text not null,
  subtotal bigint not null,
  discount bigint not null default 0,
  total bigint not null,
  discount_code text,
  authority text,
  ref_id text,
  card_pan text,
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  activated_at timestamptz
);
create index if not exists orders_mobile on orders(mobile);
create index if not exists orders_status on orders(status);
create index if not exists orders_authority on orders(authority);
create table if not exists order_lines (
  id serial primary key,
  order_code text not null references orders(code) on delete cascade,
  idx int not null,
  product_id text not null,
  plan text not null,
  delivery text not null,
  price bigint not null,
  email text,
  username text,
  secret text,
  delivered_at timestamptz
);
create index if not exists order_lines_order on order_lines(order_code);
create table if not exists gift_codes (
  id serial primary key,
  product_id text not null,
  plan text not null,
  code text not null unique,
  line_id int references order_lines(id),
  added_at timestamptz not null default now(),
  used_at timestamptz
);
create index if not exists gift_codes_free on gift_codes(product_id, plan) where line_id is null;
create table if not exists resellers (
  mobile text primary key references users(mobile),
  business text not null,
  kind text not null,
  link text not null default '',
  volume text not null,
  note text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create table if not exists tickets (
  id serial primary key,
  mobile text not null references users(mobile),
  topic text not null,
  subject text not null,
  order_code text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_mobile on tickets(mobile);
create index if not exists tickets_status on tickets(status);
create table if not exists ticket_messages (
  id serial primary key,
  ticket_id int not null references tickets(id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists ticket_messages_ticket on ticket_messages(ticket_id);
alter table orders add column if not exists pay_method text not null default 'card';
alter table order_lines add column if not exists seats int not null default 1;
alter table order_lines add column if not exists ip text;
alter table order_lines add column if not exists late_alerted_at timestamptz;
create table if not exists products (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists chats (
  id serial primary key,
  visitor text not null unique,
  mobile text,
  name text not null default '',
  page text not null default '',
  status text not null default 'open',
  unread_admin int not null default 0,
  unread_user int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chats_status on chats(status, updated_at desc);
create table if not exists chat_messages (
  id serial primary key,
  chat_id int not null references chats(id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_chat on chat_messages(chat_id, id);
create table if not exists reviews (
  id serial primary key,
  product_id text not null,
  mobile text not null references users(mobile),
  name text not null default '',
  rating int not null,
  body text not null,
  status text not null default 'pending',
  verified boolean not null default false,
  reply text not null default '',
  created_at timestamptz not null default now(),
  unique (product_id, mobile)
);
create index if not exists reviews_product on reviews(product_id, status);
create table if not exists posts (
  slug text primary key,
  title text not null,
  excerpt text not null default '',
  body text not null default '',
  tags text not null default '',
  products text not null default '',
  cover text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table posts add column if not exists keyword text not null default '';
alter table orders add column if not exists invoice jsonb;
alter table orders add column if not exists tax_id text not null default '';
alter table orders add column if not exists partner boolean not null default false;
create table if not exists legal_profiles (
  mobile text primary key references users(mobile),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists supplier_map (
  product_id text not null,
  plan text not null,
  supplier_id int not null,
  primary key (product_id, plan)
);
create table if not exists supplier_stock (
  product_id text not null,
  plan text not null,
  src text not null,
  ext_id text not null,
  cost numeric,
  base_cost numeric,
  available boolean not null default true,
  stock int,
  note text,
  state jsonb,
  checked_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  primary key (product_id, plan)
);
create table if not exists supplier_seen (
  src text not null,
  ext_id text not null,
  name text not null default '',
  cost numeric,
  available boolean not null default true,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (src, ext_id)
);
alter table supplier_seen add column if not exists imported boolean not null default false;
create table if not exists sync_runs (
  id serial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger text not null default '',
  summary jsonb
);
alter table order_lines add column if not exists supply_ref text;
alter table order_lines add column if not exists supply_cost numeric;
alter table order_lines add column if not exists num jsonb;
alter table order_lines add column if not exists combo text;
alter table users add column if not exists password_hash text;
-- Card-to-card payments: what the customer reported (card digits, tracking number, time) and the admin's decision.
alter table orders add column if not exists transfer jsonb;
-- The customer asked to cancel before delivery (guarantee page): automatic delivery stops and the admin refunds.
alter table orders add column if not exists cancel_requested_at timestamptz;
-- When the buyer was asked on Telegram to review what they received (lib/server/bot/notify.ts › askForReviews).
alter table orders add column if not exists review_asked_at timestamptz;
create table if not exists order_receipts (
  order_code text primary key references orders(code) on delete cascade,
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists orders_review on orders(status) where status = 'review';
create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);
-- Anonymous visits and shop steps (lib/server/stats.ts). No IP, account or personal data; kept 90 days.
create table if not exists site_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  vid text not null,
  sid text not null,
  name text not null,
  path text not null default '',
  item text,
  source text,
  device text not null default '',
  value bigint
);
create index if not exists site_events_at on site_events(at);
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
-- Telegram shop bot (lib/server/bot): one row per private chat, linked to an account once the customer shares their number.
create table if not exists bot_chats (
  chat_id bigint primary key,
  tg_user bigint not null,
  mobile text references users(mobile),
  name text not null default '',
  username text not null default '',
  state jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bot_chats_mobile on bot_chats(mobile);
-- Friend referrals and store credit (lib/server/referral.ts). Each account gets a short code for its invite link; an account
-- created from that link remembers who invited it.
alter table users add column if not exists ref_code text unique;
alter table users add column if not exists referred_by text references users(mobile);
alter table users add column if not exists referred_at timestamptz;
create index if not exists users_referred_by on users(referred_by) where referred_by is not null;
-- Store credit paid on an order. It counts against the balance while the order is open or paid, and comes back by itself
-- when the order is canceled or refunded.
alter table orders add column if not exists credit bigint not null default 0;
-- Credit given to an account: a referral reward (ref = the invited friend's mobile, so each friend rewards once) or an
-- admin adjustment. The balance is these entries minus the credit paid on orders that are not canceled or refunded.
create table if not exists credit_entries (
  id serial primary key,
  mobile text not null references users(mobile),
  amount bigint not null,
  kind text not null,
  ref text,
  order_code text,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists credit_entries_mobile on credit_entries(mobile);
create unique index if not exists credit_entries_once on credit_entries(kind, ref) where kind = 'referral';
-- The last order state each customer was told about on Telegram, so each one is sent once.
create table if not exists bot_order_notes (
  order_code text primary key references orders(code) on delete cascade,
  sig text not null,
  at timestamptz not null default now()
);
-- Options out of stock that a bot chat asked to hear about (lib/server/bot/restock.ts); the row goes once the message is sent.
create table if not exists bot_restock (
  chat_id bigint not null references bot_chats(chat_id) on delete cascade,
  product_id text not null,
  plan text not null,
  delivery text not null,
  created_at timestamptz not null default now(),
  primary key (chat_id, product_id, plan, delivery)
);
`;

/** The SQL client, after making sure the tables exist. */
export async function db() {
  const sql = client();
  if (!g.__acc_schema) g.__acc_schema = sql.unsafe(SCHEMA).then(() => undefined).catch((e) => { g.__acc_schema = undefined; throw e; });
  await g.__acc_schema;
  return sql;
}
