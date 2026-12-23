"use client";

import { useState } from "react";
import { productById } from "@/lib/catalog";
import { fa, money } from "@/lib/format";
import { cardPrice } from "@/lib/versions";
import { ProductGrid } from "./product-card";

const STEPS = [300_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000, 10_000_000, 15_000_000, 20_000_000];
const SHOWN = 4;

/** «With this much, you can buy…»: products in stock whose starting price fits, the closest to the budget first. */
export function BudgetFinder({ ids }: { ids: string[] }) {
  const all = ids.map(productById).map((p) => ({ p, price: cardPrice(p).price })).sort((a, b) => b.price - a.price);
  const fits = (max: number) => all.filter((x) => x.price <= max);
  // Only steps that change something: from the first that buys anything to the first that buys everything.
  const steps = STEPS.filter((s, i) => fits(s).length > 0 && fits(s).length !== fits(STEPS[i - 1] ?? 0).length);
  const [i, setI] = useState(() => Math.max(0, steps.findIndex((s) => fits(s).length >= SHOWN)));
  if (!steps.length) return null;
  const at = Math.min(i, steps.length - 1), found = fits(steps[at]);
  return (
    <section className="sec bf" aria-labelledby="bf-h">
      <div className="bf-t">
        <h2 id="bf-h">با بودجه شما چه می‌شود خرید؟</h2>
        <label htmlFor="bf-r">تا <b>{money(steps[at])}</b> تومان</label>
        <div className="rng">
          <button type="button" onClick={() => setI(at - 1)} disabled={at === 0} aria-label="بودجه کمتر">−</button>
          <input id="bf-r" type="range" min={0} max={steps.length - 1} step={1} value={at} aria-valuetext={`تا ${money(steps[at])} تومان`} onChange={(e) => setI(Number(e.target.value))}
            style={{ "--p": `${steps.length > 1 ? (at / (steps.length - 1)) * 100 : 100}%` } as React.CSSProperties} />
          <button type="button" onClick={() => setI(at + 1)} disabled={at === steps.length - 1} aria-label="بودجه بیشتر">+</button>
        </div>
        <p role="status">{fa(found.length)} سرویس با این بودجه موجود است{found.length > SHOWN ? `؛ ${fa(SHOWN)} مورد نزدیک‌تر به بودجه شما:` : ":"}</p>
      </div>
      <div className="bf-l"><ProductGrid items={found.slice(0, SHOWN).map((x) => x.p)} list="home_budget" /></div>
    </section>
  );
}
