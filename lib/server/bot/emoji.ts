// The bot's emoji. Each slot has an ordinary emoji and, once the admin picks one, a premium (custom) emoji that replaces it
// in messages and on buttons. The admin sets them from Telegram, in their own chat with the bot:
//   /emoji                     lists the slots and how each looks now
//   /emoji cart 🛒              (sent with a premium emoji) uses that emoji for the slot
//   /emoji cart -              back to the ordinary emoji
//   /emojilogos                optional: a pack of our own for service logos the chosen pack lacks (see logos.ts)
//   /emojipack <pack name>      fills every slot whose ordinary emoji is in that custom-emoji pack (from t.me/addemoji/<name>)
// They are kept in the settings table (key bot_emoji). BOT_EMOJI in the environment (JSON {"cart": "<custom emoji id>"})
// is a starting point the panel values override.
import type { Product } from "@/lib/catalog";
import { shelfOf } from "@/lib/shelves";
import { db } from "../db";
import { logoIds, productIcon } from "./logos";
import { premiumOff, retryPremium, type Button } from "./telegram";

export const SLOTS = {
  brand: "✨", shop: "🛍", cart: "🛒", card: "💳", ok: "✅", wait: "⏳", box: "📦", gift: "🎁", support: "💬",
  back: "↩️", home: "🏠", lock: "🔒", bolt: "⚡️", star: "⭐️", warn: "⚠️", receipt: "🧾", phone: "📱", tag: "🎟",
  site: "🌐", key: "🔑", mail: "📧", user: "👤", fire: "🔥", cancel: "✖️", next: "◀️", prev: "▶️",
  ai: "🤖", design: "🎨", music: "🎧", learn: "📚", soft: "💻", social: "👥", vpn: "🛡", other: "🧩",
} as const;
export type Slot = keyof typeof SLOTS;

const g = globalThis as unknown as { __acc_emoji?: { at: number; ids: Partial<Record<Slot, string>> } };

function fromEnv(): Partial<Record<Slot, string>> {
  try { return JSON.parse(process.env.BOT_EMOJI || "{}"); } catch { return {}; }
}

/** Custom emoji ids per slot (cached for a minute). */
export async function emojiIds(): Promise<Partial<Record<Slot, string>>> {
  const c = g.__acc_emoji;
  if (c && Date.now() - c.at < 60_000) return c.ids;
  let saved: Partial<Record<Slot, string>> = {};
  try {
    const sql = await db();
    const [r] = await sql`select value from settings where key = 'bot_emoji'`;
    saved = (r?.value ?? {}) as Partial<Record<Slot, string>>;
  } catch { /* no database: plain emoji */ }
  const ids = { ...fromEnv(), ...saved };
  for (const k of Object.keys(ids) as Slot[]) if (!ids[k] || !(k in SLOTS)) delete ids[k];
  g.__acc_emoji = { at: Date.now(), ids };
  return ids;
}

export async function saveEmoji(patch: Partial<Record<Slot, string | null>>) {
  const sql = await db();
  const [r] = await sql`select value from settings where key = 'bot_emoji'`;
  const next: Record<string, string> = { ...((r?.value ?? {}) as Record<string, string>) };
  for (const [k, v] of Object.entries(patch)) { if (v) next[k] = v; else delete next[k]; }
  await sql`insert into settings (key, value) values ('bot_emoji', ${sql.json(next)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  g.__acc_emoji = undefined;
  retryPremium();
  return next;
}

/** One message's emoji: e("cart") is the premium emoji tag when one is set, else the ordinary emoji. */
export async function emojiKit() {
  const off = premiumOff();
  const ids = off ? {} : await emojiIds();
  const own = off ? {} : await logoIds();
  const e = (s: Slot) => (ids[s] ? `<tg-emoji emoji-id="${ids[s]}">${SLOTS[s]}</tg-emoji>` : SLOTS[s]);
  /** A callback button: with a premium icon when the slot has one, else the ordinary emoji in front of the text. */
  const b = (s: Slot | null, text: string, data: string): Button => ({ text, plain: s ? `${SLOTS[s]} ${text}` : text, icon: s ? ids[s] : undefined, callback_data: data });
  const link = (s: Slot | null, text: string, url: string): Button => ({ text, plain: s ? `${SLOTS[s]} ${text}` : text, icon: s ? ids[s] : undefined, url });
  /** A button that opens the Mini App (the store inside Telegram, see webapp.ts) at `url`. */
  const app = (s: Slot | null, text: string, url: string): Button => ({ text, plain: s ? `${SLOTS[s]} ${text}` : text, icon: s ? ids[s] : undefined, web_app: { url } });
  /** A product's service logo in text, or `otherwise` while custom emoji are off. */
  const logo = (p: Product, otherwise: string = e("star")) => (off ? otherwise : `<tg-emoji emoji-id="${productIcon(p, own)}">⭐️</tg-emoji>`);
  /** A product's button: its service logo, else an icon for its category. */
  const prod = (p: Product, text: string, data: string): Button => ({ ...b(shelfOf(p), text, data), icon: off ? undefined : productIcon(p, own) });
  return { e, b, link, app, ids, logo, prod };
}
export type Kit = Awaited<ReturnType<typeof emojiKit>>;
