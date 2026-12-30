// A small Telegram Bot API client for the shop bot (lib/server/bot). Messages are HTML. Premium (custom) emoji in the
// text and on buttons need the bot owner to have Telegram Premium (or a Fragment username); when Telegram refuses them,
// the same message is sent again with the plain emoji, and custom emoji stay off for an hour.
//
// Environment:
//   TELEGRAM_BOT_TOKEN   Token from @BotFather (falls back to ALERT_TELEGRAM_TOKEN: the same bot sends the admin alerts).
//   ALERT_TELEGRAM_API   Another Bot API address, for a server that cannot reach api.telegram.org.

export const botToken = () => process.env.TELEGRAM_BOT_TOKEN || process.env.ALERT_TELEGRAM_TOKEN || "";
const base = () => (process.env.ALERT_TELEGRAM_API || "https://api.telegram.org").replace(/\/$/, "");

/** `text` is shown next to the custom emoji `icon`; `plain` (text with an ordinary emoji) is shown when custom emoji are off. */
export type Button = { text: string; plain?: string; icon?: string; callback_data?: string; url?: string; web_app?: { url: string }; copy_text?: { text: string } };
export type Keyboard = Button[][];
type Result<T = unknown> = { ok: boolean; result?: T; description?: string; error_code?: number; parameters?: { retry_after?: number } };

const g = globalThis as unknown as { __acc_bot_plain_until?: number };
/** Custom emoji were refused a moment ago: send plain ones until this time. */
export const premiumOff = () => (g.__acc_bot_plain_until ?? 0) > Date.now();
/** Try custom emoji again right away (the admin just changed them, perhaps after getting Telegram Premium). */
export const retryPremium = () => { g.__acc_bot_plain_until = 0; };

export async function call<T = unknown>(method: string, body: Record<string, unknown>, timeoutMs = 15000): Promise<Result<T>> {
  const token = botToken();
  if (!token) return { ok: false, description: "no token" };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${base()}/bot${token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: ctl.signal, body: JSON.stringify(body),
    });
    return (await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }))) as Result<T>;
  } catch (e) {
    return { ok: false, description: (e as Error).message };
  } finally { clearTimeout(t); }
}

/** <tg-emoji> tags back to their plain emoji, and button icons dropped. */
const plainText = (html: string) => html.replace(/<tg-emoji emoji-id="[^"]*">([^<]*)<\/tg-emoji>/g, "$1");
const wire = (kb: Keyboard | undefined, premium: boolean) => kb?.map((row) => row.map(({ text, plain, icon, ...b }) =>
  premium && icon ? { ...b, text, icon_custom_emoji_id: icon } : { ...b, text: plain ?? text }));
const usesPremium = (html: string, kb?: Keyboard) => html.includes("<tg-emoji") || !!kb?.some((r) => r.some((b) => b.icon));
/** Telegram refuses custom emoji the bot may not use with a 400 that names them. */
const premiumRefused = (r: Result) => !r.ok && r.error_code === 400 && !/parse entities/i.test(r.description ?? "") && /emoji|entit|icon|premium/i.test(r.description ?? "");

/** Sends (or, with messageId, edits) an HTML message; retries once with plain emoji when custom emoji are refused. */
async function post(method: "sendMessage" | "editMessageText", chatId: number, html: string, kb?: Keyboard, extra: Record<string, unknown> = {}) {
  const premium = usesPremium(html, kb) && !premiumOff();
  const body = (fancy: boolean) => ({
    chat_id: chatId, text: (fancy ? html : plainText(html)).slice(0, 4096), parse_mode: "HTML", link_preview_options: { is_disabled: true },
    ...(kb ? { reply_markup: { inline_keyboard: wire(kb, fancy) } } : {}), ...extra,
  });
  let r = await call<{ message_id: number }>(method, body(premium));
  if (premium && premiumRefused(r)) {
    g.__acc_bot_plain_until = Date.now() + 3600_000;
    console.error("[bot] custom emoji refused, sending plain emoji for an hour:", r.description);
    r = await call(method, body(false));
  }
  if (!r.ok && !/not modified/.test(r.description ?? "")) console.error(`[bot] ${method}`, r.description);
  return r;
}

export const send = (chatId: number, html: string, kb?: Keyboard, extra?: Record<string, unknown>) => post("sendMessage", chatId, html, kb, extra);

/** Replaces a message the bot sent (menus move in place); sends a new one when it can't be edited any more. */
export async function edit(chatId: number, messageId: number, html: string, kb?: Keyboard) {
  const r = await post("editMessageText", chatId, html, kb, { message_id: messageId });
  if (!r.ok && !/not modified/.test(r.description ?? "")) return send(chatId, html, kb);
  return r;
}

export const answer = (callbackId: string, text?: string) => call("answerCallbackQuery", { callback_query_id: callbackId, ...(text ? { text } : {}) });

/** A file the customer sent (a receipt photo), at most `max` bytes. */
export async function download(fileId: string, max: number): Promise<Buffer | null> {
  const f = await call<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
  if (!f.ok || !f.result?.file_path || (f.result.file_size ?? 0) > max) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`${base()}/file/bot${botToken()}/${f.result.file_path}`, { cache: "no-store", signal: ctl.signal });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length <= max ? buf : null;
  } catch { return null; } finally { clearTimeout(t); }
}

/** Text for HTML messages. */
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
