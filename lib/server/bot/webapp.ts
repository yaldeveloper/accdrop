// The bot's Mini App: the store itself (accdrop.ir) opened inside Telegram from the menu button beside the chat's text box
// or from «باز کردن فروشگاه» in the bot. Telegram hands the page signed launch data (initData); a customer whose Telegram
// account already shared its phone number with the bot (bot_chats.mobile) is signed in from it, with no password.
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
import { createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "../crypto";
import { botToken, call } from "./telegram";

export type WebAppUser = { id: number; first_name?: string; username?: string };

/** The Telegram user in `initData`, when its signature is the bot's and it is at most `maxAge` seconds old. */
export function verifyInitData(initData: string, token = botToken(), maxAge = 86400): { user: WebAppUser; startParam?: string } | null {
  if (!token || !initData || initData.length > 4096) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash") ?? "";
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  params.delete("hash");
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const want = createHmac("sha256", secret).update(check).digest();
  if (!timingSafeEqual(want, Buffer.from(hash, "hex"))) return null;
  const at = Number(params.get("auth_date"));
  if (!at || Math.abs(Date.now() / 1000 - at) > maxAge) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "null") as WebAppUser | null;
    if (!user || typeof user.id !== "number") return null;
    return { user, startParam: params.get("start_param") ?? undefined };
  } catch { return null; }
}

/** Where the Mini App opens: the store's home page. */
export const webAppUrl = () => `${siteUrl()}/`;
/** Telegram opens only https pages as a Mini App; on a local site the bot shows an ordinary link instead. */
export const webAppOn = () => webAppUrl().startsWith("https://");

const g = globalThis as unknown as { __acc_menu_set?: string };
/** Puts «فروشگاه» beside the text box of every chat with the bot, opening the Mini App. Once per process (and again when
 *  the address changes); deploy/telegram-bot.sh sets it too. */
export async function ensureMenuButton() {
  const url = webAppUrl();
  if (!webAppOn() || g.__acc_menu_set === url) return;
  g.__acc_menu_set = url;
  const r = await call("setChatMenuButton", { menu_button: { type: "web_app", text: "فروشگاه", web_app: { url } } });
  if (!r.ok) { g.__acc_menu_set = undefined; console.error("[bot] setChatMenuButton", r.description); }
}
