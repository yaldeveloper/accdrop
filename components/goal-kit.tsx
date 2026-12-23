"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import type { Goal } from "@/lib/goals";
import { itemOf, track } from "@/lib/analytics";
import { fa } from "@/lib/format";
import { Icon } from "./brand";
import { useStore } from "./store";
import { Price, ProductLogo } from "./ui";

/** Ground and text of the kit, one pair per goal. */
const LOOK: Record<string, [string, string]> = {
  slides: ["#FF7A45", "#0B0C0E"], video: ["#6D28D9", "#FFFFFF"], language: ["#FFE14D", "#0B0C0E"], job: ["#39ADF0", "#0B0C0E"], team: ["#0B0C0E", "#FFFFFF"], study: ["#1ED760", "#0B0C0E"],
};

/** Choose a goal, get the products that serve it together; leave out any of them and buy the rest in one go. */
export function GoalKit({ goals }: { goals: Goal[] }) {
  const { addLines, openCart, notify } = useStore();
  const [at, setAt] = useState(0);
  const [out, setOut] = useState<string[]>([]);
  const goal = goals[Math.min(at, goals.length - 1)];
  if (!goal) return null;
  const chosen = goal.items.filter((x) => !out.includes(x.id)), total = chosen.reduce((s, x) => s + x.price, 0);
  const [bg, ink] = LOOK[goal.key] ?? LOOK.slides;
  const add = () => {
    if (!addLines(chosen.map(({ id, plan, type }) => ({ id, plan, type })))) notify("این سرویس‌ها از قبل در سبد خرید شما هستند.");
    openCart();
  };
  return (
    <section className="sec gk" aria-labelledby="gk-h">
      <div className="gk-q">
        <h2 id="gk-h">می‌خواهید چه کاری انجام دهید؟</h2>
        <div className="gk-g" role="group" aria-labelledby="gk-h">
          {goals.map((g, i) => <button type="button" key={g.key} aria-pressed={g === goal} onClick={() => { setAt(i); setOut([]); }}>{g.title}</button>)}
        </div>
      </div>
      <div className="gk-k" style={{ "--b": bg, "--i": ink } as CSSProperties}>
        <h3 className="sr">سرویس‌های مناسب این کار</h3>
        <ul key={goal.key}>
          {goal.items.map((x) => {
            const on = !out.includes(x.id);
            return (
              <li key={x.id} className={on ? "" : "off"}>
                <ProductLogo id={x.id} size={52} />
                <div><Link href={x.href} onClick={() => track("select_item", { item_list_name: "home_goal", items: [itemOf(x)] })}><bdi dir={/[\u0600-\u06FF]/.test(x.name) ? "rtl" : "ltr"}>{x.name}</bdi></Link><p>{x.role}</p><span className="gk-t"><Price value={x.price} /> {x.term}</span></div>
                <button type="button" aria-pressed={on} aria-label={`${x.name} در این مجموعه باشد`} onClick={() => setOut(on ? [...out, x.id] : out.filter((id) => id !== x.id))}><Icon id={on ? "check" : "plus"} /></button>
              </li>
            );
          })}
        </ul>
        <div className="gk-b">
          <div aria-live="polite">{chosen.length ? <><span>جمع {fa(chosen.length)} سرویس</span><Price value={total} /></> : <span>دست‌کم یک سرویس را انتخاب کنید.</span>}</div>
          <button type="button" className="btn" disabled={!chosen.length} onClick={add}>افزودن به سبد خرید</button>
        </div>
      </div>
    </section>
  );
}
