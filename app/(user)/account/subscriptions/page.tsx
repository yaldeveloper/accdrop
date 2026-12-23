"use client";

import Link from "next/link";
import { useAccount } from "@/components/account";
import { SubCard, heldLines, isLive } from "@/components/dashboard";
import { EmptyState } from "@/components/ui";

export default function SubscriptionsPage() {
  const { orders, now } = useAccount();
  const all = heldLines(orders, now), live = all.filter(isLive), past = all.filter((h) => !isLive(h));
  return (
    <>
      <header className="pg-h"><h1>اشتراک‌های من</h1><p>زمان باقی‌مانده هر اشتراک و تمدید همان پلن.</p></header>
      {!all.length && <EmptyState icon="refresh" title="اشتراک فعالی ندارید" text="اشتراک‌هایی که خریداری می‌کنید، با تاریخ پایان و امکان تمدید در این بخش نمایش داده می‌شوند."><Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link></EmptyState>}
      {live.length > 0 && <div className="subs">{live.map((h, i) => <SubCard key={i} h={h} />)}</div>}
      {past.length > 0 && <section><div className="sec-h"><h2>پایان‌یافته</h2></div><div className="subs">{past.map((h, i) => <SubCard key={i} h={h} />)}</div></section>}
    </>
  );
}
