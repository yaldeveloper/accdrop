// Card-to-card payments: the card customers transfer to. In order of precedence:
//   1. the card saved by the admin in /admin/card (settings table, key 'card'),
//   2. the environment:  CARD_NUMBER  16 digits (spaces or dashes are fine)   CARD_HOLDER  name on the card   CARD_BANK  bank name
//   3. the shop's own card below.
// The number, holder and bank always come from one of these as a whole, so a page never shows one card's number with
// another card's name. An environment number that is not 16 digits or fails the card checksum (Luhn) switches card payments
// off, so a typo never reaches a customer; the panel refuses such a number before saving it.
import { db, dbUrl } from "./db";

export type CardInfo = { number: string; holder: string; bank: string };
export type CardSource = "panel" | "env" | "default";

export const luhn = (d: string) => {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
};

const DEFAULT = { number: "6219861805968541", holder: "دانیال درودی", bank: "بانک سامان" };

let warned = false;
function envCard(): { card: CardInfo | null; source: CardSource } {
  const env = (process.env.CARD_NUMBER ?? "").replace(/[\s-]/g, "");
  if (!env) return { card: DEFAULT, source: "default" };
  if (!/^\d{16}$/.test(env) || !luhn(env)) {
    if (!warned) { warned = true; console.error("[card] CARD_NUMBER is not a valid 16-digit card number; card payments are off"); }
    return { card: null, source: "env" };
  }
  return { card: { number: env, holder: (process.env.CARD_HOLDER ?? "").trim(), bank: (process.env.CARD_BANK ?? "").trim() }, source: "env" };
}

const valid = (c: Partial<CardInfo> | null | undefined): c is CardInfo => !!c && /^\d{16}$/.test(String(c.number)) && luhn(String(c.number)) && !!String(c.holder ?? "").trim();

// The saved card is read at most every 20 seconds per server process, and at once after the admin saves a new one.
const g = globalThis as unknown as { __acc_card?: { v: (CardInfo & { at?: string }) | null; t: number } };
async function savedCard(): Promise<(CardInfo & { at?: string }) | null> {
  if (g.__acc_card && Date.now() - g.__acc_card.t < 20_000) return g.__acc_card.v;
  let v: (CardInfo & { at?: string }) | null = null;
  try {
    if (dbUrl()) {
      const sql = await db();
      const [r] = await sql`select value from settings where key = 'card'`;
      v = valid(r?.value) ? r.value : null;
    }
  } catch (e) {
    console.error("[card] saved card not read", (e as Error).message);
    if (g.__acc_card) return g.__acc_card.v; // keep the last one known rather than switching cards on a database hiccup
  }
  g.__acc_card = { v, t: Date.now() };
  return v;
}

/** The card customers pay to now, or null when card payments are off. */
export async function cardInfo(): Promise<CardInfo | null> {
  const s = await savedCard();
  if (s) return { number: s.number, holder: s.holder, bank: s.bank };
  return envCard().card;
}

/** Admin: the card in use and where it comes from. */
export async function adminCard(): Promise<{ card: CardInfo | null; source: CardSource; at?: string }> {
  const s = await savedCard();
  if (s) return { card: { number: s.number, holder: s.holder, bank: s.bank }, source: "panel", at: s.at };
  return envCard();
}

const toEn = (v: unknown) => String(v ?? "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** Admin: saves the card customers pay to. The number must be 16 digits and pass the card checksum. */
export async function saveCard(v: Partial<CardInfo>, by: string): Promise<{ error: "bad_number" | "bad_holder" } | { ok: true }> {
  const number = toEn(v.number).replace(/[\s-]/g, "");
  const holder = String(v.holder ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const bank = String(v.bank ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!/^\d{16}$/.test(number) || !luhn(number)) return { error: "bad_number" };
  if (holder.length < 2) return { error: "bad_holder" };
  const sql = await db();
  const value = { number, holder, bank, at: new Date().toISOString(), by };
  await sql`insert into settings (key, value) values ('card', ${sql.json(value)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  console.log(`[card] card changed in the panel to ****${number.slice(-4)}`);
  g.__acc_card = { v: value, t: Date.now() };
  return { ok: true };
}
