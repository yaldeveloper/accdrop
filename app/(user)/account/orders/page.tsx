"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isPaid, type Order } from "@/lib/account";
import { useAccount } from "@/components/account";
import { OrderRow } from "@/components/orders";
import { EmptyState } from "@/components/ui";

const TABS: [string, (o: Order) => boolean][] = [
  ["همه", () => true],
  ["در جریان", (o) => o.status === "pending" || o.status === "review" || (isPaid(o) && o.status !== "active")],
  ["تحویل شده", (o) => o.status === "active"],
  ["لغو و بازگشت وجه", (o) => o.status === "canceled" || o.status === "refunded"],
];

export default function OrdersPage() {
  const { orders, refreshOrders } = useAccount();
  const [tab, setTab] = useState(0);
  useEffect(() => { refreshOrders(); }, [refreshOrders]);
  const list = orders.filter(TABS[tab][1]);
  return (
    <>
      <header className="pg-h"><h1>سفارش‌ها</h1></header>
      {!orders.length ? <EmptyState icon="receipt" title="سفارشی ثبت نشده است" text="پس از خرید، وضعیت و اطلاعات تحویل هر سفارش اینجا نمایش داده می‌شود."><Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link></EmptyState> : <>
        <div className="chips" role="group" aria-label="وضعیت سفارش">{TABS.map(([t, f], i) => (i === 0 || orders.some(f)) && <button key={t} type="button" aria-pressed={tab === i} className={tab === i ? "on" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
        <div className="ords">{list.map((o) => <OrderRow key={o.code} order={o} />)}</div>
      </>}
    </>
  );
}
