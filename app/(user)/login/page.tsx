"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginFlow } from "@/components/login";
import { useAccount } from "@/components/account";
import { TelegramLogin } from "@/components/telegram";

/** Only a page of this site: a link like /login?next=https://… must not carry a customer elsewhere after signing in. */
const inside = (v: string | null) => {
  try { const u = new URL(v || "/account", location.origin); return u.origin === location.origin ? u.pathname + u.search + u.hash : "/account"; } catch { return "/account"; }
};

function Login() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { ready, user } = useAccount();
  const checked = useRef(false);
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    if (user) router.replace(inside(next));
  }, [ready, user, next, router]);
  return (
    <div className="wrap auth">
      <TelegramLogin onDone={() => router.replace(inside(next))} />
      <div className="panel"><LoginFlow onDone={() => router.replace(inside(next))} /></div>
      <p className="muted">در حساب کاربری، وضعیت سفارش‌ها، اطلاعات تحویل، زمان پایان اشتراک‌ها و تیکت‌های پشتیبانی را می‌بینید.</p>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}
