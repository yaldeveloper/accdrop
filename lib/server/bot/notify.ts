// Tells a customer on Telegram when their order moves: receipt received, receipt not found, payment approved, delivered
// (with what was delivered, under a spoiler), canceled or refunded. Sent to the bot chat linked to the order's mobile,
// for orders placed in the bot or on the site. Each state is sent once. Never throws and never delays the caller.
import { db } from "../db";
import { productById } from "@/lib/catalog";
import { loadCatalog } from "../catalog";
import { loadOrders } from "../orders";
import { siteUrl } from "../crypto";
import { emojiKit } from "./emoji";
import { orderText } from "./index";
import { botToken, esc, send } from "./telegram";

export function notifyOrder(code: string) {
  if (!botToken()) return;
  void run(code).catch((e) => console.error("[bot] notify", code, (e as Error).message));
}

async function run(code: string) {
  const sql = await db();
  const [o] = await loadOrders({ code });
  if (!o) return;
  const [chat] = await sql`select chat_id from bot_chats where mobile = ${o.mobile} order by updated_at desc limit 1`;
  if (!chat) return;
  const delivered = o.lines.filter((l) => l.secret || l.deliveredAt).length;
  const sig = [o.status, delivered, o.status === "pending" || o.status === "review" ? o.transfer?.at ?? "" : "", o.status === "pending" ? o.transfer?.rejectedAt ?? "" : ""].join("|");
  // Remember the state first, so two callers at the same moment send it once.
  const fresh = await sql`insert into bot_order_notes (order_code, sig) values (${code}, ${sig})
    on conflict (order_code) do update set sig = excluded.sig, at = now() where bot_order_notes.sig <> excluded.sig returning order_code`;
  if (!fresh.length) return;
  const k = await emojiKit();
  const { e, b, link } = k;
  let title = "";
  let note = "";
  // Everything handed over but not yet marked delivered by the admin reads as delivered to the customer.
  const all = delivered === o.lines.length && ["paid", "activating"].includes(o.status);
  switch (all ? "active" : o.status) {
    case "review": title = `${e("receipt")} <b>رسید سفارش ${o.code} دریافت شد</b>`; note = "بعد از تأیید واریز، همین‌جا خبر می‌دهیم."; break;
    case "pending":
      if (!o.transfer?.rejected) return;
      title = `${e("warn")} <b>واریز سفارش ${o.code} پیدا نشد</b>`;
      note = `دلیل: ${esc(o.transfer.rejected)}\nاگر واریز کرده‌اید، رسید درست را دوباره بفرستید.`; break;
    case "paid": case "activating":
      title = delivered ? `${e("gift")} <b>بخشی از سفارش ${o.code} تحویل شد</b>` : `${e("ok")} <b>پرداخت سفارش ${o.code} تأیید شد</b>`;
      note = delivered ? "بقیه سفارش در حال آماده‌سازی است." : "سفارش در حال آماده‌سازی است و بعد از تحویل همین‌جا خبر می‌دهیم."; break;
    case "active": title = `${e("gift")} <b>سفارش ${o.code} تحویل شد</b>`; note = o.lines.some((l) => l.secret) ? "روی متن پنهان بزنید تا دیده شود. راهنمای استفاده در صفحه سفارش است." : "راهنمای استفاده در صفحه سفارش است."; break;
    case "canceled": title = `${e("cancel")} <b>سفارش ${o.code} لغو شد</b>`; break;
    case "refunded": title = `${e("ok")} <b>مبلغ سفارش ${o.code} برگشت داده شد</b>`; break;
  }
  if (!title) return;
  const kb = [
    ...(o.status === "pending" ? [[b("card", "ارسال دوباره رسید", `pay:${o.code}`)]] : []),
    [link("site", "صفحه سفارش در سایت", `${siteUrl()}/orders/${o.code}`)],
    [b("box", "سفارش‌های من", "my")],
  ];
  await send(Number(chat.chat_id), orderText(k, o, title) + (note ? `\n\n${note}` : ""), kb);
}

/** Days after delivery when a buyer is asked for a review: long enough to have really used it. REVIEW_ASK_DAYS, default 3. */
const askDays = () => Math.max(1, Number(process.env.REVIEW_ASK_DAYS) || 3);

/**
 * Asks buyers on Telegram what they think of what they received, once per order, some days after delivery (called by
 * the cron). Only delivered orders that were not canceled or refunded, only buyers linked to the bot, and only for
 * products they have not reviewed yet. The button opens the review form on the order page, where the review is saved
 * as a verified purchase. Returns how many were asked.
 */
export async function askForReviews(limit = 20) {
  if (!botToken()) return 0;
  const sql = await db();
  const due = await sql`select o.code, o.mobile, c.chat_id from orders o
    join lateral (select chat_id from bot_chats where mobile = o.mobile order by updated_at desc limit 1) c on true
    where o.status = 'active' and o.review_asked_at is null and o.cancel_requested_at is null
      and o.activated_at < now() - make_interval(days => ${askDays()}) and o.activated_at > now() - interval '30 days'
    order by o.activated_at limit ${limit}`;
  if (!due.length) return 0;
  await loadCatalog();
  const k = await emojiKit();
  let asked = 0;
  for (const d of due) {
    // Marked first, so a slow Telegram never makes the next tick ask twice.
    const mine = await sql`update orders set review_asked_at = now() where code = ${d.code} and review_asked_at is null returning code`;
    if (!mine.length) continue;
    const ids = await sql`select distinct l.product_id from order_lines l where l.order_code = ${d.code}
      and not exists (select 1 from reviews r where r.mobile = ${d.mobile} and r.product_id = l.product_id)`;
    if (!ids.length) continue;
    const [o] = await loadOrders({ code: d.code });
    if (!o) continue;
    const names = [...new Set(o.lines.filter((l) => ids.some((x) => x.product_id === l.id)).map((l) => productById(l.id).name))];
    const what = names.length > 1 ? `${names.slice(0, -1).map(esc).join("، ")} و ${esc(names[names.length - 1])}` : esc(names[0] ?? "");
    const text = `${k.e("star")} <b>${what} چطور بود؟</b>\n\nچند روز از تحویل سفارش ${o.code} گذشته. اگر یک دقیقه وقت دارید، تجربه‌تان را بنویسید. نظرتان با برچسب «خرید تأییدشده» کنار همین محصول منتشر می‌شود و به خریدار بعدی کمک می‌کند.\n\nاگر مشکلی هست، به‌جای نظر، از صفحه سفارش تیکت بزنید تا همین حالا رسیدگی شود.`;
    const r = await send(Number(d.chat_id), text, [[k.link("star", "ثبت نظر", `${siteUrl()}/orders/${o.code}#review`)]]).catch(() => null);
    if (r?.ok) asked++;
  }
  return asked;
}
