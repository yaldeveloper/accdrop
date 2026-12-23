import type { Metadata } from "next";
import Link from "next/link";
import { RESELLER_RATE } from "@/lib/account";
import { fa } from "@/lib/format";
import { Icon } from "@/components/brand";
import { ResellerForm } from "@/components/reseller";
import { Crumbs } from "@/components/ui";

export const metadata: Metadata = {
  title: "نمایندگی فروش اکانت هوش مصنوعی | همکاری در فروش",
  description: "با قیمت همکاری اشتراک ChatGPT، Gemini، Perplexity و سرویس‌های دیگر را بفروشید؛ تحویل و گارانتی با اک‌دراپ است.",
  alternates: { canonical: "/reseller" },
};

const PCT = fa(Math.round(RESELLER_RATE * 100));

// Only what the program really does today.
const BENEFITS: [icon: string, title: string, text: string][] = [
  ["tag", "قیمت همکاری", RESELLER_RATE ? `${PCT}٪ زیر قیمت سایت، روی همه سفارش‌ها. هنگام ثبت سفارش خودکار اعمال می‌شود.` : "پایین‌تر از قیمت سایت، روی همه سفارش‌ها. درصد همکاری به نماینده‌های تأییدشده اعلام می‌شود."],
  ["box", "بدون نیاز به موجودی", "لازم نیست اکانتی از پیش بخرید. هر زمان سفارش داشتید، آن را ثبت کنید."],
  ["shield", "همان گارانتی سایت", "گارانتی هر محصول برای سفارش‌های نماینده‌ها هم برقرار است."],
  ["receipt", "پیگیری در یک حساب", "سفارش‌ها، اطلاعات تحویل و تاریخ پایان گارانتی در حساب کاربری شما نگهداری می‌شود."],
];
const STEPS: [string, string][] = [
  ["ثبت درخواست", "فرم همین صفحه را تکمیل کنید."],
  ["بررسی و تأیید", "درخواست‌ها معمولاً ظرف یک روز کاری بررسی می‌شوند."],
  ["ثبت سفارش با قیمت همکاری", "با همان حساب سفارش می‌دهید. تحویل و گارانتی با ما است."],
];
const FAQ: [string, string][] = [
  ["آیا نمایندگی هزینه دارد؟", "خیر. ثبت درخواست و عضویت رایگان است و فقط هزینه سفارش‌هایی را که ثبت می‌کنید می‌پردازید."],
  ["آیا حداقل فروش لازم است؟", "خیر. قیمت همکاری از اولین سفارش اعمال می‌شود."],
  ["آیا قیمت همکاری با کد تخفیف جمع می‌شود؟", "خیر. هر کدام که تخفیف بیشتری داشته باشد اعمال می‌شود."],
  ["اگر اشتراک مشتری قطع شود چه می‌شود؟", "گارانتی همان محصول برقرار است. مدت گارانتی هر محصول پیش از خرید در صفحه آن نوشته شده است."],
];

export default function ResellerPage() {
  return (
    <main className="wrap rs2">
      <div>
        <Crumbs items={[["نمایندگی فروش"]]} />
        <section className="hero3 on-dark"><div className="hero3-t"><h1>برنامه نمایندگی فروش</h1><p>سرویس‌های اک‌دراپ را با قیمت همکاری به مشتریان خود بفروشید. تحویل و گارانتی سفارش‌ها با ما است.</p><a className="btn btn-main" href="#apply">ثبت درخواست</a></div></section>
      </div>
      <section><div className="sec-h"><h2>مزایای همکاری</h2></div><ul className="rs-g">{BENEFITS.map(([i, t, d]) => <li key={t} className="panel"><Icon id={i} /><h3>{t}</h3><p>{d}</p></li>)}</ul></section>
      <section className="trust"><h2>مراحل شروع</h2><ol>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><p>{d}</p></li>)}</ol></section>
      <section className="rs-a" id="apply">
        <div><div className="sec-h"><h2>سؤالات متداول</h2></div><div className="qa">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div>
          <p className="faq-end"><Link className="link" href="/guarantee">شرایط گارانتی و بازگشت وجه</Link></p></div>
        <ResellerForm />
      </section>
    </main>
  );
}
