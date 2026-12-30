"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { shelves } from "@/lib/shelves";
import { useAccount } from "./account";
import { Icon, Wordmark } from "./brand";
import { openChat } from "./chat";
import { PixelDrop, PixelEdge } from "./pixels";
import { shelfHref } from "@/lib/shelf-pages";
import { SITE } from "@/lib/site";

const SOCIAL = { telegram: process.env.NEXT_PUBLIC_TELEGRAM_URL ?? "", instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "" };

/** The page dissolves into black, the categories are set as large as headlines, and the logo rains onto a lime floor. */
export function Footer() {
  const { pay } = useAccount();
  if (usePathname().startsWith("/admin")) return null;
  return (
    <footer className="ft2 on-dark">
      <PixelEdge className="ft-edge" />
      <div className="ft-body">
        <div className="wrap">
          <nav className="ft-cats" aria-label="دسته‌بندی سرویس‌ها"><ul>{shelves().map((s) => <li key={s.key}><Link href={shelfHref(s.key)}>{s.title}</Link></li>)}</ul></nav>
          <button type="button" className="ft-chat" onClick={openChat}>
            <Icon id="chat" /><span><b>گفتگو با پشتیبانی</b><small>هر روز، ۹ صبح تا ۱۲ شب</small></span><Icon id="left" />
          </button>
          <div className="ft-links">
            <nav aria-label="خدمات مشتریان"><h2>خدمات مشتریان</h2><ul>
              <li><Link href="/account/orders">پیگیری سفارش</Link></li><li><Link href="/guarantee">گارانتی و بازگشت وجه</Link></li>
              <li><Link href="/faq">سؤالات متداول</Link></li><li><Link href="/contact">تماس با ما</Link></li></ul></nav>
            <nav aria-label="اک‌دراپ"><h2>اک‌دراپ</h2><ul>
              <li><Link href="/about">درباره ما</Link></li><li><Link href="/blog">بلاگ</Link></li><li><Link href="/reseller">همکاری در فروش</Link></li>
              <li><Link href="/terms">قوانین و مقررات</Link></li><li><Link href="/privacy">حریم خصوصی</Link></li></ul></nav>
            <p>اشتراک ChatGPT، Gemini، اسپاتیفای و سرویس‌های دیگر با پرداخت تومانی.</p>
          </div>
        </div>
        <div className="ft-drop"><div className="wrap"><Wordmark /></div><PixelDrop className="ft-rain" /></div>
      </div>
      <div className="ft-end">
        <div className="wrap">
          <span>© ۱۴۰۵ اک‌دراپ</span>
          <span>پرداخت: کارت به کارت{pay.crypto ? "، ارز دیجیتال" : ""}</span>
          <span className="ft-soc">
            <a className="en" href="mailto:hello@accdrop.ir">hello@accdrop.ir</a>
            <a href={SITE.support} rel="noopener">پشتیبانی تلگرام</a>
            <a href={SITE.bot} rel="noopener">خرید در تلگرام</a>
            {SOCIAL.telegram && <a href={SOCIAL.telegram} rel="noopener">تلگرام</a>}{SOCIAL.instagram && <a href={SOCIAL.instagram} rel="noopener">اینستاگرام</a>}
          </span>
        </div>
      </div>
    </footer>
  );
}
