import type { Metadata } from "next";
import Link from "next/link";
import { ChatCard } from "@/components/chat-card";
import { DocPage } from "@/components/doc-page";
import { Icon } from "@/components/brand";
import { SITE, pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({ title: "تماس با ما", description: "پشتیبانی فارسی اک‌دراپ، هر روز ۹ صبح تا ۱۲ شب؛ گفتگوی آنلاین، تیکت و ایمیل.", path: "/contact" });

export default function ContactPage() {
  return (
    <DocPage title="تماس با ما" lead="پشتیبانی هر روز، از جمله روزهای تعطیل، از ۹ صبح تا ۱۲ شب پاسخگو است.">
      <section className="doc-cards" aria-label="راه‌های ارتباطی">
        <ChatCard />
        <Link href="/account/tickets/new"><Icon id="receipt" /><b>ثبت تیکت</b><span>برای پیگیری سفارش، پرداخت و گارانتی. پاسخ در حساب کاربری شما نمایش داده می‌شود.</span></Link>
        <a href={SITE.support} rel="noopener"><Icon id="chat" /><b>پشتیبانی در تلگرام</b><span>هر روز ۹ صبح تا ۱۲ شب: <bdi className="en">@accdrop_support</bdi></span></a>
        <a href={SITE.bot} rel="noopener"><Icon id="bag" /><b>ربات تلگرام اک‌دراپ</b><span>خرید، پرداخت و تحویل سفارش داخل تلگرام: <bdi className="en">@Accdropshop_bot</bdi></span></a>
        <a href="mailto:hello@accdrop.ir"><Icon id="mail" /><b className="en">hello@accdrop.ir</b><span>برای همکاری و امور اداری.</span></a>
      </section>
      <h2>پیگیری سفارش</h2>
      <p>وضعیت همه سفارش‌ها در بخش <Link className="link" href="/account/orders">سفارش‌ها</Link> دیده می‌شود. اگر درباره سفارش خاصی پیام می‌دهید، کد آن را که با AD شروع می‌شود همراه پیام بفرستید.</p>
      <h2>رمز عبور را فراموش کرده‌اید؟</h2>
      <p>از گفتگوی آنلاین به پشتیبانی پیام دهید. پس از بررسی مالکیت حساب، رمز موقت برای شما ساخته می‌شود.</p>
      <h2>پیش از تماس</h2>
      <p>پاسخ بسیاری از پرسش‌ها در صفحه <Link className="link" href="/faq">سؤالات متداول</Link> آمده است. پشتیبانی هرگز رمز بانکی، رمز دوم یا CVV2 شما را درخواست نمی‌کند.</p>
    </DocPage>
  );
}
