"use client";

import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap narrow err-pg"><EmptyState icon="alert" title="صفحه بارگذاری نشد" text="مشکلی در نمایش این صفحه پیش آمد. سبد خرید و سفارش‌های شما حفظ شده‌اند.">
      <div className="acts"><button type="button" className="btn btn-main" onClick={reset}>تلاش دوباره</button><Link className="btn btn-line" href="/contact">تماس با پشتیبانی</Link></div></EmptyState></main>
  );
}
