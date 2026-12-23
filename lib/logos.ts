// Which logo file (public/logos/*.svg) identifies a product. The marks come from @lobehub/icons (MIT) and simple-icons (CC0)
// in their brand colours. Trademarks belong to their owners and are used only to identify the product being sold.
import type { Product } from "./catalog";

/** File names in public/logos, tried in order against the product's id, family, name and maker. */
const RULES: [string, RegExp][] = [
  ["chatgpt", /chatgpt|openai|\bsora\b|codex/], ["claude", /claude|anthropic/], ["perplexity", /perplexity/], ["grok", /grok|\bxai\b/],
  ["cursor", /cursor/], ["githubcopilot", /github copilot|^copilot/], ["copilot", /microsoft copilot/], ["adobe", /adobe|photoshop|creative cloud/],
  ["canva", /canva/], ["capcut", /capcut/], ["notion", /notion/], ["figma", /figma/], ["grammarly", /grammarly/], ["windows", /windows/],
  ["xbox", /xbox/], ["linkedin", /linkedin/], ["github", /github/], ["microsoft", /microsoft|office/], ["zoom", /\bzoom\b/], ["coursera", /coursera/],
  ["tidal", /tidal/], ["expressvpn", /expressvpn/], ["surfshark", /surfshark/], ["nordvpn", /nordvpn/], ["protonvpn", /proton ?vpn/],
  ["telegram", /telegram|^tg/], ["duolingo", /duolingo/], ["spotify", /spotify/], ["soundcloud", /soundcloud/], ["netflix", /netflix/],
  ["youtube", /youtube/], ["applemusic", /apple music/], ["apple", /itunes|apple|icloud/], ["elevenlabs", /elevenlabs/],
  ["googleplay", /google play/], ["steam", /steam/], ["playstation", /playstation|\bpsn\b/], ["discord", /discord/], ["udemy", /udemy/],
  ["skillshare", /skillshare/], ["midjourney", /midjourney/], ["suno", /\bsuno\b/], ["runway", /runway/], ["kling", /kling/], ["manus", /manus/],
  ["lovable", /lovable/], ["deepseek", /deepseek/], ["replit", /replit/], ["windsurf", /windsurf/], ["tradingview", /tradingview/],
  ["deezer", /deezer/], ["twitch", /twitch/], ["crunchyroll", /crunchyroll/], ["paramount", /paramount/], ["hbo", /\bhbo\b/], ["todoist", /todoist/],
  ["evernote", /evernote/], ["nvidia", /nvidia|geforce/], ["jetbrains", /jetbrains/], ["wordpress", /wordpress/], ["envato", /envato/],
  ["freepik", /freepik/], ["autodesk", /autodesk|autocad/], ["kaspersky", /kaspersky/], ["malwarebytes", /malwarebytes/], ["bitdefender", /bitdefender/],
  ["instagram", /instagram/], ["tiktok", /tiktok/], ["quizlet", /quizlet/], ["pinterest", /pinterest/], ["primevideo", /prime video/],
  ["amazon", /amazon/], ["ubisoft", /ubisoft/], ["roblox", /roblox/], ["x", /\bx premium|twitter/], ["meta", /\bmeta\b/],
  ["gemini", /gemini|google ai|\bveo\b|antigravity/], ["google", /google/],
];

const cache = new Map<string, string | null>();
/** Path of the product's logo, or null when we have no authentic mark for it (the page then shows its category icon). */
export function logoOf(p: Pick<Product, "id" | "family" | "name" | "maker">): string | null {
  const own = `${p.id} ${p.family ?? ""} ${p.name}`.toLowerCase(), key = `${own}|${p.maker}`;
  if (!cache.has(key)) {
    const f = RULES.find(([, re]) => re.test(own))?.[0] ?? RULES.find(([, re]) => re.test(p.maker.toLowerCase()))?.[0];
    cache.set(key, f ? `/logos/${f}.svg` : null);
  }
  return cache.get(key)!;
}
