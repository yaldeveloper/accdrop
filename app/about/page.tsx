import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { Icon } from "@/components/brand";
import { ProofStrip } from "@/components/proof";
import { listed } from "@/lib/catalog";
import { fa } from "@/lib/format";
import { loadCatalog } from "@/lib/server/catalog";
import { pageMeta } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = pageMeta({ title: "درباره ما: فروشگاه اشتراک سرویس‌های خارجی با پرداخت تومانی", description: "اک‌دراپ فروشگاه اشتراک سرویس‌های خارجی با پرداخت تومانی است. اینجا بخوانید چه کاری انجام می‌دهیم و سفارش شما چگونه پیش می‌رود.", path: "/about" });

export default async function AboutPage() {
  await loadCatalog();
  return (
    <DocPage title="درباره اک‌دراپ" lead="اک‌دراپ خرید و تمدید اشتراک سرویس‌های خارجی را برای کاربران ایرانی با پرداخت تومانی ممکن می‌کند.">
      <h2>چه کاری انجام می‌دهیم</h2>
      <p>بسیاری از سرویس‌های هوش مصنوعی، آموزشی، موسیقی و نرم‌افزاری فقط با کارت بانکی بین‌المللی فروخته می‌شوند. ما اشتراک، کد یا اکانت این سرویس‌ها را تهیه می‌کنیم و شما هزینه آن را به تومان می‌پردازید. در حال حاضر {fa(listed().length)} سرویس در <Link className="link" href="/services">فهرست سرویس‌ها</Link> قرار دارد.</p>
      <section className="doc-cards" aria-label="روش کار ما">
        <div><Icon id="tag" /><b>اطلاعات کامل پیش از خرید</b><span>قیمت نهایی، روش تحویل، زمان معمول و گارانتی هر محصول در صفحه آن نوشته شده است.</span></div>
        <div><Icon id="receipt" /><b>پیگیری در حساب کاربری</b><span>وضعیت سفارش، اطلاعات تحویل و زمان تمدید در یک جا نگهداری می‌شود.</span></div>
        <div><Icon id="shield" /><b>گارانتی مشخص</b><span>اگر محصول تحویل‌شده کار نکند، جایگزین می‌شود یا مبلغ آن بازمی‌گردد.</span></div>
      </section>
      <ProofStrip />
      <h2>سفارش شما چگونه پیش می‌رود</h2>
      <ul>
        <li>محصول و مدت مورد نظر را انتخاب و سفارش را ثبت می‌کنید.</li>
        <li>مبلغ را کارت به کارت واریز و رسید را ثبت می‌کنید.</li>
        <li>رسید بررسی می‌شود و پس از تأیید، سفارش آماده و در صفحه سفارش تحویل داده می‌شود.</li>
      </ul>
      <h2>ارتباط ما با سازندگان سرویس‌ها</h2>
      <p>اک‌دراپ فروشنده مستقل است و نماینده رسمی OpenAI، Google، Spotify یا سایر شرکت‌های سازنده نیست. نام و لوگوی هر سرویس متعلق به مالک آن است و فقط برای معرفی محصول استفاده شده است.</p>
      <h2>ارتباط با ما</h2>
      <p>پشتیبانی هر روز از ۹ صبح تا ۱۲ شب پاسخگو است. راه‌های ارتباطی در صفحه <Link className="link" href="/contact">تماس با ما</Link> آمده است.</p>
    </DocPage>
  );
}
