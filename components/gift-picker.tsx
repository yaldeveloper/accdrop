"use client";

import { useState } from "react";
import Link from "next/link";
import { productById } from "@/lib/catalog";
import { choicesOf } from "@/lib/cards";
import { itemOf, track } from "@/lib/analytics";
import { fa, money } from "@/lib/format";
import { ProductMark } from "./brand";
import { Price } from "./ui";

/** Region and amount of a gift card, chosen on the home page: the card and its price follow. */
export function GiftPicker({ ids }: { ids: string[] }) {
  const cards = ids.map(productById).map((p) => ({ p, choices: choicesOf(p) })).filter((x) => x.choices.length > 0);
  const [region, setRegion] = useState(0);
  const [step, setStep] = useState<number[]>(() => cards.map((x) => Math.floor((x.choices.length - 1) / 3)));
  const { p, choices } = cards[region] ?? cards[0];
  const i = Math.min(step[region] ?? 0, choices.length - 1), c = choices[i];
  // «iTunes آمریکا» → «آمریکا»: the maker is already on the card.
  const place = (name: string) => name.replace(/[A-Za-z]+/g, "").trim() || name;
  const move = (n: number) => setStep(step.map((s, k) => (k === region ? Math.max(0, Math.min(choices.length - 1, n)) : s)));
  const brand = p.name.match(/[A-Za-z]+/)?.[0] ?? p.maker;
  return (
    <section className="sec gp" aria-labelledby="gp-h">
      <div className="gp-c" aria-hidden="true">
        <ProductMark id={p.id} className="gp-m" />
        <span className="gp-n en">{brand}</span>
        <b><bdi>{fa(c.label)}</bdi></b>
        <span>{place(p.name)}</span>
      </div>
      <div className="gp-f">
        <h2 id="gp-h">گیفت کارت خودتان را بسازید</h2>
        <div className="gp-r" role="group" aria-label="کشور گیفت کارت">
          {cards.map((x, k) => <button type="button" key={x.p.id} aria-pressed={k === region} onClick={() => setRegion(k)}>{place(x.p.name)}</button>)}
        </div>
        <label className="gp-l" htmlFor="gp-a">مبلغ کارت <output htmlFor="gp-a"><bdi>{fa(c.label)}</bdi></output></label>
        <div className="rng">
          <button type="button" onClick={() => move(i - 1)} disabled={i === 0} aria-label="مبلغ کمتر">−</button>
          <input id="gp-a" type="range" min={0} max={choices.length - 1} step={1} value={i} aria-valuetext={`${fa(c.label)}، ${money(c.price)} تومان`} onChange={(e) => move(Number(e.target.value))}
            style={{ "--p": `${choices.length > 1 ? (i / (choices.length - 1)) * 100 : 100}%` } as React.CSSProperties} />
          <button type="button" onClick={() => move(i + 1)} disabled={i === choices.length - 1} aria-label="مبلغ بیشتر">+</button>
        </div>
        <div className="gp-b">
          <Price value={c.price} />
          <Link className="btn btn-main" href={c.href} onClick={() => track("select_item", { item_list_name: "home_gift", items: [itemOf(c)] })}>خرید گیفت کارت</Link>
        </div>
      </div>
    </section>
  );
}
