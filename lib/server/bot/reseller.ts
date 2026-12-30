// Reseller panel in the shop bot: callback data «rs:…», routed here from onButton in index.ts.
//   rs           the panel: status and this month's report
//   rs:p:<page>  the reseller's price list, a page at a time
//   rs:r         purchases and profit over the last six months
// Buying in the bot already uses the reseller price (createOrder in lib/server/orders.ts). Resellers see only their final
// price, never our cost or profit.
import { PRODUCTS, deliveryOf, optionLabel, sellable, soldOut, type Selection } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import { optionKey, type ResellerReport } from "@/lib/reseller";
import { siteUrl } from "../crypto";
import { db } from "../db";
import { pricesFor, resellerConfig, resellerReport } from "../reseller";
import type { Kit } from "./emoji";
import { esc, type Keyboard } from "./telegram";

type Screen = { html: string; kb?: Keyboard };
const PER_PAGE = 12;
const toman = (n: number) => `${money(n)} تومان`;
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const monthName = (k: string) => MONTHS[Number(k.slice(5)) - 1] ?? k;

/** The reseller application of this account, if any. */
async function application(mobile: string) {
  const sql = await db();
  const [r] = await sql`select business, status from resellers where mobile = ${mobile}`;
  return r ? { business: r.business as string, status: r.status as string } : null;
}

/** True when the account is an approved reseller: the bot then offers the reseller panel. */
export async function showsResellerPanel(mobile: string | null | undefined) {
  return !!mobile && (await application(mobile))?.status === "approved";
}

const periods = (k: Kit, r: ResellerReport) => r.periods.map((p) =>
  `${k.e(p.label === "month" ? "star" : "receipt")} <b>${{ month: "این ماه", last: "ماه گذشته", all: "از ابتدا" }[p.label]}</b>: ${fa(p.orders)} سفارش · خرید ${toman(p.spent)} · سود شما ${toman(p.saved)}`);

export async function resellerScreen(k: Kit, mobile: string, view?: string, arg?: string): Promise<Screen> {
  const app = await application(mobile);
  const back: Keyboard = [[k.b("back", "پنل نمایندگی", "rs"), k.b("home", "منوی اصلی", "home")]];
  if (!app || app.status !== "approved") return {
    html: app?.status === "pending"
      ? `${k.e("wait")} درخواست نمایندگی شما در حال بررسی است. نتیجه معمولاً ظرف یک روز کاری در همین ربات و حساب سایت دیده می‌شود.`
      : `${k.e("social")} <b>نمایندگی فروش اک‌دراپ</b>\n\nمحصولات را با قیمت نمایندگی بخرید و با قیمت خودتان بفروشید. تحویل و گارانتی با ما است.`,
    kb: [[k.link("site", app ? "وضعیت درخواست در سایت" : "ثبت درخواست نمایندگی", `${siteUrl()}${app ? "/account/reseller" : "/reseller#apply"}`)], [k.b("home", "منوی اصلی", "home")]],
  };

  const [cfg, prices] = await Promise.all([resellerConfig(), pricesFor(mobile)]);
  if (!cfg.on || !prices) return {
    html: `${k.e("ok")} <b>${esc(app.business)}</b>\nنمایندگی شما تأیید شده است. قیمت‌های نمایندگی به‌زودی همین‌جا فعال می‌شود.`,
    kb: [[k.b("home", "منوی اصلی", "home")]],
  };

  if (view === "p") {
    const all = PRODUCTS.filter((p) => !p.hidden && !soldOut(p)).flatMap((p) => Object.entries(p.plans).flatMap(([plan, opts]) =>
      Object.entries(opts ?? {}).flatMap(([type, price]) => {
        const sel = { id: p.id, plan, type } as Selection;
        const yours = prices.get(optionKey(sel));
        return price && yours && sellable(p, sel) ? [{ name: p.name, label: optionLabel(p, plan), way: deliveryOf(p, sel.type).title, price: price as number, yours }] : [];
      })));
    const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    const n = Math.min(pages - 1, Math.max(0, Number(arg) || 0));
    const rows = all.slice(n * PER_PAGE, (n + 1) * PER_PAGE).map((o) =>
      `• <b>${esc(o.name)}</b> · ${esc(o.label)} · ${esc(o.way)}\n   قیمت شما <b>${toman(o.yours)}</b> · سایت ${toman(o.price)} · سود ${toman(o.price - o.yours)}`);
    const nav = [
      ...(n > 0 ? [k.b("prev", "قبلی", `rs:p:${n - 1}`)] : []),
      ...(n < pages - 1 ? [k.b("next", "بعدی", `rs:p:${n + 1}`)] : []),
    ];
    return {
      html: [`${k.e("tag")} <b>قیمت‌های نمایندگی شما</b> (صفحه ${fa(n + 1)} از ${fa(pages)})`, "سود با فرض فروش به قیمت سایت است. قیمت‌ها با نرخ روز به‌روز می‌شوند.", "", ...rows].join("\n"),
      kb: [...(nav.length ? [nav] : []), [k.b("shop", "خرید با قیمت نمایندگی", "shop")], ...back],
    };
  }

  const report = await resellerReport(mobile);
  if (view === "r") {
    const months = report.months.map((m) => `${monthName(m.month)}: ${fa(m.orders)} سفارش · خرید ${toman(m.spent)} · سود ${toman(m.saved)}`);
    return {
      html: [`${k.e("receipt")} <b>گزارش خرید و سود</b>`, "", ...periods(k, report), "", "<b>شش ماه اخیر</b>", ...months, "", "سود یعنی فاصله قیمت نمایندگی تا قیمت سایت، برای سفارش‌های پرداخت‌شده."].join("\n"),
      kb: back,
    };
  }

  return {
    html: [
      `${k.e("social")} <b>پنل نمایندگی</b> | ${esc(app.business)}`, "",
      ...periods(k, report).slice(0, 1), "",
      "هر خریدی که با همین حساب در ربات یا سایت ثبت کنید، خودکار با قیمت نمایندگی حساب می‌شود. هنگام سفارش، ایمیل یا آیدی تلگرام خود مشتری را وارد کنید تا مستقیم روی حساب او فعال شود.",
    ].join("\n"),
    kb: [
      [k.b("tag", "قیمت‌های من", "rs:p:0"), k.b("receipt", "گزارش خرید و سود", "rs:r")],
      [k.b("shop", "خرید برای مشتری", "shop"), k.b("box", "سفارش‌ها", "my")],
      [k.link("site", "پنل نمایندگی در سایت", `${siteUrl()}/account/reseller`)],
      [k.b("home", "منوی اصلی", "home")],
    ],
  };
}
