import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { Icon } from "@/components/brand";
import { ProofStrip } from "@/components/proof";
import { ProductLogo } from "@/components/ui";
import { listed, variantsOf } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { fa } from "@/lib/format";
import { loadCatalog } from "@/lib/server/catalog";
import { SHELF_ICON, shelfOf, shelves } from "@/lib/shelves";
import { warrantyOf } from "@/lib/facts";
import { pageMeta } from "@/lib/site";

export const revalidate = 60;

export const metadata: Metadata = pageMeta({ title: "گارانتی و بازگشت وجه", description: "شرایط گارانتی، لغو سفارش و بازگشت وجه در اک‌دراپ و مدت گارانتی هر محصول.", path: "/guarantee" });

export default async function GuaranteePage() {
  await loadCatalog();
  return (
    <DocPage title="گارانتی و بازگشت وجه" lead="مدت گارانتی هر محصول پیش از خرید در صفحه آن و هنگام تسویه حساب نوشته شده است. این صفحه معنی هر نوع گارانتی و روش بازگشت وجه را توضیح می‌دهد." updated="دی ۱۴۰۵">
      <section className="doc-cards" aria-label="خلاصه گارانتی">
        <div><Icon id="box" /><b>پیش از تحویل</b><span>منصرف شدید؟ سفارش را از صفحه‌اش لغو کنید؛ کل مبلغ به کارتتان برمی‌گردد.</span></div>
        <div><Icon id="check" /><b>هنگام تحویل</b><span>کد یا اکانت کار نکرد؟ عوضش می‌کنیم یا کل پولتان را برمی‌گردانیم.</span></div>
        <div><Icon id="shield" /><b>در مدت گارانتی</b><span>اشتراک وسط کار قطع شد؟ جایگزین می‌کنیم یا پول روزهای باقی‌مانده را پس می‌دهیم.</span></div>
      </section>
      <ProofStrip />

      <h2>۱. انواع گارانتی</h2>
      <ul>
        <li><b>گارانتی مدت‌دار</b> (مانند ۲۵ روز، یک ماه یا تا پایان اشتراک): اگر محصول در این مدت از کار بیفتد، ظرف ۲۴ ساعت پس از گزارش شما جایگزین می‌شود. اگر جایگزینی ممکن نباشد، مبلغ روزهای باقی‌مانده بازگردانده می‌شود.</li>
        <li><b>گارانتی تحویل</b> (کدها، گیفت‌کارت‌ها و اعتبارها): محصول باید هنگام تحویل سالم باشد؛ در غیر این صورت جایگزین می‌شود یا کل مبلغ بازمی‌گردد. پس از استفاده از کد، گارانتی پایان می‌یابد.</li>
        <li><b>گارانتی کوتاه</b> (۲۴ یا ۴۸ ساعت): فقط همین مدت را پوشش می‌دهد. محصول را همان روز اول بررسی کنید.</li>
        <li><b>بدون گارانتی:</b> فقط سالم بودن محصول هنگام تحویل تضمین می‌شود. این موضوع پیش از خرید مشخص شده است.</li>
      </ul>

      <h2>۲. گارانتی هر محصول</h2>
      <div className="gw">{shelves().map((s) => (
        <details key={s.key}>
          <summary><Icon id={SHELF_ICON[s.key]} />{s.title} <small>{fa(s.count)} سرویس</small><Icon id="down" /></summary>
          <ul>{listed().filter((p) => shelfOf(p) === s.key).flatMap(variantsOf).map((p) => { const w = warrantyOf(p); return (
            <li key={p.id}><ProductLogo id={p.id} size={32} /><Link href={productHref(p)}><bdi>{p.name}</bdi></Link><span className={`w-${w.level}`}>{w.label}</span></li>
          ); })}</ul>
        </details>
      ))}</div>

      <h2>۳. لغو سفارش و زمان بازگشت وجه</h2>
      <p>تا زمانی که چیزی تحویل نشده باشد، در صفحه سفارش روی «لغو سفارش و بازگشت وجه» بزنید. کل مبلغ حداکثر تا ۷۲ ساعت کاری به کارت شما بازمی‌گردد. پس از تحویل کد یا اطلاعات اکانت، لغو سفارش ممکن نیست، اما گارانتی محصول برقرار است.</p>

      <h2>۴. مواردی که شامل گارانتی نیست</h2>
      <ul>
        <li>تغییر رمز، ایمیل یا ورود دومرحله‌ای، در محصولاتی که راهنمای آن‌ها این کار را منع کرده است، یا ورود با دستگاه‌های بیش از حد مجاز.</li>
        <li>در اختیار دیگران قرار دادن اکانت یا فروش دوباره آن بدون نمایندگی.</li>
        <li>مسدود شدن حساب به دلیل نقض قوانین سرویس‌دهنده اصلی توسط کاربر.</li>
        <li>وارد کردن ایمیل یا نام کاربری اشتباه، اگر پیش از تحویل به ما اطلاع داده نشده باشد.</li>
      </ul>

      <h2>۵. ثبت درخواست گارانتی</h2>
      <p>در <Link className="link" href="/account/orders">بخش سفارش‌ها</Link>، سفارش مورد نظر را باز کنید و «پشتیبانی این سفارش» را انتخاب کنید. تاریخ پایان گارانتی هر محصول همان‌جا نوشته شده است.</p>
    </DocPage>
  );
}
