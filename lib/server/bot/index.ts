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
import { DELIVERY, etaText, guaranteeOf, isOut, linePrice, listed, minPrice, optionLabel, ownAsk, planKeys, productById, soldOut, variantsOf, type DeliveryType, type Product } from "@/lib/catalog";
import { STATUS_TITLE, normalizeMobile, normalizeUsername, validMobile, validUsername, type Order } from "@/lib/account";
import { money, fa } from "@/lib/format";
import { SHELVES, SHELF_NOUN, shelfOf, shelves, type Shelf } from "@/lib/shelves";
import { termOf } from "@/lib/terms";
import { cardPrice, offersOf, onlyOpen, versionOf } from "@/lib/versions";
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
const familyName = (p: Product) => (variantsOf(p).length > 1 ? p.name.replace(versionOf(p), "").replace(/\s+/g, " ").trim() || p.name : p.name);
/** Callback data is limited to 64 bytes; ids in the catalogue are short, plans go by their position. */
const cb = (...parts: (string | number)[]) => parts.join(":").slice(0, 64);

// ----- Screens -----
function home(k: Kit, name: string): Screen {
  const { e, b } = k;
  return {
    html: [
      `${e("brand")} <b>اک‌دراپ</b>${name ? ` | سلام ${esc(name)}` : ""}`,
      "",
      "<b>اشتراک‌های پرمیوم</b>",
      "بی‌دردسر، بی‌ابهام، به‌صرفه. با پرداخت تومانی، همان قیمت و گارانتی سایت.",
      "",
      `${e("cart")} انتخاب محصول و ثبت سفارش، همین‌جا در ربات`,
      `${e("card")} پرداخت کارت‌به‌کارت و ارسال رسید در همین چت`,
      `${e("box")} تحویل و پیگیری سفارش، همین‌جا و در سایت`,
      `${e("support")} پشتیبانی و گارانتی طبق شرایط هر محصول`,
    ].join("\n"),
    kb: [
      ...(webAppOn() ? [[k.app("site", "باز کردن فروشگاه", webAppUrl())]] : []),
      [b("shop", "خرید در چت", "shop")],
      [b("box", "سفارش‌های من", "my"), b("support", "پشتیبانی", "help")],
      ...(webAppOn() ? [] : [[k.link("site", "سایت اک‌دراپ", site())]]),
    ],
  };
}

function shop(k: Kit): Screen {
  const rows: Keyboard = [];
  const list = shelves();
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).map((s) => k.b(s.key as Slot, s.title, cb("s", s.key, 0))));
  rows.push([k.b("home", "منوی اصلی", "home")]);
  return { html: `${k.e("shop")} <b>فروشگاه</b>\n\nدسته را انتخاب کنید:`, kb: rows };
}

function shelf(k: Kit, key: Shelf, page: number): Screen {
  const all = listed().filter((p) => shelfOf(p) === key);
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const rows: Keyboard = all.slice(page * PAGE, page * PAGE + PAGE).map((p) => {
    const name = onlyOpen(p)?.name ?? familyName(p);
    const out = variantsOf(p).every(soldOut);
    const { price, from } = cardPrice(p);
    return [k.prod(p, `${name} · ${out ? "ناموجود" : `${from ? "از " : ""}${toman(price)}`}`, cb("f", p.id))];
  });
  const nav = [];
  if (page > 0) nav.push(k.b("prev", "قبلی", cb("s", key, page - 1)));
  if (page < pages - 1) nav.push(k.b("next", "بعدی", cb("s", key, page + 1)));
  if (nav.length) rows.push(nav);
  rows.push([k.b("back", "دسته‌ها", "shop")]);
  return { html: `${k.e(key as Slot)} <b>${SHELVES[key]}</b>${pages > 1 ? ` (صفحه ${fa(page + 1)} از ${fa(pages)})` : ""}\n\nمحصول را انتخاب کنید:`, kb: rows };
}

/** A family (ChatGPT Go, Plus, Pro…): pick the version. A product without versions opens directly. */
function family(k: Kit, p: Product): Screen {
  const vs = variantsOf(p);
  if (vs.length <= 1) return product(k, vs[0] ?? p);
  return {
    html: `${k.logo(p)} <b>${esc(familyName(p))}</b>\n${esc(p.use || SHELF_NOUN[shelfOf(p)])}\n\nنسخه را انتخاب کنید:`,
    kb: [
      ...vs.map((v) => [k.prod(v, `${v.tier ?? v.name} · ${soldOut(v) ? "ناموجود" : `از ${toman(minPrice(v))}`}`, cb("v", v.id))]),
      [k.b("back", "بازگشت", cb("s", shelfOf(p), 0))],
    ],
  };
}

function productHead(k: Kit, p: Product) {
  return [
    `${k.logo(p)} <b>${esc(p.name)}</b>`,
    esc(p.use || SHELF_NOUN[shelfOf(p)]),
    p.description ? `\n${esc(short(p.description, 400))}` : null,
    "",
    `${k.e("bolt")} زمان تحویل: ${etaText(p)}`,
    `${k.e("lock")} گارانتی: ${esc(guaranteeOf(p))}`,
  ].filter((x) => x !== null).join("\n");
}

/** One version: pick how it is delivered (or, when there is one way, the option right away). */
function product(k: Kit, p: Product): Screen {
  const offers = offersOf(p);
  if (offers.length === 1) return options(k, p, offers[0].type);
  const back = variantsOf(p).length > 1 ? cb("f", p.family ?? p.id) : cb("s", shelfOf(p), 0);
  return {
    html: `${productHead(k, p)}\n\nروش تحویل را انتخاب کنید:`,
    kb: [
      ...offers.map((o) => [o.out ? k.b("cancel", `${o.title} · ناموجود`, "x") : k.b(null, `${o.title} · از ${toman(o.price)}`, cb("t", p.id, o.type))]),
      [k.b("back", "بازگشت", back)],
    ],
  };
}

/** One delivery method of a version: pick the option (duration, amount…). */
function options(k: Kit, p: Product, type: DeliveryType): Screen {
  const keys = planKeys(p);
  const rows: Keyboard = keys.flatMap((plan, i) => {
    const price = p.plans[plan]?.[type];
    if (price === undefined) return [];
    return [[isOut(p, plan, type) ? k.b("cancel", `${optName(p, plan)} · ناموجود`, "x") : k.b(null, `${optName(p, plan)} · ${toman(linePrice({ id: p.id, plan, type }))}`, cb("o", p.id, i, type))]];
  });
  const many = offersOf(p).length > 1;
  const back = many ? cb("v", p.id) : variantsOf(p).length > 1 ? cb("f", p.family ?? p.id) : cb("s", shelfOf(p), 0);
  rows.push([k.b("back", "بازگشت", back)]);
  const d = DELIVERY[type];
  return {
    html: `${productHead(k, p)}\n\n${k.e("box")} <b>${esc(offersOf(p).find((o) => o.type === type)?.title ?? d.title)}</b>\n${esc(offersOf(p).find((o) => o.type === type)?.detail ?? d.detail)}\n\nگزینه را انتخاب کنید:`,
    kb: rows,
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
      [k.b("back", "بازگشت", cb("t", p.id, s.type)), k.b("home", "منوی اصلی", "home")],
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
      `مبلغ دقیق: <b>${toman(o.total)}</b>`,
      "به این کارت واریز کنید:",
      `<code>${card.number.replace(/(\d{4})(?=\d)/g, "$1 ")}</code>`,
      [card.holder && `به نام ${esc(card.holder)}`, card.bank && esc(card.bank)].filter(Boolean).join("، "),
      "",
      rejected ? `${k.e("warn")} رسید قبلی تأیید نشد: ${esc(rejected)}\n` : null,
      `${k.e("receipt")} بعد از واریز، <b>عکس رسید</b> یا <b>شماره پیگیری</b> را همین‌جا بفرستید.`,
      `${k.e("wait")} این سفارش تا ${fa(PAY_HOURS)} ساعت منتظر رسید می‌ماند؛ بعد از آن به‌خاطر تغییر قیمت لغو می‌شود.`,
    ].filter((x) => x !== null).join("\n"),
    kb: [[page(k, "site", "صفحه سفارش", `/orders/${o.code}`)], [k.b("box", "سفارش‌های من", "my")]],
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

async function orderScreen(k: Kit, code: string, mobile: string): Promise<Screen> {
  const [o] = await loadOrders({ code, mobile });
  if (!o) return { html: `${k.e("warn")} این سفارش پیدا نشد.`, kb: [[k.b("box", "سفارش‌های من", "my")]] };
  const kb: Keyboard = [];
  if (o.status === "pending" && o.payMethod === "card") kb.push([k.b("card", o.transfer?.rejected ? "ارسال دوباره رسید" : "پرداخت و ارسال رسید", cb("pay", o.code))]);
  kb.push([page(k, "site", "جزئیات سفارش", `/orders/${o.code}`)]);
  kb.push([k.b("back", "سفارش‌های من", "my"), k.b("home", "منوی اصلی", "home")]);
  return { html: orderText(k, o), kb };
}

function help(k: Kit): Screen {
  const tg = process.env.NEXT_PUBLIC_TELEGRAM_URL || "";
  return {
    html: [
      `${k.e("support")} <b>پشتیبانی اک‌دراپ</b>`, "",
      "سؤال قبل از خرید، مشکل در فعال‌سازی یا گارانتی: از صفحه تماس سایت تیکت بزنید یا پیام بدهید.",
      "شماره سفارش (مثل AD-123456) را هم بنویسید تا سریع‌تر پیگیری شود.",
    ].join("\n"),
    kb: [
      [k.link("support", "تماس با پشتیبانی", `${site()}/contact`)],
      ...(tg ? [[k.link("user", "تلگرام پشتیبانی", tg)]] : []),
      [k.link("lock", "شرایط گارانتی", `${site()}/guarantee`)],
      [k.b("home", "منوی اصلی", "home")],
    ],
  };
}

function askInput(k: Kit, p: Product, type: DeliveryType, from: TgUser): Screen {
  if (DELIVERY[type].input === "username") return {
    html: `${k.e("user")} آیدی تلگرامی که اشتراک روی آن فعال شود را بفرستید (مثلاً @accdrop).\nرمز یا کد ورود نمی‌خواهیم.`,
    kb: [...(from.username ? [[k.b("ok", `روی همین آیدی (@${from.username})`, "me")]] : []), [k.b("cancel", "انصراف", "home")]],
  };
  const a = ownAsk(p);
  return { html: `${k.e("mail")} <b>${esc(a.label)}</b> را بفرستید.\n${esc(a.hint)}`, kb: [[k.b("cancel", "انصراف", "home")]] };
}

const contactKeyboard = {
  reply_markup: { keyboard: [[{ text: "📱 ارسال شماره موبایل", request_contact: true }], [{ text: "انصراف" }]], resize_keyboard: true, one_time_keyboard: true },
};
async function askContact(k: Kit, c: Chat, after: "buy" | "my") {
  await saveState(c, { ...c.state, step: "contact", after });
  await send(c.id, [
    `${k.e("phone")} برای ثبت سفارش، شماره موبایل خود را با دکمه پایین بفرستید.`, "",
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
  if (!s || !c.mobile) return send(c.id, ...asArgs(home(k, c.from.first_name ?? "")));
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
  const typed = text.replace(/[^\dA-Za-z-]/g, "");
  const ref = typed.replace(/\D/g, "").length >= 4 ? typed : "";
  if (!img && !ref) {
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
    return send(c.id, `${k.e("warn")} این حساب مسدود است. با پشتیبانی تماس بگیرید.`, [[k.link("support", "تماس با پشتیبانی", `${site()}/contact`)]]);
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
    return send(c.id, ...asArgs(home(k, c.from.first_name ?? "")));
  }
  if (text.startsWith("/start")) {
    // t.me/<bot>?start=p_<product id> opens that product (links from the site or a post).
    const id = text.split(/\s+/)[1]?.replace(/^p_/, "");
    const p = id ? visible(id) : null;
    await saveState(c, {});
    return send(c.id, ...asArgs(p ? family(k, p) : home(k, c.from.first_name ?? "")));
  }
  if (text === "/shop") return send(c.id, ...asArgs(shop(k)));
  if (text === "/orders") return c.mobile ? send(c.id, ...asArgs(await myOrders(k, c.mobile))) : askContact(k, c, "my");
  if (text === "/help") return send(c.id, ...asArgs(help(k)));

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
  if (m.photo || m.document) return send(c.id, `${k.e("receipt")} برای ارسال رسید، اول سفارش را از «سفارش‌های من» باز کنید و «پرداخت و ارسال رسید» را بزنید.`, [[k.b("box", "سفارش‌های من", "my")]]);
  return send(c.id, ...asArgs(home(k, c.from.first_name ?? "")));
}

async function onButton(k: Kit, c: Chat, id: string, data: string, msgId: number) {
  const [a, x, y, z] = data.split(":");
  const show = (s: Screen) => edit(c.id, msgId, s.html, s.kb);
  if (a === "x") return answer(id, "این گزینه الان ناموجود است");
  await answer(id);
  switch (a) {
    case "home": await saveState(c, {}); return show(home(k, c.from.first_name ?? ""));
    case "shop": return show(shop(k));
    case "help": return show(help(k));
    case "s": return x in SHELVES ? show(shelf(k, x as Shelf, Number(y) || 0)) : show(shop(k));
    case "f": case "v": case "t": {
      const p = visible(x);
      if (!p) return show(shop(k));
      if (a === "f") return show(family(k, p));
      if (a === "v") return show(product(k, p));
      return y in DELIVERY ? show(options(k, p, y as DeliveryType)) : show(product(k, p));
    }
    case "o": {
      const p = visible(x);
      const plan = p ? planKeys(p)[Number(y)] : undefined;
      const type = z as DeliveryType;
      if (!p || !plan || !(type in DELIVERY) || !p.plans[plan]?.[type]) return show(shop(k));
      if (isOut(p, plan, type)) return answer(id, "این گزینه الان ناموجود است");
      // An activation that needs the account's password is ordered on the site: a password shouldn't sit in a chat.
      if (DELIVERY[type].input === "email" && p.ask?.password) return show({
        html: `${k.e("lock")} فعال‌سازی «${esc(p.name)}» به رمز حساب نیاز دارد. برای امنیت شما، رمز را در چت نمی‌گیریم؛ این محصول را از سایت سفارش دهید.`,
        kb: [[page(k, "site", "خرید در فروشگاه", `/${p.id}`)], [k.b("back", "بازگشت", cb("v", p.id))]],
      });
      const sel: Sel = { id: p.id, plan, type };
      if (DELIVERY[type].input) {
        await saveState(c, { step: "input", sel });
        return show(askInput(k, p, type, c.from));
      }
      await saveState(c, { sel });
      return show(await summary(k, c));
    }
    case "me": {
      if (c.state.step !== "input" || !c.state.sel || !c.from.username) return show(home(k, c.from.first_name ?? ""));
      await saveState(c, { ...c.state, step: undefined, sel: { ...c.state.sel, username: normalizeUsername(c.from.username) } });
      return show(await summary(k, c));
    }
    case "dc": {
      if (!c.state.sel) return show(shop(k));
      await saveState(c, { ...c.state, step: "discount" });
      return send(c.id, `${k.e("tag")} کد تخفیف را بفرستید.`);
    }
    case "buy": {
      if (!c.state.sel) return show(shop(k));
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
    default: return show(home(k, c.from.first_name ?? ""));
  }
}
