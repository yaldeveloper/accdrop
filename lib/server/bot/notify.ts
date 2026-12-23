// Tells a customer on Telegram when their order moves: receipt received, receipt not found, payment approved, delivered
// (with what was delivered, under a spoiler), canceled or refunded. Sent to the bot chat linked to the order's mobile,
// for orders placed in the bot or on the site. Each state is sent once. Never throws and never delays the caller.
import { db } from "../db";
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
