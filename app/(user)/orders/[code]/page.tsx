"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, useAccount, useOrder } from "@/components/account";
import { OrderDetail } from "@/components/orders";
import { useStore } from "@/components/store";
import { Crumbs, EmptyState } from "@/components/ui";
import { isPaid } from "@/lib/account";
import { itemOf, trackOnce } from "@/lib/analytics";

export default function OrderPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const router = useRouter();
  const { ready, user, now, orders } = useAccount();
  const { notify } = useStore();
  const { order, state, reload } = useOrder(code);
  const [paying, setPaying] = useState(false);

  // Counted once per order on this device, and only after the shop has confirmed the payment.
  useEffect(() => {
    if (!order || !isPaid(order)) return;
    const items = order.lines.map((l) => itemOf(l)), params = { transaction_id: order.code, currency: "IRT", value: order.total, items };
    trackOnce(order.code, "purchase", params);
    if (order.status === "active") trackOnce(order.code, "order_delivered", params);
    if (orders.some((o) => o.code !== order.code && isPaid(o) && o.createdAt < order.createdAt && o.lines.some((l) => order.lines.some((x) => x.id === l.id)))) trackOnce(order.code, "renewal_completed", params);
  }, [order, orders]);

  if (!ready || (user && state === "loading")) return <div className="wrap co2-wait" aria-busy="true"><div className="sk" /><div className="sk" /></div>;

  const pay = async () => {
    setPaying(true);
    const r = await api<{ payUrl: string }>(`/api/orders/${encodeURIComponent(code)}/pay`, { method: "POST", body: {} });
    if (!r.payUrl) { setPaying(false); notify(r.error === "expired" ? "مهلت پرداخت این سفارش پایان یافته است. لطفاً سفارش تازه‌ای ثبت کنید." : "صفحه پرداخت باز نشد. لطفاً دوباره تلاش کنید."); return; }
    if (r.payUrl.startsWith("/")) router.push(r.payUrl); else window.location.href = r.payUrl;
  };
  const cancel = async (reason: string) => {
    const r = await api<{ ok: boolean }>(`/api/orders/${encodeURIComponent(code)}/cancel`, { method: "POST", body: { reason } });
    if (!r.ok) { notify(r.error === "not_cancelable" ? "بخشی از این سفارش تحویل شده است. برای بازگشت وجه تیکت ثبت کنید." : "درخواست لغو ثبت نشد. لطفاً دوباره تلاش کنید."); return false; }
    notify("درخواست لغو ثبت شد.");
    await reload();
    return true;
  };

  return (
    <div className="wrap">
      <Crumbs items={[["سفارش‌ها", "/account/orders"], [code]]} />
      {order ? <OrderDetail order={order} now={now} onPay={pay} paying={paying} onCancel={cancel} />
        : user ? <EmptyState icon="receipt" title="سفارش پیدا نشد" text="کد سفارش را بررسی کنید. اگر با شماره موبایل دیگری خرید کرده‌اید، با همان حساب وارد شوید."><Link className="btn btn-main" href="/account/orders">مشاهده سفارش‌ها</Link></EmptyState>
          : <EmptyState icon="user" title="ابتدا وارد حساب شوید" text="جزئیات سفارش فقط برای صاحب آن نمایش داده می‌شود."><Link className="btn btn-main" href={`/login?next=/orders/${code}`}>ورود به حساب</Link></EmptyState>}
    </div>
  );
}
