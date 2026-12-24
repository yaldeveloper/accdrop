"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/components/account";
import { Icon } from "@/components/brand";
import { fa } from "@/lib/format";

const NAV = [
  ["/account", "نمای کلی", "grid"],
  ["/account/subscriptions", "اشتراک‌های من", "refresh"],
  ["/account/orders", "سفارش‌ها", "receipt"],
  ["/account/payments", "پرداخت‌ها", "card"],
  ["/account/tickets", "تیکت‌ها", "chat"],
  ["/account/profile", "اطلاعات حساب", "user"],
  ["/account/invite", "دعوت از دوستان", "gift"],
  ["/account/reseller", "نمایندگی", "users"],
] as const;

export default function AccountLayout({ children }: { children: ReactNode }) {
  const { ready, user, logout, invite, credit } = useAccount();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (ready && !user) router.replace(`/login?next=${encodeURIComponent(path + window.location.search)}`); }, [ready, user, path, router]);
  // On a phone the tabs scroll sideways: keep the current one in sight.
  useEffect(() => { document.querySelector(".acct-nav .on")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [path, user]);
  if (!ready || !user) return <div className="wrap co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;
  return (
    <div className="wrap acct">
      <aside className="acct-side">
        <p className="acct-me"><span aria-hidden="true"><Icon id="user" /></span><span><b>{user.name || "حساب کاربری"}</b><small className="num">{fa(user.mobile)}</small></span></p>
        <nav className="acct-nav" aria-label="حساب کاربری">
          {NAV.filter(([href]) => href !== "/account/invite" || invite || credit > 0 || path.startsWith(href)).map(([href, label, icon]) => {
            const on = href === "/account" ? path === href : path.startsWith(href);
            return <Link key={href} href={href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}><Icon id={icon} />{label}</Link>;
          })}
          {user.isAdmin && <Link href="/admin"><Icon id="monitor" />پنل مدیریت</Link>}
          <button type="button" onClick={async () => { await logout(); router.push("/"); }}><Icon id="logout" />خروج</button>
        </nav>
      </aside>
      <div className="acct-main">{children}</div>
    </div>
  );
}
