// «خبرم کن» in the bot: a customer taps an option that is out of stock and gets one message when it can be bought again.
// Requests are kept per chat (no phone number needed) and checked by the cron after each stock sync, so it doesn't matter
// whether the supplier or the admin brought the option back.
import { isOut, linePrice, optionLabel, planKeys, productById, type DeliveryType } from "@/lib/catalog";
import { money } from "@/lib/format";
import { termOf } from "@/lib/terms";
import { loadCatalog } from "../catalog";
import { db } from "../db";
import { emojiKit } from "./emoji";
import { botToken, esc, send } from "./telegram";

/** Messages per run, so a popular option coming back can't hold up the cron; the rest go on the next run. */
const PER_RUN = 100;

/** The options this chat waits for, as «product|plan|delivery». */
export async function waitsOf(chat: number): Promise<Set<string>> {
  const sql = await db();
  const rows = await sql`select product_id, plan, delivery from bot_restock where chat_id = ${chat}`;
  return new Set(rows.map((r) => `${r.product_id}|${r.plan}|${r.delivery}`));
}

/** Turns the request for one option on, or off when it was on. True when it is now on. */
export async function toggleWait(chat: number, id: string, plan: string, type: string): Promise<boolean> {
  const sql = await db();
  const off = await sql`delete from bot_restock where chat_id = ${chat} and product_id = ${id} and plan = ${plan} and delivery = ${type} returning 1`;
  if (off.length) return false;
  await sql`insert into bot_restock (chat_id, product_id, plan, delivery) values (${chat}, ${id}, ${plan}, ${type}) on conflict do nothing`;
  return true;
}

/** Tells everyone whose option is back in stock, once each. Returns how many were told. */
export async function notifyRestocks(): Promise<number> {
  if (!botToken()) return 0;
  const sql = await db();
  await sql`delete from bot_restock where created_at < now() - interval '180 days'`; // too old to still be wanted
  const rows = await sql`select r.* from bot_restock r join bot_chats c on c.chat_id = r.chat_id left join users u on u.mobile = c.mobile
    where not coalesce(u.blocked, false) order by r.created_at`;
  if (!rows.length) return 0;
  await loadCatalog(true);
  const back = rows.filter((r) => {
    const p = productById(r.product_id);
    return !p.hidden && p.plans[r.plan as keyof typeof p.plans]?.[r.delivery as DeliveryType] !== undefined && !isOut(p, r.plan, r.delivery);
  }).slice(0, PER_RUN);
  if (!back.length) return 0;
  const k = await emojiKit();
  let told = 0;
  for (const r of back) {
    // Taken first, so two runs at the same moment send it once.
    const mine = await sql`delete from bot_restock where chat_id = ${r.chat_id} and product_id = ${r.product_id} and plan = ${r.plan} and delivery = ${r.delivery} returning 1`;
    if (!mine.length) continue;
    const p = productById(r.product_id);
    const type = r.delivery as DeliveryType;
    const price = linePrice({ id: p.id, plan: r.plan, type });
    const res = await send(Number(r.chat_id), [
      `${k.e("ok")} <b>موجود شد</b>`, "",
      `${k.logo(p)} <b>${esc(p.name)}</b> | ${esc(termOf(p, r.plan) || optionLabel(p, r.plan))}`,
      `قیمت: <b>${money(price)} تومان</b>`, "",
      "خواسته بودید وقتی موجود شد خبرتان کنیم.",
    ].join("\n"), [
      [k.b("cart", "خرید", `o:${p.id}:${(planKeys(p) as string[]).indexOf(r.plan)}:${type}`)],
      [k.b("home", "منوی اصلی", "home")],
    ]);
    if (res.ok) told++;
    // Kept for the next run unless the customer blocked the bot or the chat is gone.
    else if (res.error_code !== 403 && res.error_code !== 400) {
      await sql`insert into bot_restock (chat_id, product_id, plan, delivery, created_at) values (${r.chat_id}, ${r.product_id}, ${r.plan}, ${r.delivery}, ${r.created_at}) on conflict do nothing`;
    }
  }
  return told;
}
