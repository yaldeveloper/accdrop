// Card-to-card receipts on the admin's Telegram, with buttons to approve or reject them there, so a receipt sent late in
// the evening is not left waiting until the admin opens the panel. Every approval is still the admin's own: nothing here
// looks at the bank account. «Approve» asks once more before the order is marked paid (and delivered).
//
// The buttons need the shop bot to receive them: the alerts must go through the same bot (TELEGRAM_BOT_TOKEN unset or
// equal to ALERT_TELEGRAM_TOKEN) and its webhook must be registered (TELEGRAM_WEBHOOK_SECRET). Otherwise the alert goes
// out as before, as text with a link to the order in the panel. Only the admins in ALERT_TELEGRAM_CHAT and BOT_ADMIN_IDS
// can press them, in a private chat or in the admins' group.
import { money } from "@/lib/format";
import { alertsConfigured, orderAlert } from "../alerts";
import { siteUrl } from "../crypto";
import { db } from "../db";
import { reviewTransfer } from "../orders";
import { answer, call } from "./telegram";

type Btn = { text: string; callback_data: string };
type Query = { id: string; from: { id: number }; data?: string; message?: { message_id: number; chat: { id: number } } };

/** Shown to the customer when the admin rejects from Telegram (the panel takes any text). */
export const REJECT_REASONS = [
  "واریزی با این مبلغ در حساب پیدا نشد",
  "مبلغ واریزی با مبلغ سفارش یکی نیست",
  "رسید خوانا نیست یا مربوط به این سفارش نیست",
];

export const isAdmin = (userId: number) => [process.env.ALERT_TELEGRAM_CHAT, ...(process.env.BOT_ADMIN_IDS ?? "").split(/[,\s]+/)]
  .filter(Boolean).includes(String(userId));

export const reviewButtonsOn = () => alertsConfigured() && (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").length >= 16
  && (!process.env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN === process.env.ALERT_TELEGRAM_TOKEN);

const base = () => (process.env.ALERT_TELEGRAM_API || "https://api.telegram.org").replace(/\/$/, "");
const tehran = () => new Date().toLocaleTimeString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" });
const toman = (n: number) => `${money(n)} تومان`;

const main = (code: string): Btn[][] => [[
  { text: "✅ واریز را دیدم", callback_data: `rv:a:${code}` },
  { text: "❌ رد رسید", callback_data: `rv:n:${code}` },
]];
const done = (text: string): Btn[][] => [[{ text, callback_data: "rv:z" }]];

export type ReceiptAlert = { code: string; total: number; ref?: string; photo?: { mime: string; data: Buffer } };

/** The admin's alert for a new receipt: the receipt photo (when there is one) with the order and the amount, and the
 *  approve/reject buttons. Never throws and never holds up the customer. */
export async function sendReceiptAlert(a: ReceiptAlert) {
  const lines = [`مبلغ: ${toman(a.total)}`, a.ref ? `شماره پیگیری: ${a.ref}` : "", a.photo ? "" : "تصویر رسید ندارد (فقط شماره پیگیری)"].filter(Boolean);
  if (!reviewButtonsOn()) {
    orderAlert("💳 اک‌دراپ: رسید کارت‌به‌کارت برای بررسی", a.code, [...lines, a.photo ? "تصویر رسید پیوست شده" : "", "واریز را در حساب بانکی چک کن و در پنل تأیید یا رد کن."].filter(Boolean));
    return;
  }
  const text = [
    "💳 رسید کارت‌به‌کارت برای بررسی", "", `سفارش ${a.code}`, ...lines, "",
    "اول واریز دقیقاً همین مبلغ را در حساب بانکی ببین، بعد تأیید کن.", `${siteUrl()}/admin/orders/${a.code}`,
  ].join("\n");
  const markup = JSON.stringify({ inline_keyboard: main(a.code) });
  const chat = String(process.env.ALERT_TELEGRAM_CHAT);
  if (a.photo) {
    const form = new FormData();
    form.set("chat_id", chat);
    form.set("caption", text.slice(0, 1024));
    form.set("reply_markup", markup);
    form.set("photo", new Blob([new Uint8Array(a.photo.data)], { type: a.photo.mime }), `receipt-${a.code}.${a.photo.mime.split("/")[1]}`);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(`${base()}/bot${process.env.ALERT_TELEGRAM_TOKEN}/sendPhoto`, { method: "POST", body: form, cache: "no-store", signal: ctl.signal });
      if (r.ok) return;
      console.error("[review] sendPhoto", r.status, (await r.text().catch(() => "")).slice(0, 200));
    } catch (e) { console.error("[review] sendPhoto", (e as Error).message); }
    finally { clearTimeout(t); }
  }
  const r = await call("sendMessage", { chat_id: chat, text: text.slice(0, 4000), link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: main(a.code) } });
  if (!r.ok) console.error("[review] sendMessage", r.description);
}

/** Where the order stands now, for an alert whose order was already handled (in the panel, or by another admin). */
async function standing(code: string): Promise<string> {
  const sql = await db();
  const [o] = await sql`select status from orders where code = ${code}`;
  const s = String(o?.status ?? "");
  return s === "review" ? "" : s === "pending" ? "↩️ رد شده، منتظر رسید تازه" : s === "canceled" ? "لغو شده" : s === "refunded" ? "بازگشت وجه" : "✅ پرداخت تأیید شده";
}

/** A button on a receipt alert. */
export async function onReview(q: Query) {
  const [, act, code, n] = (q.data ?? "").split(":");
  const msg = q.message;
  if (!isAdmin(q.from.id)) return answer(q.id, "فقط ادمین می‌تواند رسید را بررسی کند.");
  if (act === "z" || !code || !msg) return answer(q.id);
  const keys = (kb: Btn[][]) => call("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: kb } });

  const now = await standing(code);
  if (now) { await keys(done(now)); return answer(q.id, "این سفارش قبلاً بررسی شده است."); }

  const sql = await db();
  const [o] = await sql`select total from orders where code = ${code}`;
  const total = Number(o?.total ?? 0);
  switch (act) {
    case "a": // approve: ask once more, with the amount on the button
      await keys([[{ text: `بله، ${toman(total)} رسیده است`, callback_data: `rv:y:${code}` }], [{ text: "برگشت", callback_data: `rv:b:${code}` }]]);
      return answer(q.id);
    case "y": {
      const ok = await reviewTransfer(code, true);
      await keys(done(ok ? `✅ تأیید شد · ${tehran()}` : (await standing(code)) || "انجام نشد، در پنل ببین"));
      return answer(q.id, ok ? "پرداخت تأیید شد و تحویل شروع شد." : "تأیید انجام نشد.");
    }
    case "n": // reject: pick the reason the customer will read
      await keys([...REJECT_REASONS.map((t, i) => [{ text: t, callback_data: `rv:r:${code}:${i}` }]), [{ text: "برگشت", callback_data: `rv:b:${code}` }]]);
      return answer(q.id, "دلیل رد به مشتری نشان داده می‌شود.");
    case "r": {
      const reason = REJECT_REASONS[Number(n)];
      if (!reason) return answer(q.id);
      const ok = await reviewTransfer(code, false, reason);
      await keys(done(ok ? `❌ رد شد · ${tehran()}` : (await standing(code)) || "انجام نشد، در پنل ببین"));
      return answer(q.id, ok ? "رد شد. مشتری می‌تواند رسید درست را بفرستد." : "رد انجام نشد.");
    }
    case "b":
      await keys(main(code));
      return answer(q.id);
  }
  return answer(q.id);
}
