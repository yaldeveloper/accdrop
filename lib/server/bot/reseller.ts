// Reseller panel in the shop bot: callback data «rs:…», routed here from onButton in index.ts.
//   rs           the panel: status and this month's report
//   rs:p         the reseller's price list: categories
//   rs:p:<shelf> the brands of a category
//   rs:b:<brand> a brand's options with the reseller's price
//   rs:r         purchases and profit over the last six months
// Buying in the bot already uses the reseller price (createOrder in lib/server/orders.ts). Resellers see only their final
// price, never our cost or profit.
import { productById } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import { priceList, type ResellerReport } from "@/lib/reseller";
import { siteUrl } from "../crypto";
import { db } from "../db";
import { pricesFor, resellerConfig, resellerReport } from "../reseller";
import type { Kit, Slot } from "./emoji";
import { esc, type Keyboard } from "./telegram";

type Screen = { html: string; kb?: Keyboard };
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

  if (view === "p" || view === "b") {
    const list = priceList((key) => prices.get(key));
    const priceBack = [k.b("back", "دسته‌ها", "rs:p"), k.b("home", "منوی اصلی", "home")];
    if (view === "b") {
      const brand = list.flatMap((x) => x.brands).find((x) => x.id === arg);
      if (!brand) return resellerScreen(k, mobile, "p");
      const rows = brand.rows.map((r) => `• <b>${esc(r.version ? `${r.version} · ${r.label}` : r.label)}</b>${r.way ? ` · ${esc(r.way)}` : ""}\n   قیمت شما <b>${toman(r.yours)}</b> · سایت ${toman(r.price)} · سود ${toman(r.price - r.yours)}`);
      return {
        html: [`${k.logo(brand.rows[0].p, k.e("tag"))} <b>${esc(brand.name)}</b> · قیمت‌های نمایندگی شما`, "", ...rows, "", "سود با فرض فروش به قیمت سایت است."].join("\n"),
        kb: [[k.b("shop", `خرید ${brand.name}`, `f:${productById(brand.id).hidden ? brand.rows[0].p.id : brand.id}`)], [k.b("back", list.find((x) => x.key === brand.shelf)?.title ?? "بازگشت", `rs:p:${brand.shelf}`)], priceBack],
      };
    }
    const shelf = list.find((x) => x.key === arg);
    if (shelf) {
      const kb: Keyboard = [];
      for (let i = 0; i < shelf.brands.length; i += 2) kb.push(shelf.brands.slice(i, i + 2).map((x) => k.prod(x.rows[0].p, `${x.name} · ${fa(x.rows.length)}`, `rs:b:${x.id}`)));
      return { html: `${k.e("tag")} <b>${esc(shelf.title)}</b>\n\nمحصول را انتخاب کنید تا گزینه‌ها و قیمت شما را ببینید:`, kb: [...kb, priceBack] };
    }
    const kb: Keyboard = [];
    for (let i = 0; i < list.length; i += 2) kb.push(list.slice(i, i + 2).map((x) => k.b(x.key as Slot, `${x.title} · ${fa(x.brands.length)}`, `rs:p:${x.key}`)));
    return {
      html: `${k.e("tag")} <b>قیمت‌های نمایندگی شما</b>\n\nدسته را انتخاب کنید. قیمت‌ها با نرخ روز به‌روز می‌شوند.`,
      kb: [...kb, ...back],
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
      [k.b("tag", "قیمت‌های من", "rs:p"), k.b("receipt", "گزارش خرید و سود", "rs:r")],
      [k.b("shop", "خرید برای مشتری", "shop"), k.b("box", "سفارش‌ها", "my")],
      [k.link("site", "پنل نمایندگی در سایت", `${siteUrl()}/account/reseller`)],
      [k.b("home", "منوی اصلی", "home")],
    ],
  };
}
