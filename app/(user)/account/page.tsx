"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAccount } from "@/components/account";
import { Icon } from "@/components/brand";
import { SubCard, heldLines, isLive } from "@/components/dashboard";
import { OrderRow } from "@/components/orders";
import { EmptyState } from "@/components/ui";
import { fa, money } from "@/lib/format";

export default function AccountHome() {
  const { user, orders, now, refreshOrders, invite, credit } = useAccount();
  useEffect(() => { refreshOrders(); }, [refreshOrders]);
  const live = heldLines(orders, now).filter(isLive);
  const unpaid = orders.filter((o) => o.status === "pending");
  const name = user?.name.trim().split(" ")[0];
  return (
    <>
      <header className="pg-h"><h1>{name ? `سلام، ${name}` : "حساب کاربری"}</h1></header>
      {unpaid.length > 0 && (
        <div className="note warn"><Icon id="clock" /><span>{unpaid.length === 1 ? <>سفارش <bdi className="en">{unpaid[0].code}</bdi> در انتظار پرداخت است.</> : <>{fa(unpaid.length)} سفارش در انتظار پرداخت دارید.</>} <Link className="link" href={unpaid.length === 1 ? `/orders/${unpaid[0].code}` : "/account/orders"}>ادامه پرداخت</Link></span></div>
      )}
      {!orders.length ? (
        <EmptyState icon="bag" title="هنوز سفارشی ثبت نکرده‌اید" text="پس از اولین خرید، سفارش‌ها، اطلاعات تحویل و زمان تمدید اشتراک‌ها اینجا نمایش داده می‌شود.">
          <Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link>
        </EmptyState>
      ) : <>
        {live.length > 0 && (
          <section>
            <div className="sec-h"><h2>اشتراک‌های فعال</h2><Link className="more" href="/account/subscriptions">همه اشتراک‌ها<Icon id="left" /></Link></div>
            <div className="subs">{live.slice(0, 2).map((h, i) => <SubCard key={i} h={h} />)}</div>
          </section>
        )}
        <section>
          <div className="sec-h"><h2>آخرین سفارش‌ها</h2>{orders.length > 3 && <Link className="more" href="/account/orders">همه سفارش‌ها<Icon id="left" /></Link>}</div>
          <div className="ords">{orders.slice(0, 3).map((o) => <OrderRow key={o.code} order={o} />)}</div>
        </section>
      </>}
      {(invite || credit > 0) && (
        <section className="acct-inv"><div><h2>دعوت از دوستان</h2><p>{credit > 0 ? <>اعتبار خرید شما: <b className="num">{money(credit)}</b> تومان. </> : null}{invite ? "دوستانتان را دعوت کنید و برای اولین خریدشان اعتبار هدیه بگیرید." : null}</p></div>
          <Link className="btn btn-dark" href="/account/invite"><Icon id="gift" />{invite ? "لینک دعوت من" : "گردش اعتبار"}</Link></section>
      )}
      <section className="panel acct-help"><div><h2>به راهنمایی نیاز دارید؟</h2><p className="muted">درباره سفارش، فعال‌سازی یا پرداخت به پشتیبانی پیام دهید.</p></div><Link className="btn btn-line" href="/account/tickets/new"><Icon id="chat" />ثبت تیکت</Link></section>
    </>
  );
}
