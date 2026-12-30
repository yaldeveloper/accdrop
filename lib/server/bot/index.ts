// The shop's Telegram bot (@Accdropshop_bot): customers browse the same catalogue as the site, order with the same prices,
// stock and discount codes (lib/server/orders.ts), pay card to card and send the receipt as a photo or tracking number.
// The admin approves the receipt in /admin as for any site order; the bot then tells the customer, and hands over what
// was delivered (lib/server/bot/notify.ts).
//
// A Telegram user becomes a shop customer by sharing their phone number with Telegram's own «share contact» button: the
// number is the account (the same account as on the site, so orders show up in both places). Telegram has verified the
// number and the site has no SMS check, so an account linked here can't be claimed by registering on the site: its site
// password comes from the bot («رمز ورود به سایت»), which also signs out anyone who had registered the number before.
//
// Updates arrive by webhook (app/api/telegram/route.ts). Only private chats are served. The admin alerts and backups go to
// ALERT_TELEGRAM_CHAT and never pass through here.
import { DELIVERY, brandOf, etaText, guaranteeOf, isOut, linePrice, listed, optionLabel, ownAsk, planKeys, productById, soldOut, variantsOf, type DeliveryType, type Product } from "@/lib/catalog";
import { STATUS_TITLE, normalizeMobile, normalizeUsername, validMobile, validUsername, type Order } from "@/lib/account";
import { money, fa } from "@/lib/format";
import { SHELVES, SHELF_NOUN, shelfOf, shelves, type Shelf } from "@/lib/shelves";
import { namesVersion, score, searchProducts } from "@/lib/search";
import { termOf } from "@/lib/terms";
import { SITE } from "@/lib/site";
import { cardPrice, offersOf, onlyOpen, versionOf, versionsOf } from "@/lib/versions";
import { randomBytes } from "node:crypto";
import { adminSetPassword } from "../auth";
import { loadCatalog } from "../catalog";
import { cardInfo } from "../card";
import { siteUrl } from "../crypto";
import { db } from "../db";
import { hit } from "../limit";
import { PAY_HOURS, createOrder, discountRate, forCustomer, loadOrders, payOrder, submitTransfer } from "../orders";
import { SLOTS, emojiKit, saveEmoji, type Kit, type Slot } from "./emoji";
import { buildLogos } from "./logos";
import { ensureMenuButton, webAppOn, webAppUrl } from "./webapp";
import { isAdmin, onReview } from "./review";
import { partnerQuote } from "../reseller";
import { resellerScreen, showsResellerPanel } from "./reseller";
import { toggleWait, waitsOf } from "./restock";
import { answer, call, download, edit, esc, send, type Keyboard } from "./telegram";

// ----- Telegram update shapes (only the fields used here) -----
type TgUser = { id: number; first_name?: string; username?: string };
type Entity = { type: string; offset: number; length: number; custom_emoji_id?: string };
type TgMessage = {
  message_id: number; chat: { id: number; type: string }; from?: TgUser; text?: string; caption?: string;
  entities?: Entity[]; photo?: { file_id: string; file_size?: number; width: number }[];
  document?: { file_id: string; mime_type?: string; file_size?: number };
  contact?: { phone_number: string; user_id?: number };
};
export type Update = { update_id: number; message?: TgMessage; callback_query?: { id: string; from: TgUser; data?: string; message?: TgMessage } };

type Sel = { id: string; plan: string; type: DeliveryType; email?: string; username?: string };
type State = {
  /** What the next message from the customer answers. */
  step?: "contact" | "input" | "discount" | "receipt";
  sel?: Sel; discount?: string; order?: string;
  /** Where to go once the phone number is shared. */
  after?: "buy" | "my";
};
type Chat = { id: number; mobile: string | null; blocked: boolean; state: State; from: TgUser };
type Screen = { html: string; kb?: Keyboard };

const PAGE = 8;
const RECEIPT_MAX = 900_000;
const site = () => siteUrl();
/** A page of the store: opened as the Mini App inside Telegram when it can be, else as a link to the site. */
const page = (k: Kit, s: Slot | null, text: string, path: string) => (webAppOn() ? k.app(s, text, `${site()}${path}`) : k.link(s, text, `${site()}${path}`));

// ----- Chats -----
async function loadChat(id: number, from: TgUser): Promise<Chat> {
  const sql = await db();
  const [r] = await sql`insert into bot_chats (chat_id, tg_user, name, username) values (${id}, ${from.id}, ${(from.first_name ?? "").slice(0, 80)}, ${from.username ?? ""})
    on conflict (chat_id) do update set name = excluded.name, username = excluded.username, updated_at = now()
    returning mobile, state, coalesce((select blocked from users u where u.mobile = bot_chats.mobile), false) as blocked`;
  return { id, mobile: r.mobile ?? null, blocked: !!r.blocked, state: (r.state ?? {}) as State, from };
}
async function saveState(c: Chat, state: State) {
  c.state = state;
  const sql = await db();
  await sql`update bot_chats set state = ${sql.json(state as never)}, updated_at = now() where chat_id = ${c.id}`;
}

// ----- Text helpers -----
const toman = (n: number) => `${money(n)} تومان`;
const en = (v: string) => v.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const optName = (p: Product, plan: string) => termOf(p, plan) || optionLabel(p, plan);
const visible = (id: string) => { const p = productById(id); return p.hidden ? null : p; };
/** «ChatGPT» for a family of several versions, whose own name is one of them («ChatGPT Plus»). */
const familyName = (p: Product) => (variantsOf(p).length > 1 ? p.name.replace(versionOf(p), "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim() || p.name : p.name);
/** A guarantee after the label «گارانتی», which many of them already start with. */
const cover = (p: Product) => guaranteeOf(p).replace(/^گارانتی\s+/, "");
/** Callback data is limited to 64 bytes; ids in the catalogue are short, plans go by their position. */
const cb = (...parts: (string | number)[]) => parts.join(":").slice(0, 64);

// ----- Screens -----
/** A product family's row in a list: its name and what it starts at. */
function row(k: Kit, p: Product) {
  const { price, from } = cardPrice(p);
  return [k.prod(p, `${onlyOpen(p)?.name ?? familyName(p)} · ${variantsOf(p).every(soldOut) ? "ناموجود" : `${from ? "از " : ""}${toman(price)}`}`, cb("f", p.id))];
}

/** The customer's orders that still wait for a receipt, newest first. */
const unpaid = async (c: Chat) => (c.mobile ? (await loadOrders({ mobile: c.mobile, status: "pending", limit: 5 })).filter((o) => o.payMethod === "card") : []);

async function home(k: Kit, c: Chat): Promise<Screen> {
  const { e, b } = k;
  const name = c.from.first_name ?? "";
  const [[due], partner] = await Promise.all([unpaid(c), showsResellerPanel(c.mobile)]);
  return {
    html: [
      `${e("brand")} <b>اک‌دراپ</b>${name ? ` | سلام ${esc(name)}` : ""}`,
      "",
      "اشتراک‌های پرمیوم با پرداخت تومانی، همان قیمت و گارانتی سایت.",
      "",
      `${e("shop")} <b>دسته را انتخاب کنید</b> یا نام محصول را بنویسید (مثلاً «جمنای» یا «chatgpt»).`,
    ].join("\n"),
    kb: [
      ...(due ? [[b("card", `پرداخت سفارش ${due.code}`, cb("pay", due.code))]] : []),
      ...categories(k),
      ...(webAppOn() ? [[k.app("site", "باز کردن فروشگاه", webAppUrl())]] : []),
      [b("box", "سفارش‌های من", "my"), b("support", "پشتیبانی", "help")],
      ...(partner ? [[b("social", "پنل نمایندگی", "rs")]] : []),
      ...(webAppOn() ? [] : [[k.link("site", "سایت اک‌دراپ", site())]]),
    ],
  };
}

/** The shop's categories, two in a row. */
function categories(k: Kit): Keyboard {
  const list = shelves();
  return list.flatMap((_, i) => (i % 2 ? [] : [list.slice(i, i + 2).map((s) => k.b(s.key as Slot, s.title, cb("s", s.key, 0)))]));
}

function shop(k: Kit): Screen {
  const rows = [...categories(k), [k.b("home", "منوی اصلی", "home")]];
  return { html: `${k.e("shop")} <b>فروشگاه</b>\n\nدسته را انتخاب کنید:`, kb: rows };
}

function shelf(k: Kit, key: Shelf, page: number): Screen {
  const all = listed().filter((p) => shelfOf(p) === key);
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const rows: Keyboard = all.slice(page * PAGE, page * PAGE + PAGE).map((p) => row(k, p));
  const nav = [];
  if (page > 0) nav.push(k.b("prev", "قبلی", cb("s", key, page - 1)));
  if (page < pages - 1) nav.push(k.b("next", "بعدی", cb("s", key, page + 1)));
  if (nav.length) rows.push(nav);
  rows.push([k.b("back", "دسته‌ها", "home")]);
  return { html: `${k.e(key as Slot)} <b>${SHELVES[key]}</b>${pages > 1 ? ` (صفحه ${fa(page + 1)} از ${fa(pages)})` : ""}\n\nمحصول را انتخاب کنید:`, kb: rows };
}

/** A family's types (ChatGPT: Go, Plus, Business). A product sold in one type opens its options right away. */
async function family(k: Kit, c: Chat, p: Product): Promise<Screen> {
  const types = versionsOf(p);
  if (types.length < 2) return choices(k, c, p);
  const root = variantsOf(p).find((v) => !v.family) ?? p;
  return {
    html: `${k.logo(p)} <b>${esc(familyName(root))}</b>\n${esc(root.use || SHELF_NOUN[shelfOf(p)])}\n\nنوع را انتخاب کنید:`,
    kb: [
      ...types.map((t) => {
        const v = t.offers[0].p;
        return [k.prod(v, `${t.name} · ${t.out ? "ناموجود" : `از ${toman(t.price)}`}`, cb("v", v.id))];
      }),
      [k.b("back", "بازگشت", cb("s", shelfOf(p), 0)), k.b("home", "منوی اصلی", "home")],
    ],
  };
}

/** Everything one type (ChatGPT Plus) sells in one list: delivery method and duration, each at its price. One tap picks both.
 *  An option out of stock is there too: tapping it asks to be told when it is back (restock.ts), tapping again takes that back. */
async function choices(k: Kit, c: Chat, p: Product, note = "", mark: Slot = "warn"): Promise<Screen> {
  const all = variantsOf(p);
  const same = all.filter((v) => versionOf(v) === versionOf(p));
  const vs = same.length ? same : [p];
  const typed = versionsOf(p).length > 1;
  const items = vs.flatMap((v) => offersOf(v).flatMap((o) => planKeys(v).flatMap((plan, i) => (v.plans[plan]?.[o.type] === undefined ? [] : [{
    v, o, i, term: optName(v, plan), out: isOut(v, plan, o.type), price: linePrice({ id: v.id, plan, type: o.type }) }]))));
  const versions = vs.length > 1;
  const root = all.find((v) => !v.family) ?? p; // the family is named after its main product
  const waits = items.some((x) => x.out) ? await waitsOf(c.id) : new Set<string>();
  // What all rows share is said once above them, so the buttons stay short enough for a phone.
  const oneTerm = items.length > 1 && items.every((x) => x.term === items[0].term) ? items[0].term : "";
  const names = items.map((x) => [
    versions ? x.v.tier ?? x.v.name : "", offersOf(x.v).length > 1 ? x.o.title : "", oneTerm ? "" : x.term,
  ].filter(Boolean).join(" · ") || x.term);
  const pairs = !versions && items.length > 8;
  const bare = pairs || items.some((x, n) => `${names[n]} · ${toman(x.price)}`.length > 38);
  const buttons = items.map((x, n) => (x.out ? waits.has(`${x.v.id}|${planKeys(x.v)[x.i]}|${x.o.type}`)
    ? k.b("ok", `${names[n]} · خبر می‌دهیم`, cb("w", x.v.id, x.i, x.o.type))
    : k.b("cancel", `${names[n]} · ${pairs ? "" : "ناموجود · "}خبرم کن`, cb("w", x.v.id, x.i, x.o.type))
    : { ...(versions ? k.prod(x.v, "", "") : k.b(null, "", "")), text: `${names[n]} · ${bare ? money(x.price) : toman(x.price)}`, plain: undefined, callback_data: cb("o", x.v.id, x.i, x.o.type) }));
  const rows: Keyboard = pairs ? buttons.flatMap((_, i) => (i % 2 ? [] : [buttons.slice(i, i + 2)])) : buttons.map((x) => [x]);
  const about = versions
    ? vs.map((v) => `• <b>${esc(v.tier ?? v.name)}</b>: ${offersOf(v).map((o) => esc(o.title)).join(" یا ")}، گارانتی ${esc(cover(v))}`)
    : [p.description ? `${esc(short(p.description, 400))}\n` : null, `${k.e("bolt")} زمان تحویل: ${etaText(p)}`, `${k.e("lock")} گارانتی: ${esc(cover(p))}`,
      ...offersOf(p).map((o) => `${k.e("box")} ${esc(o.title)}: ${esc(o.detail)}`)];
  return {
    html: [
      note ? `${k.e(mark)} ${note}\n` : null,
      `${k.logo(p)} <b>${esc([familyName(root), typed ? versionOf(p) : ""].filter(Boolean).join(" "))}</b>`, versions ? "" : esc(p.use || SHELF_NOUN[shelfOf(p)]) + "\n",
      ...about, "",
      [oneTerm && `همه گزینه‌ها ${esc(oneTerm)} هستند.`, bare && "قیمت‌ها به تومان است.", "گزینه را انتخاب کنید:", items.some((x) => x.out) && "\nگزینه ناموجود را بزنید تا وقتی موجود شد، همین‌جا خبرتان کنیم."].filter(Boolean).join(" "),
    ].filter((x) => x !== null).join("\n"),
    kb: [...rows, [k.b("back", "بازگشت", typed ? cb("f", p.id) : cb("s", shelfOf(p), 0)), k.b("home", "منوی اصلی", "home")]],
  };
}

/** What a typed product name finds: the product itself when it is clear which one, else a list. Null when nothing matches. */
async function found(k: Kit, c: Chat, query: string): Promise<Screen | null> {
  const q = query.slice(0, 80);
  if (q.replace(/[^\p{L}\p{N}]/gu, "").length < 2) return null;
  const hits = searchProducts(q).filter((p) => !p.hidden);
  if (!hits.length) return null;
  const named = hits.filter((p) => score(p, q) >= 50);
  if (named.length === 1) return namesVersion(named[0], q) ? choices(k, c, named[0]) : family(k, c, named[0]);
  return {
    html: `${k.e("shop")} نتیجه جست‌وجوی «${esc(q)}»:`,
    kb: [...hits.slice(0, PAGE).map((p) => row(k, p)), [k.b("shop", "همه محصولات", "shop"), k.b("home", "منوی اصلی", "home")]],
  };
}

/** What the order will be, with the price it will be placed at. */
async function summary(k: Kit, c: Chat): Promise<Screen> {
  const s = c.state.sel!;
  const p = productById(s.id);
  const price = linePrice({ id: s.id, plan: s.plan, type: s.type });
  const rate = c.state.discount ? await discountRate(c.state.discount) : 0;
  const quote = await partnerQuote(c.mobile, [s]);
  const off = Math.max(Math.round((price * rate) / 1000) * 1000, quote ? price - quote[0] : 0);
  const offer = offersOf(p).find((o) => o.type === s.type);
  return {
    html: [
      `${k.e("cart")} <b>خلاصه سفارش</b>`, "",
      `محصول: ${k.logo(p, "")} <b>${esc(p.name)}</b>`,
      `گزینه: ${esc(optName(p, s.plan))}`,
      `تحویل: ${esc(offer?.title ?? DELIVERY[s.type].title)}`,
      offer?.detail ? `<i>${esc(offer.detail)}</i>` : null,
      `زمان تحویل: ${etaText(p)}`,
      `گارانتی: ${esc(cover(p))}`,
      s.email ? `${esc(ownAsk(p).short)}: <code>${esc(s.email)}</code>` : null,
      s.username ? `آیدی تلگرام: ${esc(s.username)}` : null,
      "",
      off ? `قیمت: ${toman(price)}\n${k.e("tag")} تخفیف: ${toman(off)}` : null,
      `${k.e("card")} مبلغ قابل پرداخت: <b>${toman(price - off)}</b>`,
      c.state.discount && !rate ? `\n${k.e("warn")} کد تخفیف «${esc(c.state.discount)}» معتبر نیست.` : null,
    ].filter((x) => x !== null).join("\n"),
    kb: [
      [k.b("ok", "ثبت سفارش و پرداخت", "buy")],
      [k.b("tag", c.state.discount ? "تغییر کد تخفیف" : "کد تخفیف دارم", "dc")],
      [k.b("back", "تغییر گزینه", cb("v", p.id)), k.b("home", "منوی اصلی", "home")],
    ],
  };
}

/** The card to pay to and the exact amount. */
async function payScreen(k: Kit, code: string, mobile: string): Promise<Screen> {
  const [o] = await loadOrders({ code, mobile });
  const card = await cardInfo();
  if (!o || !card) return { html: `${k.e("warn")} پرداخت کارت‌به‌کارت الان در دسترس نیست. لطفاً با پشتیبانی تماس بگیرید.`, kb: [[k.b("support", "پشتیبانی", "help")]] };
  const rejected = o.transfer?.rejected;
  return {
    html: [
      `${k.e("card")} <b>پرداخت سفارش ${o.code}</b>`, "",
      `مبلغ دقیق: <b>${toman(o.total)}</b> (${money(o.total * 10)} ریال)`,
      "به این کارت واریز کنید:",
      `<code>${card.number.replace(/(\d{4})(?=\d)/g, "$1 ")}</code>`,
      [card.holder && `به نام ${esc(card.holder)}`, card.bank && esc(card.bank)].filter(Boolean).join("، "),
      "",
      rejected ? `${k.e("warn")} رسید قبلی تأیید نشد: ${esc(rejected)}\n` : null,
      `${k.e("receipt")} بعد از واریز، <b>عکس رسید</b> یا <b>شماره پیگیری</b> را همین‌جا بفرستید.`,
      `${k.e("wait")} این سفارش تا ${fa(PAY_HOURS)} ساعت منتظر رسید می‌ماند؛ بعد از آن به‌خاطر تغییر قیمت لغو می‌شود.`,
    ].filter((x) => x !== null).join("\n"),
    kb: [
      [{ ...k.b("card", "کپی شماره کارت", ""), callback_data: undefined, copy_text: { text: card.number } },
        { ...k.b("receipt", "کپی مبلغ (ریال)", ""), callback_data: undefined, copy_text: { text: String(o.total * 10) } }],
      [page(k, "site", "صفحه سفارش", `/orders/${o.code}`), k.b("box", "سفارش‌های من", "my")],
    ],
  };
}

async function myOrders(k: Kit, mobile: string): Promise<Screen> {
  const list = await loadOrders({ mobile, limit: 8 });
  if (!list.length) return { html: `${k.e("box")} هنوز سفارشی ثبت نکرده‌اید.`, kb: [[k.b("shop", "فروشگاه", "shop")], [k.b("home", "منوی اصلی", "home")]] };
  return {
    html: `${k.e("box")} <b>سفارش‌های شما</b>\n\nآخرین سفارش‌ها (همه سفارش‌ها در سایت، با همین شماره موبایل):`,
    kb: [
      ...list.map((o) => [k.b(null, `${o.code} · ${STATUS_TITLE[o.status]} · ${toman(o.total)}`, cb("ord", o.code))]),
      [k.b("key", "رمز ورود به سایت", "pw")],
      ...(await showsResellerPanel(mobile) ? [[k.b("social", "پنل نمایندگی", "rs")]] : []),
      [k.b("home", "منوی اصلی", "home")],
    ],
  };
}

/** An order as the customer sees it, with what was delivered (hidden under a spoiler). */
export function orderText(k: Kit, raw: Order, title?: string, secrets = true): string {
  const o = forCustomer(raw);
  const lines = o.lines.map((l) => {
    const p = productById(l.id);
    return [
      `${k.logo(p, "•")} <b>${esc(p.name)}</b> | ${esc(optName(p, l.plan))}${(l.seats ?? 1) > 1 ? ` × ${fa(l.seats!)}` : ""}`,
      l.email ? `  ${esc(ownAsk(p).short)}: <code>${esc(l.email)}</code>` : "",
      l.username ? `  آیدی: ${esc(l.username)}` : "",
      l.secret ? `  ${k.e("key")} تحویل: ${secrets ? `<tg-spoiler><code>${esc(l.secret)}</code></tg-spoiler>` : "در صفحه سفارش در سایت"}` : "",
    ].filter(Boolean).join("\n");
  });
  const text = [
    title ?? `${k.e("box")} <b>سفارش ${o.code}</b>`, "",
    ...lines, "",
    `وضعیت: <b>${STATUS_TITLE[o.status]}</b>`,
    `مبلغ: ${toman(o.total)}`,
  ].join("\n");
  // Telegram cuts messages at 4096 characters: a long delivery (many codes) is read on the site instead.
  return secrets && text.length > 3500 ? orderText(k, raw, title, false) : text;
}

/** The button data that orders the same option again, while it is still sold. */
function againData(l: { id: string; plan: string; type: DeliveryType }) {
  const p = visible(l.id);
  const i = p ? (planKeys(p) as string[]).indexOf(l.plan) : -1;
  return p && i >= 0 && p.plans[planKeys(p)[i]]?.[l.type] !== undefined && !isOut(p, l.plan, l.type) ? cb("o", p.id, i, l.type) : null;
}

async function orderScreen(k: Kit, code: string, mobile: string): Promise<Screen> {
  const [o] = await loadOrders({ code, mobile });
  if (!o) return { html: `${k.e("warn")} این سفارش پیدا نشد.`, kb: [[k.b("box", "سفارش‌های من", "my")]] };
  const kb: Keyboard = [];
  if (o.status === "pending" && o.payMethod === "card") kb.push([k.b("card", o.transfer?.rejected ? "ارسال دوباره رسید" : "پرداخت و ارسال رسید", cb("pay", o.code))]);
  const again = o.status !== "pending" && o.status !== "review" && o.lines.length === 1 ? againData(o.lines[0]) : null;
  if (again) kb.push([k.b("cart", "خرید دوباره", again)]);
  // Opens the support chat with the order code already typed.
  kb.push([page(k, "site", "جزئیات سفارش", `/orders/${o.code}`), k.link("support", "پشتیبانی", `${SITE.support}?text=${encodeURIComponent(`سلام، درباره سفارش ${o.code}: `)}`)]);
  kb.push([k.b("back", "سفارش‌های من", "my"), k.b("home", "منوی اصلی", "home")]);
  return { html: orderText(k, o), kb };
}

function help(k: Kit): Screen {
  return {
    html: [
      `${k.e("support")} <b>پشتیبانی اک‌دراپ</b>`, "",
      "سؤال قبل از خرید، مشکل در فعال‌سازی یا گارانتی: در تلگرام به @accdrop_support پیام بدهید (هر روز ۹ صبح تا ۱۲ شب) یا در سایت تیکت بزنید.",
      "شماره سفارش (مثل AD-123456) را هم بنویسید تا سریع‌تر پیگیری شود.",
    ].join("\n"),
    kb: [
      [k.link("support", "پیام به پشتیبانی", SITE.support)],
      [k.link("site", "راه‌های دیگر تماس", `${site()}/contact`)],
      [k.link("lock", "شرایط گارانتی", `${site()}/guarantee`)],
      [k.b("home", "منوی اصلی", "home")],
    ],
  };
}

function askInput(k: Kit, sel: Sel, from: TgUser): Screen {
  const p = productById(sel.id);
  const { type } = sel;
  const head = `${k.logo(p)} <b>${esc(p.name)}</b> · ${esc(optName(p, sel.plan))} · ${toman(linePrice(sel))}\n\n`;
  if (DELIVERY[type].input === "username") return {
    html: `${head}${k.e("user")} آیدی تلگرامی که اشتراک روی آن فعال شود را بفرستید (مثلاً @accdrop).\nرمز یا کد ورود نمی‌خواهیم.`,
    kb: [...(from.username ? [[k.b("ok", `روی همین آیدی (@${from.username})`, "me")]] : []), [k.b("cancel", "انصراف", "home")]],
  };
  const a = ownAsk(p);
  return { html: `${head}${k.e("mail")} <b>${esc(a.label)}</b> را بفرستید.\n${esc(a.hint)}`, kb: [[k.b("back", "تغییر گزینه", cb("v", p.id)), k.b("cancel", "انصراف", "home")]] };
}

const contactKeyboard = {
  reply_markup: { keyboard: [[{ text: "📱 ارسال شماره موبایل", request_contact: true }], [{ text: "انصراف" }]], resize_keyboard: true, one_time_keyboard: true },
};
async function askContact(k: Kit, c: Chat, after: "buy" | "my") {
  await saveState(c, { ...c.state, step: "contact", after });
  await send(c.id, [
    `${k.e("phone")} برای ${after === "buy" ? "ثبت سفارش" : "دیدن سفارش‌ها"}، شماره موبایل خود را با دکمه پایین بفرستید.`, "",
    "حساب شما در اک‌دراپ همین شماره است؛ سفارش‌ها در سایت هم با همین شماره دیده می‌شوند.",
    "برای ورود به سایت، از «سفارش‌های من» رمز بگیرید.",
    "فقط شماره‌های ایران (۰۹…) پذیرفته می‌شوند.",
  ].join("\n"), undefined, contactKeyboard);
}

// ----- Actions -----
const ERR: Record<string, string> = {
  bad_item: "این گزینه الان موجود نیست. لطفاً گزینه دیگری انتخاب کنید.",
  bad_email: "ایمیل یا شناسه واردشده درست نیست.",
  bad_username: "آیدی تلگرام درست نیست.",
  bad_cart: "سفارش خالی است.",
  card_unavailable: "پرداخت کارت‌به‌کارت الان در دسترس نیست. لطفاً با پشتیبانی تماس بگیرید.",
  expired: "این سفارش منقضی شده است. لطفاً دوباره سفارش دهید.",
};

async function placeOrder(k: Kit, c: Chat) {
  const s = c.state.sel;
  if (!s || !c.mobile) return send(c.id, ...asArgs(await home(k, c)));
  // Taken from the chat first, so a second tap on the button (or Telegram repeating the update) can't place a second order.
  const sql = await db();
  const [mine] = await sql`update bot_chats set state = state - 'sel' where chat_id = ${c.id} and state ? 'sel' returning 1`;
  if (!mine) return;
  const r = await createOrder(c.mobile, [{ id: s.id, plan: s.plan, type: s.type, email: s.email, username: s.username }], c.state.discount ?? "");
  if ("error" in r) return send(c.id, `${k.e("warn")} ${ERR[r.error] ?? "ثبت سفارش نشد. دوباره تلاش کنید."}`, [[k.b("shop", "فروشگاه", "shop")]]);
  const p = await payOrder(r.code, c.mobile, "card");
  if ("error" in p) return send(c.id, `${k.e("warn")} ${ERR[p.error] ?? "پرداخت آماده نشد."}`, [[k.b("support", "پشتیبانی", "help")]]);
  if (!p.url.endsWith("/pay")) { await saveState(c, {}); return send(c.id, ...asArgs(await orderScreen(k, r.code, c.mobile))); }
  await saveState(c, { step: "receipt", order: r.code });
  return send(c.id, ...asArgs(await payScreen(k, r.code, c.mobile)));
}

const asArgs = (s: Screen) => [s.html, s.kb] as const;

/** A photo (or an image file) of the receipt: the largest copy Telegram has under the size the shop accepts. */
async function receiptImage(m: TgMessage): Promise<string | null | "big"> {
  let fileId = "";
  if (m.photo?.length) {
    const fit = [...m.photo].sort((a, b) => b.width - a.width).find((x) => (x.file_size ?? 0) <= RECEIPT_MAX);
    if (!fit) return "big";
    fileId = fit.file_id;
  } else if (m.document && /^image\/(jpeg|png|webp)$/.test(m.document.mime_type ?? "")) {
    if ((m.document.file_size ?? 0) > RECEIPT_MAX) return "big";
    fileId = m.document.file_id;
  } else return null;
  const buf = await download(fileId, RECEIPT_MAX);
  if (!buf) return "big";
  const mime = buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf.subarray(1, 4).toString() === "PNG" ? "image/png"
    : buf.subarray(8, 12).toString() === "WEBP" ? "image/webp" : "";
  return mime ? `data:${mime};base64,${buf.toString("base64")}` : null;
}

async function takeReceipt(k: Kit, c: Chat, m: TgMessage) {
  const code = c.state.order!;
  if (!c.mobile) return askContact(k, c, "my");
  const img = await receiptImage(m);
  if (img === "big") return send(c.id, `${k.e("warn")} عکس رسید خیلی بزرگ است. یک اسکرین‌شات معمولی یا شماره پیگیری بفرستید.`);
  const text = en(m.caption ?? m.text ?? "");
  // Words around the number are fine («شماره پیگیری 123456»); a sentence or an order code is not a tracking number.
  const words = text.replace(/شماره|پیگیری|رهگیری|ارجاع|مرجع|رسید|کد|سند|تراکنش|است|هست/g, "");
  const typed = /[آ-ی]/.test(words) || /^\s*AD-?\d+\s*$/i.test(words) ? "" : text.replace(/[^\dA-Za-z-]/g, "");
  const ref = typed.replace(/\D/g, "").length >= 4 ? typed : "";
  if (!img && !ref) {
    // Still waiting for the receipt, but the customer is looking for another product.
    const s = await found(k, c, text);
    if (s) return send(c.id, ...asArgs(s));
    return send(c.id, `${k.e("receipt")} عکس رسید یا شماره پیگیری (حداقل ۴ رقم) سفارش ${code} را بفرستید.`, [[k.b("box", "سفارش‌های من", "my"), k.b("home", "منوی اصلی", "home")]]);
  }
  const limited = await hit(`transfer:${c.mobile}`, 10, 3600);
  if (!limited.ok) return send(c.id, `${k.e("wait")} رسیدهای زیادی فرستادید. کمی بعد دوباره امتحان کنید.`);
  const r = await submitTransfer(code, c.mobile, { receipt: img ?? undefined, ref: ref.slice(0, 40) });
  if ("error" in r) {
    if (r.error === "not_pending") { await saveState(c, {}); return send(c.id, `${k.e("warn")} سفارش ${code} دیگر منتظر رسید نیست.`, [[k.b("box", "دیدن سفارش", cb("ord", code))]]); }
    return send(c.id, `${k.e("warn")} رسید خوانده نشد. یک عکس دیگر یا شماره پیگیری بفرستید.`);
  }
  await saveState(c, {});
  // The customer hears about the approval from notify.ts when the admin confirms it.
}

async function linkContact(k: Kit, c: Chat, m: TgMessage) {
  const ct = m.contact!;
  // Only the sender's own number: Telegram puts their user id on a contact shared with the button.
  if (ct.user_id !== c.from.id) return send(c.id, `${k.e("warn")} لطفاً شماره خودتان را با دکمه «ارسال شماره موبایل» بفرستید.`, undefined, contactKeyboard);
  const mobile = normalizeMobile(ct.phone_number);
  const done = { reply_markup: { remove_keyboard: true } };
  if (!validMobile(mobile)) {
    await saveState(c, { ...c.state, step: undefined });
    return send(c.id, `${k.e("warn")} فعلاً فقط شماره‌های ایران پذیرفته می‌شوند. می‌توانید از سایت خرید کنید.`, undefined, done);
  }
  const sql = await db();
  await sql`insert into users (mobile, name) values (${mobile}, ${(c.from.first_name ?? "").slice(0, 80)}) on conflict (mobile) do nothing`;
  const [u] = await sql`select blocked from users where mobile = ${mobile}`;
  if (u?.blocked) return send(c.id, `${k.e("warn")} این حساب مسدود است. با پشتیبانی تماس بگیرید.`, undefined, done);
  await sql`update bot_chats set mobile = ${mobile}, updated_at = now() where chat_id = ${c.id}`;
  c.mobile = mobile;
  const after = c.state.after;
  await saveState(c, { ...c.state, step: undefined, after: undefined });
  await send(c.id, `${k.e("ok")} شماره ${fa(mobile)} ثبت شد.`, undefined, done);
  if (after === "buy" && c.state.sel) return placeOrder(k, c);
  return send(c.id, ...asArgs(await myOrders(k, mobile)));
}

/** The admin's commands for premium emoji (see emoji.ts). */
async function emojiCommand(k: Kit, c: Chat, m: TgMessage) {
  const text = m.text ?? "";
  const [cmd, arg] = text.split(/\s+/);
  const customs = (m.entities ?? []).filter((x) => x.type === "custom_emoji" && x.custom_emoji_id);
  const base = (s: string) => s.replace(/[\uFE0F\u200D]/g, "");
  if (cmd.startsWith("/emojilogos")) {
    await send(c.id, `${k.e("wait")} لوگوی سرویس‌ها به ایموجی تبدیل می‌شود. یکی دو دقیقه طول می‌کشد.`);
    // Not awaited: Telegram would send the command again if the webhook took this long to answer.
    void buildLogos(c.from.id).then((r) => send(c.id, "error" in r ? `${k.e("warn")} ساخته نشد: ${esc(r.error)}`
      : `${k.e("ok")} ${fa(r.count)} لوگو از ${fa(r.total)} آماده است: t.me/addemoji/${r.name}`)).catch((e) => console.error("[bot] logo pack", e));
    return;
  }
  if (cmd.startsWith("/emojipack")) {
    if (!arg) return send(c.id, "نام پک را بنویسید: /emojipack NAME (از لینک t.me/addemoji/NAME)");
    const r = await call<{ stickers: { emoji?: string; custom_emoji_id?: string }[] }>("getStickerSet", { name: arg.replace(/^.*addemoji\//, "") });
    if (!r.ok || !r.result) return send(c.id, `پک پیدا نشد: ${esc(r.description ?? "")}`);
    const patch: Partial<Record<Slot, string>> = {};
    for (const [slot, plain] of Object.entries(SLOTS) as [Slot, string][]) {
      const s = r.result.stickers.find((x) => x.custom_emoji_id && x.emoji && base(x.emoji) === base(plain));
      if (s) patch[slot] = s.custom_emoji_id!;
    }
    await saveEmoji(patch);
    return send(c.id, `${fa(Object.keys(patch).length)} جایگاه از این پک پر شد. /emoji را بزنید تا نتیجه را ببینید.`);
  }
  if (arg && arg in SLOTS) {
    const slot = arg as Slot;
    if (text.split(/\s+/)[2] === "-") { await saveEmoji({ [slot]: null }); return send(c.id, `«${slot}» به ایموجی معمولی برگشت.`); }
    if (!customs[0]) return send(c.id, `بعد از نام جایگاه یک ایموجی پرمیوم بفرستید: /emoji ${slot} 🛒`);
    await saveEmoji({ [slot]: customs[0].custom_emoji_id! });
  } else if (customs.length) {
    // Several premium emoji at once: each goes to the slot with the same ordinary emoji.
    const patch: Partial<Record<Slot, string>> = {};
    for (const x of customs) {
      const ch = base(text.slice(x.offset, x.offset + x.length));
      const slot = (Object.entries(SLOTS) as [Slot, string][]).find(([, v]) => base(v) === ch)?.[0];
      if (slot) patch[slot] = x.custom_emoji_id!;
    }
    await saveEmoji(patch);
  }
  const kit = await emojiKit();
  const rows = (Object.keys(SLOTS) as Slot[]).map((s) => `${kit.e(s)} <code>${s}</code>${kit.ids[s] ? "" : " (معمولی)"}`);
  return send(c.id, [
    "<b>ایموجی‌های ربات</b>", "", ...rows, "",
    "تغییر یکی: <code>/emoji cart</code> و بعد ایموجی پرمیوم",
    "چند تا با هم: <code>/emoji</code> و بعد چند ایموجی پرمیوم (هرکدام به جایگاه هم‌شکل خودش می‌رود)",
    "از یک پک: <code>/emojipack NAME</code>",
    "لوگوی سرویس‌هایی که در پک نیست: <code>/emojilogos</code>",
    "برگرداندن: <code>/emoji cart -</code>",
    "", "ایموجی پرمیوم فقط وقتی دیده می‌شود که صاحب ربات تلگرام پرمیوم داشته باشد.",
  ].join("\n"));
}

// ----- Entry -----
export async function handleUpdate(u: Update) {
  const m = u.message ?? u.callback_query?.message;
  const from = u.message?.from ?? u.callback_query?.from;
  // Receipt alerts' buttons (review.ts), pressed by an admin in their own chat or in the admins' group.
  if (u.callback_query?.data?.startsWith("rv:")) return onReview(u.callback_query);
  if (!m || !from || m.chat.type !== "private") { if (u.callback_query) await answer(u.callback_query.id); return; }
  const limited = await hit(`bot:${from.id}`, 40, 60);
  if (!limited.ok) { if (u.callback_query) await answer(u.callback_query.id, "کمی صبر کنید…"); return; }
  void ensureMenuButton().catch(() => {});
  await loadCatalog(false, { live: true });
  const k = await emojiKit();
  const c = await loadChat(m.chat.id, from);
  if (c.blocked) {
    if (u.callback_query) await answer(u.callback_query.id);
    return send(c.id, `${k.e("warn")} این حساب مسدود است. با پشتیبانی تماس بگیرید.`, [[k.link("support", "پیام به پشتیبانی", SITE.support)]]);
  }
  if (u.callback_query) return onButton(k, c, u.callback_query.id, u.callback_query.data ?? "", m.message_id);
  return onMessage(k, c, u.message!);
}

async function onMessage(k: Kit, c: Chat, m: TgMessage) {
  const text = (m.text ?? "").trim();
  if (text.startsWith("/emoji") && isAdmin(c.from.id)) return emojiCommand(k, c, m);
  if (m.contact) return linkContact(k, c, m);
  if (text === "انصراف" || text === "/cancel") {
    await saveState(c, {});
    await send(c.id, "لغو شد.", undefined, { reply_markup: { remove_keyboard: true } });
    return send(c.id, ...asArgs(await home(k, c)));
  }
  if (text.startsWith("/start")) {
    // t.me/<bot>?start=p_<product id> opens that product (links from the site or a post).
    const id = text.split(/\s+/)[1]?.replace(/^p_/, "");
    const p = id ? visible(id) : null;
    await saveState(c, {});
    return send(c.id, ...asArgs(p ? await family(k, c, p) : await home(k, c)));
  }
  if (text === "/shop") return send(c.id, ...asArgs(shop(k)));
  if (text === "/orders") return c.mobile ? send(c.id, ...asArgs(await myOrders(k, c.mobile))) : askContact(k, c, "my");
  if (text === "/help") return send(c.id, ...asArgs(help(k)));

  const code = en(text).toUpperCase().match(/^AD-?(\d+)$/)?.[1];
  if (code && c.mobile) return send(c.id, ...asArgs(await orderScreen(k, `AD-${code}`, c.mobile)));

  const st = c.state;
  if (st.step === "receipt" && st.order) return takeReceipt(k, c, m);
  if (st.step === "contact") return send(c.id, `${k.e("phone")} شماره را با دکمه «ارسال شماره موبایل» پایین صفحه بفرستید، یا «انصراف» را بزنید.`, undefined, contactKeyboard);
  if (st.step === "discount" && st.sel) {
    await saveState(c, { ...st, step: undefined, discount: en(text).toUpperCase().replace(/\s/g, "").slice(0, 40) || undefined });
    return send(c.id, ...asArgs(await summary(k, c)));
  }
  if (st.step === "input" && st.sel) {
    const p = productById(st.sel.id);
    const need = DELIVERY[st.sel.type].input;
    if (need === "username") {
      if (!validUsername(text)) return send(c.id, `${k.e("warn")} آیدی درست نیست. مثل @accdrop بفرستید (۵ تا ۳۲ حرف انگلیسی، عدد یا _).`);
      await saveState(c, { ...st, step: undefined, sel: { ...st.sel, username: normalizeUsername(text) } });
    } else {
      const a = ownAsk(p);
      if (!new RegExp(a.pattern, "i").test(text)) return send(c.id, `${k.e("warn")} ${esc(a.label)} درست نیست. ${esc(a.hint)}`);
      await saveState(c, { ...st, step: undefined, sel: { ...st.sel, email: p.ask ? text : text.toLowerCase() } });
    }
    return send(c.id, ...asArgs(await summary(k, c)));
  }
  const tracking = /^[\d\s-]{6,}$/.test(en(text)) || (/پیگیری|رهگیری|ارجاع|رسید/.test(text) && /\d{4}/.test(en(text)));
  if (m.photo || m.document || tracking) {
    // A receipt sent after leaving the payment screen: it belongs to the one order waiting for it, or the customer picks.
    const due = await unpaid(c);
    if (due.length === 1) { await saveState(c, { step: "receipt", order: due[0].code }); return takeReceipt(k, c, m); }
    if (due.length) return send(c.id, `${k.e("receipt")} این رسید برای کدام سفارش است؟ سفارش را انتخاب کنید و رسید را دوباره بفرستید.`, due.map((o) => [k.b("card", `${o.code} · ${toman(o.total)}`, cb("pay", o.code))]));
    return send(c.id, `${k.e("receipt")} سفارشی در انتظار رسید ندارید.`, [[k.b("box", "سفارش‌های من", "my"), k.b("support", "پشتیبانی", "help")]]);
  }
  if (text) {
    const s = await found(k, c, text);
    if (s) return send(c.id, ...asArgs(s));
    return send(c.id, `${k.e("shop")} محصولی با این نام پیدا نشد. نام دیگری بنویسید یا از فهرست انتخاب کنید. اگر سؤال دارید، از پشتیبانی بپرسید.`,
      [[k.b("shop", "همه محصولات", "shop"), k.b("support", "پشتیبانی", "help")]]);
  }
  return send(c.id, ...asArgs(await home(k, c)));
}

async function onButton(k: Kit, c: Chat, id: string, data: string, msgId: number) {
  const [a, x, y, z] = data.split(":");
  const show = (s: Screen) => edit(c.id, msgId, s.html, s.kb);
  if (a === "x") return answer(id, "ناموجود است. محصول را دوباره باز کنید و «خبرم کن» را بزنید."); // on older messages
  await answer(id);
  // Moving on to another screen: what is typed next is a search again, not the answer to the question left behind.
  if (["shop", "help", "s", "f", "v", "t", "w", "my", "ord"].includes(a) && c.state.step && c.state.step !== "receipt") await saveState(c, { ...c.state, step: undefined, after: undefined });
  switch (a) {
    case "home": await saveState(c, {}); return show(await home(k, c));
    case "shop": return show(shop(k));
    case "help": return show(help(k));
    case "s": return x in SHELVES ? show(shelf(k, x as Shelf, Number(y) || 0)) : show(shop(k));
    case "f": case "v": case "t": {
      const p = visible(x);
      if (!p) return show(shop(k));
      return show(await (a === "f" ? family(k, c, p) : choices(k, c, p))); // «t» is on older messages
    }
    case "w": {
      const p = visible(x);
      const plan = p ? planKeys(p)[Number(y)] : undefined;
      if (!p || !plan || p.plans[plan]?.[z as DeliveryType] === undefined) return show(shop(k));
      if (!isOut(p, plan, z)) return show(await choices(k, c, p, "این گزینه موجود شده است و می‌توانید همین حالا بخرید.", "ok"));
      const on = await toggleWait(c.id, p.id, plan, z);
      return show(await choices(k, c, p, on ? "ثبت شد. وقتی موجود شد، همین‌جا به شما پیام می‌دهیم." : "دیگر برای این گزینه پیام نمی‌دهیم.", on ? "ok" : "warn"));
    }
    case "o": {
      const p = visible(x);
      const plan = p ? planKeys(p)[Number(y)] : undefined;
      const type = z as DeliveryType;
      if (!p || !plan || !(type in DELIVERY) || !p.plans[plan]?.[type]) return show(shop(k));
      if (isOut(p, plan, type)) return show(await choices(k, c, p, "این گزینه همین الان ناموجود شد."));
      // An activation that needs the account's password is ordered on the site: a password shouldn't sit in a chat.
      if (DELIVERY[type].input === "email" && p.ask?.password) return show({
        html: `${k.e("lock")} فعال‌سازی «${esc(p.name)}» به رمز حساب نیاز دارد. برای امنیت شما، رمز را در چت نمی‌گیریم؛ این محصول را از سایت سفارش دهید.`,
        kb: [[page(k, "site", "خرید در فروشگاه", `/${p.id}`)], [k.b("back", "بازگشت", cb("v", p.id))]],
      });
      const sel: Sel = { id: p.id, plan, type };
      if (DELIVERY[type].input) {
        await saveState(c, { step: "input", sel });
        return show(askInput(k, sel, c.from));
      }
      await saveState(c, { sel });
      return show(await summary(k, c));
    }
    case "me": {
      if (c.state.step !== "input" || !c.state.sel || !c.from.username) return show(await home(k, c));
      await saveState(c, { ...c.state, step: undefined, sel: { ...c.state.sel, username: normalizeUsername(c.from.username) } });
      return show(await summary(k, c));
    }
    case "dc": {
      if (!c.state.sel) return show(shop(k));
      await saveState(c, { ...c.state, step: "discount" });
      return send(c.id, `${k.e("tag")} کد تخفیف را بفرستید.`);
    }
    case "buy": {
      if (!c.state.sel) return c.state.order && c.mobile ? show(await orderScreen(k, c.state.order, c.mobile)) : show(shop(k));
      if (!c.mobile) return askContact(k, c, "buy");
      return placeOrder(k, c);
    }
    case "rs": return c.mobile ? show(await resellerScreen(k, c.mobile, x, y)) : askContact(k, c, "my");
    case "my": return c.mobile ? show(await myOrders(k, c.mobile)) : askContact(k, c, "my");
    case "pw": return c.mobile ? show({
      html: `${k.e("key")} یک رمز تازه برای ورود به سایت با شماره ${fa(c.mobile)} ساخته می‌شود.\nرمز قبلی از کار می‌افتد و همه دستگاه‌ها از حساب خارج می‌شوند.`,
      kb: [[k.b("ok", "رمز تازه بساز", "pwok")], [k.b("back", "بازگشت", "my")]],
    }) : askContact(k, c, "my");
    case "pwok": {
      if (!c.mobile) return askContact(k, c, "my");
      const pw = randomBytes(9).toString("base64url");
      const ok = await adminSetPassword(c.mobile, pw);
      return show({
        html: ok ? `${k.e("key")} رمز ورود به سایت:\n<tg-spoiler><code>${pw}</code></tg-spoiler>\n\nبعد از ورود، آن را از پروفایل عوض کنید.` : `${k.e("warn")} رمز این حساب از اینجا عوض نمی‌شود.`,
        kb: [[k.link("site", "ورود به سایت", `${site()}/login`)], [k.b("box", "سفارش‌های من", "my")]],
      });
    }
    case "ord": return c.mobile ? show(await orderScreen(k, x, c.mobile)) : askContact(k, c, "my");
    case "pay": {
      if (!c.mobile) return askContact(k, c, "my");
      const [o] = await loadOrders({ code: x, mobile: c.mobile });
      if (!o || o.status !== "pending") return show(await orderScreen(k, x, c.mobile));
      await saveState(c, { step: "receipt", order: o.code });
      return send(c.id, ...asArgs(await payScreen(k, o.code, c.mobile)));
    }
    default: return show(await home(k, c));
  }
}
