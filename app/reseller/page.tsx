import type { Metadata } from "next";
import Link from "next/link";
import { RESELLER_RATE } from "@/lib/account";
import { PRODUCTS } from "@/lib/catalog";
import { fa } from "@/lib/format";
import { BrandLogo, Dots, Icon } from "@/components/brand";
import { ResellerForm } from "@/components/reseller";

export const metadata: Metadata = {
  title: "نمایندگی فروش اکانت هوش مصنوعی | همکاری در فروش",
  description: "نماینده فروش اک‌دراپ شو: اکانت ChatGPT، Gemini، Perplexity، موزیک و استریم را با قیمت همکاری بفروش، تحویل را به ما بسپار و سود ببر.",
  alternates: { canonical: "/reseller" },
};

const STEPS: [string, string][] = [
  ["درخواست بده", "فرم کوتاه پایین صفحه را پر کن. رایگان است."],
  ["تأیید و شروع", "ظرف یک روز کاری بررسی می‌کنیم و پنل نمایندگی‌ات فعال می‌شود."],
  ["بفروش، ما تحویل می‌دهیم", "با همان حساب سفارش بده؛ قیمت همکاری خودکار کم می‌شود و تحویل و گارانتی با ماست."],
];

const PCT = fa(Math.round(RESELLER_RATE * 100));

// Only what the program really does today. Tiers by monthly sales, referral links and unbranded delivery are not built,
// so they are not offered.
const BENEFITS: [string, string][] = [
  ["قیمت همکاری", RESELLER_RATE ? `${PCT}٪ زیر قیمت سایت، روی همه سفارش‌ها؛ هنگام پرداخت خودکار کم می‌شود.` : "زیر قیمت سایت، روی همه سفارش‌ها. درصدش به‌زودی اعلام می‌شود."],
  ["بدون موجودی و ریسک", "لازم نیست اکانتی از قبل بخری. هر وقت سفارش داشتی، ثبتش کن."],
  ["ضمانت ما پشت توست", "همان گارانتی سایت برای سفارش‌های تو هم هست. اگر تحویلی کار نکرد، ما جایگزین می‌کنیم."],
  ["همه‌چیز در حساب خودت", "سفارش‌ها، تحویلی‌ها و تاریخ پایان گارانتی هر کدام، در همان حساب کاربری."],
];

const FAQ: [string, string][] = [
  ["برای نمایندگی باید هزینه‌ای بپردازم؟", "نه. ثبت درخواست و عضویت رایگان است. فقط سفارش‌هایی که ثبت می‌کنی را با قیمت همکاری می‌پردازی."],
  ["حداقل فروش دارد؟", "نه. از اولین سفارش، قیمت همکاری داری."],
  ["قیمت همکاری با کد تخفیف جمع می‌شود؟", "نه. هر کدام بیشتر کم کند همان حساب می‌شود."],
  ["اگر اشتراک مشتری قطع شد چه؟", "همان ضمانت سایت برای نماینده‌ها هم هست: هر محصول مدت گارانتی خودش را دارد که قبل از خرید نوشته شده."],
];

export default function ResellerPage() {
  return (
    <main className="rs">
      <section className="rs-hero">
        <div className="wrap rs-hero-g">
          <div>
            <span className="rs-k"><Dots size={4} />نمایندگی فروش اک‌دراپ</span>
            <h1>ابزارهای حرفه‌ای را بفروش،<br /><b>تحویل با ما.</b></h1>
            <p className="lead">ChatGPT، اسپاتیفای، نتفلیکس و {fa(PRODUCTS.length - 3)} سرویس دیگر را با قیمت همکاری به مشتری‌هایت بفروش. بعد از ثبت سفارش، تحویل و پشتیبانی با ماست و گارانتی هر محصول سر جایش می‌ماند؛ سود با تو.</p>
            <div className="rs-cta"><a className="btn btn-paper" href="#apply">درخواست نمایندگی <Icon id="arrow" className="arrow" /></a><span className="muted">رایگان، بدون حداقل فروش</span></div>
          </div>
          <div className="rs-logos" aria-hidden="true">
            {PRODUCTS.map((p) => <span key={p.id}><BrandLogo id={p.id} size={30} /></span>)}
          </div>
        </div>
      </section>

      <div className="light">
        <section className="p2-sec">
          <div className="wrap">
            <div className="p2-h"><h2>چرا نماینده اک‌دراپ؟</h2></div>
            <ul className="rs-ben">{BENEFITS.map(([t, d]) => <li key={t}><Icon id="check" /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
          </div>
        </section>

        <section className="p2-sec">
          <div className="wrap p2-two">
            <div className="p2-h"><h2>قیمت همکاری</h2><p>{RESELLER_RATE ? "یک درصد ثابت برای همه نماینده‌ها و همه سرویس‌ها." : "درصد همکاری بعد از تأیید درخواستت، در پنل نمایندگی نوشته می‌شود."}</p></div>
            {RESELLER_RATE > 0 && (
              <div className="rs-tiers">
                <div className="mid"><small>همه نماینده‌ها</small><b className="num">{PCT}٪</b><span>زیر قیمت سایت</span><em>از اولین سفارش</em></div>
              </div>
            )}
          </div>
        </section>

        <section className="p2-sec">
          <div className="wrap p2-two">
            <div className="p2-h"><h2>چطور شروع کنم؟</h2></div>
            <ol className="rs-steps">{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
          </div>
        </section>
      </div>

      <section className="rs-apply" id="apply">
        <div className="wrap p2-two">
          <div className="p2-h">
            <h2>همین حالا درخواست بده</h2>
            <p className="muted">کمتر از دو دقیقه. بعد از تأیید، پنل نمایندگی در حساب کاربری‌ات فعال می‌شود.</p>
            <div className="faq rs-faq">
              {FAQ.map(([q, a]) => <details key={q}><summary>{q}<span className="pm" /></summary><p>{a}</p></details>)}
            </div>
          </div>
          <ResellerForm />
        </div>
      </section>
      <p className="wrap muted fine" style={{ paddingBottom: 40, textAlign: "right" }}><Link className="link" href="/guarantee">شرایط ضمانت</Link></p>
    </main>
  );
}
