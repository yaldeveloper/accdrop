"use client";

import { useEffect, useState } from "react";
import { fa } from "@/lib/format";

type Proof = { delivered: number | null; medianMinutes: number | null; withinHour: number | null; sample: number; reviews: { count: number; avg: number } | null };

/**
 * The shop's track record, measured from real orders and verified reviews (/api/proof). Each number appears only once
 * there is enough data behind it; with none, nothing is rendered. Never typed in by hand.
 */
export function ProofStrip({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [p, setP] = useState<Proof | null>(null);
  useEffect(() => {
    fetch("/api/proof").then((r) => (r.ok ? r.json() : null)).then((v) => v && setP(v)).catch(() => {});
  }, []);
  if (!p) return null;
  const items: [string, string][] = [];
  if (p.delivered) items.push([fa(p.delivered), "سفارش تحویل‌شده"]);
  if (p.medianMinutes) items.push([p.medianMinutes < 60 ? `${fa(p.medianMinutes)} دقیقه` : `${fa(Math.round(p.medianMinutes / 6) / 10)} ساعت`, "میانه زمان از پرداخت تا تحویل، ۶۰ روز اخیر"]);
  if (p.withinHour !== null && p.withinHour !== undefined) items.push([`${fa(Math.round(p.withinHour * 100))}٪`, "سفارش‌های ۶۰ روز اخیر که زیر یک ساعت تحویل شدند"]);
  if (p.reviews) items.push([`${fa(p.reviews.avg)} از ۵`, `میانگین ${fa(p.reviews.count)} نظر از خریداران واقعی`]);
  if (!items.length) return null;
  return (
    <div className={`proof proof-${tone}`}>
      <dl>{items.map(([v, k]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
      <small>از سفارش‌ها و نظرهای ثبت‌شده در همین سایت، خودکار حساب می‌شود.</small>
    </div>
  );
}
