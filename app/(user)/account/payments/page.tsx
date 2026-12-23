"use client";

import Link from "next/link";
import { useAccount } from "@/components/account";
import { StatusChip } from "@/components/orders";
import { EmptyState, Price } from "@/components/ui";
import { PAY_TITLE, type PayMethod } from "@/lib/billing";
import { faDate } from "@/lib/format";

/** Every order that money was sent for: confirmed, being checked, or returned. */
export default function PaymentsPage() {
  const { orders } = useAccount();
  const list = orders.filter((o) => o.paidAt || o.status === "review" || o.status === "refunded" || o.transfer);
  return (
    <>
      <header className="pg-h"><h1>پرداخت‌ها</h1><p>پرداخت‌های ثبت‌شده و وضعیت هر کدام.</p></header>
      {!list.length ? <EmptyState icon="card" title="پرداختی ثبت نشده است" text="پس از پرداخت اولین سفارش، سابقه آن اینجا نمایش داده می‌شود." /> : (
        <ul className="pays">{list.map((o) => (
          <li key={o.code} className="panel">
            <div><b>{PAY_TITLE[(o.payMethod as PayMethod) ?? "card"] ?? "پرداخت"}</b><small>{faDate(o.paidAt ?? (o.transfer?.at ? Date.parse(o.transfer.at) : o.createdAt))}</small>{(o.transfer?.ref || o.refId) && <small>شماره پیگیری: <bdi className="en">{o.transfer?.ref ?? o.refId}</bdi></small>}</div>
            <div className="r"><Price value={o.total} /><StatusChip order={o} /></div>
            <footer><Link className="link" href={`/orders/${o.code}`}>سفارش <bdi className="en">{o.code}</bdi></Link>{o.paidAt && <Link className="link" href={`/orders/${o.code}/invoice`}>فاکتور</Link>}</footer>
          </li>
        ))}</ul>
      )}
    </>
  );
}
