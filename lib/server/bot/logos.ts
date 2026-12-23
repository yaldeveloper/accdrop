// The service logos (ChatGPT, Gemini, Spotify…) shown beside products in the bot, as premium emoji. Most come from the pack
// the shop chose (PACK, from t.me/addemoji/IconsEmoji_JABA). A product without a logo there shows an icon for its category
// (SHELF_ICONS, from t.me/addemoji/tgmacicons).
//
// Optional: the shop's own pack for the services PACK doesn't have. Telegram needs every custom emoji to belong to a pack, so the bot makes one from public/bot-emoji/*.png (the site's logos,
// 100×100 on a white tile, so black marks stay readable on a dark theme). The admin sends /emojilogos once, and again after
// logos are added here. The pack belongs to the admin who sent the command and anyone can add it: t.me/addemoji/<name>.
import type { Product } from "@/lib/catalog";
import { logoOf } from "@/lib/logos";
import { shelfOf, type Shelf } from "@/lib/shelves";
import { siteUrl } from "../crypto";
import { db } from "../db";
import { call } from "./telegram";

/** Custom emoji ids of the chosen pack, by logo name (public/logos). They win over the shop's own pack. */
const PACK: Record<string, string> = {
  youtube: "5321505140199418151", instagram: "5364310996179503764", tiktok: "5391044040860906456",
  x: "5233376087777501917", telegram: "5364125616801073577", discord: "5233582387941630314",
  twitch: "5233333563306301418", pinterest: "5368456936700263949", linkedin: "5321272434576355870",
  github: "5319084384962248505", chatgpt: "5310259124817134249", gemini: "5321197740800120767",
  grok: "5319288443153445517", midjourney: "5310161156613110960", claude: "5321196473784773037",
  perplexity: "5321199630585732877", figma: "5352668512366115705", google: "5321244246705989720",
  apple: "5318795767454923927", playstation: "5363934885893389858", xbox: "5366104999724072406",
  steam: "5318801707394695066", googleplay: "5366085865644768099", netflix: "5366477429223209600",
  spotify: "5233578612665375810", applemusic: "5318890501548570977", soundcloud: "5366186127361326004",
  amazon: "5319204558147188648",
};
const SHELF_ICONS: Record<Shelf, string> = {
  ai: "5258093637450866522", design: "5258215635996908355", music: "5258289810082111221",
  learn: "5258334872878980409", soft: "5258330865674494479", social: "5258513401784573443",
  vpn: "5258476306152038031", gift: "5470041305616759456", other: "5226513232549664618",
};

/** Names in public/bot-emoji. The position is the position in the pack: only ever add at the end. */
const LOGOS = [
  "adobe", "amazon", "apple", "applemusic", "autodesk", "bitdefender", "canva", "capcut", "chatgpt", "claude",
  "copilot", "coursera", "crunchyroll", "cursor", "deepseek", "deezer", "discord", "duolingo", "elevenlabs",
  "envato", "evernote", "expressvpn", "figma", "freepik", "gemini", "github", "githubcopilot", "google",
  "googleplay", "grammarly", "grok", "hbo", "instagram", "jetbrains", "kaspersky", "kling", "linkedin", "lovable",
  "malwarebytes", "manus", "meta", "microsoft", "midjourney", "netflix", "nordvpn", "notion", "nvidia", "paramount",
  "perplexity", "pinterest", "playstation", "primevideo", "protonvpn", "quizlet", "replit", "roblox", "runway",
  "skillshare", "soundcloud", "spotify", "steam", "suno", "surfshark", "telegram", "tidal", "tiktok", "todoist",
  "tradingview", "twitch", "ubisoft", "udemy", "windows", "windsurf", "wordpress", "x", "xbox", "youtube", "zoom",
];

type Ids = Record<string, string>;
const g = globalThis as unknown as { __acc_logos?: { at: number; ids: Ids }; __acc_logos_busy?: boolean };

/** Custom emoji id per logo name (cached for a minute). */
export async function logoIds(): Promise<Ids> {
  const c = g.__acc_logos;
  if (c && Date.now() - c.at < 60_000) return c.ids;
  let ids: Ids = c?.ids ?? {};
  try {
    const sql = await db();
    const [r] = await sql`select value from settings where key = 'bot_logos'`;
    ids = (r?.value ?? {}) as Ids;
  } catch { /* no database: no logos */ }
  g.__acc_logos = { at: Date.now(), ids };
  return ids;
}

const logoName = (p: Product) => logoOf(p)?.replace(/^.*\/|\.svg$/g, "") ?? "";

/** The custom emoji of a product: its logo, or the icon of its category. */
export const productIcon = (p: Product, own: Ids) => PACK[logoName(p)] ?? own[logoName(p)] ?? SHELF_ICONS[shelfOf(p)];

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** One Bot API call that waits when Telegram asks to slow down. */
async function patient<T>(method: string, body: Record<string, unknown>) {
  for (let i = 0; ; i++) {
    const r = await call<T>(method, body, 60_000);
    const wait = r.parameters?.retry_after;
    if (r.ok || !wait || wait > 120 || i >= 4) return r;
    await pause((wait + 1) * 1000);
  }
}
type StickerSet = { stickers: { custom_emoji_id?: string }[] };
const input = (name: string) => ({ sticker: `${siteUrl()}/bot-emoji/${name}.png`, format: "static", emoji_list: ["⭐"], keywords: [name] });

/** Makes the pack, or adds the logos it doesn't have yet, and saves the ids. Takes a minute or two: run it in the background. */
export async function buildLogos(owner: number): Promise<{ name: string; count: number; total: number } | { error: string }> {
  if (g.__acc_logos_busy) return { error: "already running" };
  g.__acc_logos_busy = true;
  try {
    const me = await call<{ username: string }>("getMe", {});
    if (!me.ok || !me.result) return { error: me.description ?? "getMe" };
    const name = `accdrop_logos_by_${me.result.username}`;
    const read = () => patient<StickerSet>("getStickerSet", { name });
    let set = await read();
    if (!set.ok && !/invalid|not found/i.test(set.description ?? "")) return { error: set.description ?? "getStickerSet" };
    let failed = "";
    if (!set.ok) {
      const r = await patient("createNewStickerSet", { user_id: owner, name, title: "AccDrop | accdrop.ir", sticker_type: "custom_emoji", stickers: [input(LOGOS[0])] });
      if (!r.ok) return { error: r.description ?? "createNewStickerSet" };
      set = await read();
    }
    // In order and one at a time, so a logo's place in the pack is its place in LOGOS. Stops at the first failure.
    for (const logo of LOGOS.slice(set.result?.stickers.length ?? LOGOS.length)) {
      const r = await patient("addStickerToSet", { user_id: owner, name, sticker: input(logo) });
      if (!r.ok) { failed = `${logo}: ${r.description}`; break; }
    }
    set = await read();
    const ids: Ids = {};
    (set.result?.stickers ?? []).forEach((s, i) => { if (LOGOS[i] && s.custom_emoji_id) ids[LOGOS[i]] = s.custom_emoji_id; });
    const count = Object.keys(ids).length;
    if (count) {
      const sql = await db();
      await sql`insert into settings (key, value) values ('bot_logos', ${sql.json(ids)})
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
      g.__acc_logos = undefined;
    }
    if (failed) console.error("[bot] logo pack", failed);
    return failed && !count ? { error: failed } : { name, count, total: LOGOS.length };
  } finally { g.__acc_logos_busy = false; }
}
