// Publishes products KP (or LittleFox) starts selling after the first read of its list, with generic text, so the shop keeps up with KP
// without anyone adding them by hand. They are hand-delivered (the admin orders them in KP's panel with the customer's
// details), priced once at cost + ~38% at the current Tether rate, and follow KP's stock through a link (Product.links);
// edit the text, price or delivery in the admin product panel. Each KP product is imported at most once.
import type { CatalogPatch } from "@/lib/catalog-sync";
import type { DeliveryType } from "@/lib/catalog";
import { duration, fa } from "@/lib/format";
import { usdtRate } from "./crypto";
import type { Ext, Slot } from "./sync";

type Sql = Awaited<ReturnType<typeof import("./db").db>>;

const strip = (s: string) => s.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();
/** «🧠 هوش مصنوعی ❤️GEMINI PRO — Gemini Pro 3 Months» → name «Gemini Pro 3 Months», brand «GEMINI PRO». */
export function titleOf(raw: string): { name: string; maker: string } {
  const parts = raw.split(/\s[—–-]\s/);
  const tail = strip(parts[parts.length - 1]) || strip(raw);
  const head = strip(parts.length > 1 ? parts[parts.length - 2] : "").replace(/^(AI|هوش مصنوعی|VPN)\s+/i, "").replace(/^(AI|هوش مصنوعی|VPN)\s+/i, "").trim();
  const first = head.split(" ")[0]?.toLowerCase() ?? "";
  // The part after the dash is often just «1 month»: keep the brand in front unless the tail already names it.
  const name = !head || tail.toLowerCase().includes(first) ? tail : `${head} ${tail}`;
  return { name: name.slice(0, 80), maker: (head || tail.split(" ")[0]).slice(0, 40) };
}
export const typeOf = (e: Ext): DeliveryType => (e.note === "needs_info" ? (/@|username|یوزرنیم|آیدی تلگرام/i.test(e.info ?? "") ? "username" : "own") : "ready");
const categoryOf = (raw: string) => (/AI|هوش مصنوعی|GPT|Gemini|Grok|Claude/i.test(raw) ? "ai" : /spotify|tidal|music|موزیک/i.test(raw) ? "music" : "work");
/** Selling price in USDT: cost + 38% + 0.3, up to the next 0.1. */
export const sellUsdt = (cost: number) => Math.ceil((cost * 1.38 + 0.3) * 10 - 1e-9) / 10;

/** LittleFox names carry warranty codes: «ChatGPT PLUS for 30 days | UPI (W1H)» → «ChatGPT PLUS for 30 days | UPI». */
const tidy = (n: string) => n.replace(/\s*\((?:W|FW|NW|BH)[A-Z0-9]*\)/g, "").replace(/\s*\|\s*BH\d*D\b/g, "").trim();

/** The supplier's own warranty phrase («ضمانت یک روز», «بدون ضمانت») is a claim of the supplier, not ours: it stays out of titles. */
const noWarranty = (n: string) => n.replace(/\s*(?:بدون\s+)?ضمانت.*$/u, "").trim();
/** The duration the supplier's name states («1M», «3 months», «30 D», «۶ ماهه»), as a plan label; undefined when it states none
 *  (never guessed: «10M tokens» is a size, not months). */
export function durationLabel(raw: string): string | undefined {
  const n = raw.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const y = /(?<![\d.])(\d+)\s*(?:years?|yr|سال)/i.exec(n);
  if (y) return Number(y[1]) === 1 ? "یک ساله" : `${fa(y[1])} ساله`;
  const m = /(?<![\d.])(\d+)\s*(?:months?|mo)\b/i.exec(n) ?? /(?<![\d.])(\d+)\s*ماه/.exec(n) ?? /(?<![\d.])(\d+)\s*M\b(?!\s*tokens?)/.exec(n);
  if (m) return duration(m[1]);
  const d = /(?<![\d.])(\d+)\s*(?:days?|D)\b/i.exec(n) ?? /(?<![\d.])(\d+)\s*روز/.exec(n);
  if (d) return `${fa(d[1])} روزه`;
}

/** `src` is the supplier ("kp" or "lf"). KP: only what appears after its first read (the shop was built from that list).
 *  LittleFox: everything in stock the first time too. The sync no longer calls this for LittleFox (its products are chosen
 *  by hand in lib/catalog/products/littlefox.ts); the "lf" branch stays for rows an earlier import already saved. */
/** The store does not sell VPNs: never imported, whatever the supplier lists. */
export const isVpn = (name: string) => /vpn|surfshark|windscribe|express\s?vpn|\bhma\b|nord|proton|\bwarp\b|proxy|فیلترشکن|وی\s?پی\s?ان/i.test(name);

/** A readable page address from the product's Latin name, kept unique by the supplier's id: "ChatGPT Plus 1 Month" → chatgpt-plus-1-month-kp-692.
 *  A name with no Latin letters keeps the id alone; /{id} also redirects to the slug (app/[slug]/page.tsx). */
export function slugOf(name: string, id: string) {
  const words = name.toLowerCase().replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const max = 47 - id.length, base = words.length <= max ? words : words.slice(0, max).replace(/-[^-]*$/, "");
  return /[a-z]/.test(base) ? `${base}-${id}` : id;
}

/** The copy of an auto-imported product, from the supplier's own data. */
function buildPatch(src: "kp" | "lf", e: Ext, toman: number): { name: string; patch: Omit<CatalogPatch, "id"> } {
  const t0 = titleOf(noWarranty(tidy(e.name)));
  const name = t0.name, maker = src === "lf" ? (e.maker || t0.maker).slice(0, 40) : t0.maker;
  const id = `${src}-${e.id}`;
  const t = src === "lf" ? "ready" : typeOf(e);
  const patch: Omit<CatalogPatch, "id"> = {
    isNew: true,
    product: {
      name, maker, category: categoryOf(e.name), kind: "sub", monogram: name.slice(0, 2).toUpperCase(), etaMinutes: 120,
      description: `${name}؛ سفارش شما توسط تیم اک‌دراپ انجام می‌شود.`, use: maker,
      includes: ["تحویل توسط تیم اک‌دراپ", "پیگیری سفارش در حساب شما"],
      // The duration only when the supplier's name states it; otherwise the name itself, which the page shows without one.
      plans: { "1": { [t]: toman } }, labels: { "1": durationLabel(tidy(e.name)) ?? name }, axis: "نوع",
      links: { [`1|${t}`]: { src, id: e.id } },
      deliver: "بعد از پرداخت، تیم اک‌دراپ سفارش شما را انجام می‌دهد و نتیجه را در صفحه سفارش نشان می‌دهد.",
    } as CatalogPatch["product"],
    content: { slug: slugOf(name, id), faName: name, intro: `${name} با قیمت مناسب از اک‌دراپ. بعد از پرداخت، تیم ما سفارش شما را انجام می‌دهد.`, forWho: [] },
  };
  return { name, patch };
}

/** Keeps the price of an imported product on the supplier's cost (same formula as at import, current Tether rate).
 *  `autoToman` remembers the price we set last: a price that differs from it was edited in the panel and is never touched.
 *  Rows saved before the marker existed are adopted only when their price is within 3% of the formula, so a hand-set price stays. */
async function repriceImported(sql: Sql, src: "kp" | "lf", list: Ext[]) {
  const { rate } = await usdtRate({ network: false });
  if (!(rate > 0)) return;
  const rows = await sql`select id, data from products where id like ${src + "-%"} and data->>'isNew' = 'true'`;
  for (const r of rows) {
    const d = r.data as { autoToman?: number; product?: { plans?: Record<string, Record<string, number>>; links?: Record<string, { src: string; id: string }> } };
    const link = Object.entries(d.product?.links ?? {}).find(([k, v]) => k.startsWith("1|") && v.src === src);
    if (!link || !d.product?.plans) continue;
    const t = link[0].slice(2), cur = d.product.plans["1"]?.[t];
    const e = list.find((x) => x.id === link[1].id);
    if (!e?.cost || !(e.cost > 0) || !(cur > 0)) continue;
    const want = Math.ceil((sellUsdt(e.cost) * rate) / 10_000) * 10_000;
    const off = Math.abs(want - cur) / cur;
    let next: number | null = null;
    if (d.autoToman !== undefined) { if (d.autoToman === cur && off >= 0.02) next = want; }
    else if (off <= 0.03) { await sql`update products set data = ${sql.json({ ...d, autoToman: cur } as never)} where id = ${r.id}`; continue; }
    if (next === null) continue;
    const data = { ...d, autoToman: next, product: { ...d.product, plans: { ...d.product.plans, "1": { ...d.product.plans["1"], [t]: next } } } };
    await sql`update products set data = ${sql.json(data as never)} where id = ${r.id}`;
  }
}

/** VPNs that an earlier import already published are hidden (the order history keeps them). */
async function hideVpns(sql: Sql, src: "kp" | "lf") {
  const rows = await sql`select id, data from products where id like ${src + "-%"} and coalesce(data->'product'->>'hidden', 'false') <> 'true'`;
  for (const r of rows) {
    const d = r.data as { product?: Record<string, unknown> };
    if (!d.product || !isVpn(`${d.product.name ?? ""} ${d.product.maker ?? ""}`)) continue;
    await sql`update products set data = ${sql.json({ ...d, product: { ...d.product, hidden: true } } as never)} where id = ${r.id}`;
  }
}

/** Rows saved before the copy was cleaned up still carry the old generic intro. Rewrite their text only (never price, links or
 *  anything an admin may have edited: a row whose intro was changed by hand no longer matches and is left alone). */
async function refreshOldCopy(sql: Sql, src: "kp" | "lf", list: Ext[]) {
  const rows = await sql`select id, data from products where id like ${src + "-%"} and data->'content'->>'intro' like '% را با قیمت مناسب از اکدراپ بخر.%'`;
  for (const r of rows) {
    const e = list.find((x) => `${src}-${x.id}` === r.id);
    if (!e) continue;
    const old = r.data as { product: Record<string, unknown>; content: Record<string, unknown> };
    const { patch } = buildPatch(src, e, 0);
    const np = patch.product as unknown as Record<string, unknown>;
    const keep = { plans: old.product.plans, links: old.product.links };
    const next = { ...old, product: { ...old.product, ...np, ...keep }, content: { ...old.content, ...patch.content } };
    await sql`update products set data = ${sql.json(next as never)} where id = ${r.id}`;
  }
}

export async function importNewProducts(sql: Sql, src: "kp" | "lf", list: Ext[], mapped: Slot[]): Promise<{ slot: Slot; line: string }[]> {
  await refreshOldCopy(sql, src, list).catch(() => {});
  await hideVpns(sql, src).catch(() => {});
  await repriceImported(sql, src, list).catch(() => {});
  const used = new Set(mapped.filter((s) => s.src === src).map((s) => s.extId));
  const fresh = src === "lf"
    ? await sql`select ext_id from supplier_seen where src = 'lf' and not imported and first_seen > now() - interval '14 days'`
    : await sql`select ext_id from supplier_seen s where src = 'kp' and not imported
        and first_seen > now() - interval '14 days'
        and first_seen > (select min(first_seen) + interval '1 hour' from supplier_seen s2 where s2.src = 'kp')`;
  const ids = new Set(fresh.map((r) => String(r.ext_id)));
  const todo = list.filter((e) => ids.has(e.id) && !used.has(e.id) && e.cost && e.cost > 0 && !isVpn(`${e.name} ${e.maker ?? ""}`) && (src === "kp" || e.available));
  if (!todo.length) return [];
  const { rate } = await usdtRate({ network: false });
  if (!(rate > 0)) return [];
  const out: { slot: Slot; line: string }[] = [];
  for (const e of todo) {
    const t = src === "lf" ? "ready" : typeOf(e);
    const toman = Math.ceil((sellUsdt(e.cost!) * rate) / 10_000) * 10_000;
    const id = `${src}-${e.id}`;
    const { name, patch } = buildPatch(src, e, toman);
    const done = await sql`insert into products (id, data) values (${id}, ${sql.json({ ...patch, autoToman: toman } as never)}) on conflict (id) do nothing returning id`;
    await sql`update supplier_seen set imported = true where src = ${src} and ext_id = ${e.id}`;
    if (!done.length) continue;
    out.push({ slot: { productId: id, plan: `1~${t}`, src, extId: e.id, linked: true }, line: `🆕 محصول جدید از ${src === "lf" ? "LittleFox" : "KP"} روی سایت آمد: ${name} (${Math.round(toman / 1000)} هزار تومان). متن و قیمت را در پنل ادمین بررسی کن.` });
  }
  return out;
}
