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

/** The home page's spotlight: one row of banners gliding past. Stops under the pointer or keyboard focus;
 *  with reduced motion it is a row you scroll by hand. */
export function SpotRail({ spots }: { spots: Spot[] }) {
  return (
    <section className="sec spr" aria-labelledby="spr-h">
      <div className="spr-h">
        <h2 id="spr-h">اشتراک‌های جهانی،<br /><em>با کارت بانکی خودتان</em></h2>
        <p>بدون کارت ارزی، با قیمت تومانی.</p>
      </div>
      <div className="spr-r" style={{ "--n": spots.length } as CSSProperties}>
        <div className="spr-t">
          {spots.map((s) => <Poster key={s.id} s={s} list="home_spotlight" />)}
          {spots.map((s) => <Poster key={`${s.id}-2`} s={s} list="home_spotlight" hidden />)}
        </div>
      </div>
    </section>
  );
}

