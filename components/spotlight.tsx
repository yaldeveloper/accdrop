"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import type { Spot } from "@/lib/spotlight";
import { itemOf, track } from "@/lib/analytics";
import { money } from "@/lib/format";
import { BrandLogo, Icon } from "./brand";

const look = (s: Spot) => ({ "--bg": s.bg, "--ink": s.ink } as CSSProperties);
const buy = (s: Spot, list: string) => track("select_item", { item_list_name: list, items: [itemOf(s)] });

/** One banner: the service's colours, its name in big type, its logo on a tilted tile, today's price. */
function Poster({ s, list, hidden }: { s: Spot; list: string; hidden?: boolean }) {
  return (
    <Link className="sp" href={s.href} style={look(s)} onClick={() => buy(s, list)} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined}
      aria-label={hidden ? undefined : `${s.name}، ${s.from ? "از " : ""}${money(s.price)} تومان`}>
      <span className="sp-k">{s.kind}</span>
      <b className="sp-n en">{s.name}</b>
      <span className="sp-l">{s.line}</span>
      <span className="sp-p">{s.from && <small>از</small>}<b>{money(s.price)}</b><small>تومان</small></span>
      <span className="sp-go" aria-hidden="true">خرید<Icon id="left" /></span>
      <span className="sp-t" aria-hidden="true"><BrandLogo id={s.id} size={120} /></span>
    </Link>
  );
}

/** The home page's spotlight: two rows of banners gliding past in opposite directions. Stops under the pointer or keyboard focus;
 *  with reduced motion it is a row you scroll by hand. */
export function SpotRail({ spots }: { spots: Spot[] }) {
  const half = Math.ceil(spots.length / 2), rows = [spots.slice(0, half), spots.slice(half)].filter((r) => r.length);
  return (
    <section className="sec spr" aria-labelledby="spr-h">
      <div className="spr-h">
        <h2 id="spr-h">اشتراک‌های جهانی،<br /><em>با کارت بانکی خودتان</em></h2>
        <p>بدون کارت ارزی و دردسر. قیمت‌ها به تومان است و هر روز با نرخ دلار به‌روز می‌شود.</p>
      </div>
      {rows.map((r, i) => (
        <div className={`spr-r ${i ? "spr-rev" : ""}`} key={i} style={{ "--n": r.length } as CSSProperties}>
          <div className="spr-t">
            {r.map((s) => <Poster key={s.id} s={s} list="home_spotlight" />)}
            {r.map((s) => <Poster key={`${s.id}-2`} s={s} list="home_spotlight" hidden />)}
          </div>
        </div>
      ))}
    </section>
  );
}

