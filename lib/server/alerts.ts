// Admin alerts from the supplier sync (lib/server/sync.ts): an option the supplier ran out of, a big supplier price move
// and a supplier wallet running low. They always show in /admin/supplier; with a Telegram bot set up they are also sent
// there, once per event (not on every run).
//
// Environment (optional):
//   ALERT_TELEGRAM_TOKEN   Bot token from @BotFather.
//   ALERT_TELEGRAM_CHAT    Chat id to send to (your own id, or a private group/channel the bot is in).
//   ALERT_TELEGRAM_API     Another Bot API address, for a server that cannot reach api.telegram.org (default that).

export const alertsConfigured = () => !!(process.env.ALERT_TELEGRAM_TOKEN && process.env.ALERT_TELEGRAM_CHAT);

/** Sends the alerts in one Telegram message. Never throws; returns whether it was delivered. */
export async function sendAlerts(lines: string[], title = "⚠️ اک‌دراپ: همگام‌سازی تأمین‌کننده‌ها"): Promise<boolean> {
  if (!lines.length || !alertsConfigured()) return false;
  const base = (process.env.ALERT_TELEGRAM_API || "https://api.telegram.org").replace(/\/$/, "");
  const text = [title, "", ...lines.slice(0, 30), lines.length > 30 ? `… و ${lines.length - 30} مورد دیگر` : ""].join("\n").trim();
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(`${base}/bot${process.env.ALERT_TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: ctl.signal,
      body: JSON.stringify({ chat_id: process.env.ALERT_TELEGRAM_CHAT, text: text.slice(0, 4000), disable_web_page_preview: true }),
    });
    return r.ok;
  } catch (e) {
    console.error("alerts", (e as Error).message);
    return false;
  } finally { clearTimeout(t); }
}

/** One order event for the admin on Telegram (a receipt to check, a supplier purchase that failed), with a link to the
 *  order in the panel. Never waits for Telegram and never throws. */
export function orderAlert(title: string, orderCode: string, lines: string[]) {
  if (!alertsConfigured()) return;
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  void sendAlerts([`سفارش ${orderCode}`, ...lines, "", `${site}/admin/orders/${orderCode}`], title);
}
