"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { deliveryOf, extrasLabel, isOut, planKeys, productById } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { fa } from "@/lib/format";
import { termOf } from "@/lib/terms";
import { Icon } from "./brand";
import { Dialog, DialogHead, EmptyState, Price, ProductLogo } from "./ui";
import { useStore } from "./store";

/** The cart. Buying one product goes straight to checkout; this is for orders of several. */
export function CartDrawer() {
  const { cart, total, cartOpen, removeLine, updateLine, close } = useStore();
  const router = useRouter();
  return (
    <Dialog open={cartOpen} onClose={close} label="سبد خرید" kind="side">
      <DialogHead title={cart.length ? `سبد خرید (${fa(cart.length)})` : "سبد خرید"} onClose={close} />
      <div className="dlg-b">
        {cart.length ? (
          <ul className="cl">
            {cart.map((l, i) => {
              const p = productById(l.id);
              const plans = planKeys(p).filter((m) => p.plans[m]?.[l.type] && !isOut(p, m, l.type));
              return (
                <li key={i}>
                  <ProductLogo id={p.id} size={48} />
                  <div className="cl-t">
                    <Link className="en" href={productHref(p)} onClick={close}><bdi>{p.name}</bdi></Link>
                    <small>{deliveryOf(p, l.type).title}{extrasLabel(l) ? `، ${extrasLabel(l)}` : ""}</small>
                    {plans.length > 1 ? (
                      <select className="inp cl-sel" aria-label={`مدت ${p.name}`} value={l.plan} onChange={(e) => updateLine(i, { plan: e.target.value })}>
                        {plans.map((m) => <option key={m} value={m}>{termOf(p, m)}</option>)}
                      </select>
                    ) : <small>{termOf(p, l.plan)}</small>}
                  </div>
                  <div className="cl-e"><Price value={l.price} />
                    <button type="button" className="icon-btn" onClick={() => removeLine(i)} aria-label={`حذف ${p.name}`}><Icon id="trash" /></button></div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon="bag" title="سبد خرید خالی است" text="ChatGPT، اسپاتیفای یا هر سرویسی که لازم دارید را اضافه کنید؛ همه‌چیز را یک‌جا پرداخت می‌کنید.">
            <Link className="btn btn-dark" href="/services" onClick={close}>مشاهده سرویس‌ها</Link>
          </EmptyState>
        )}
      </div>
      {cart.length > 0 && (
        <div className="dlg-f">
          <div className="cl-sum"><span>جمع سبد خرید</span><Price value={total} /></div>
          <small className="muted">کد تخفیف را در مرحله بعد وارد می‌کنید.</small>
          <button type="button" className="btn btn-main btn-block" onClick={() => { close(); router.push("/checkout"); }}>ادامه و تسویه حساب</button>
        </div>
      )}
    </Dialog>
  );
}
