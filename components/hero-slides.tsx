"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { productById, type Product } from "@/lib/catalog";
import { choicesOf, nameOf, useOf } from "@/lib/cards";
import { itemOf, track } from "@/lib/analytics";
import { money } from "@/lib/format";
import { Icon, Pixels, ProductMark } from "./brand";
import { Price } from "./ui";

const LOOK = ["dark", "white", "lime"];

/** The home hero: the shop's promise, then real products whose version or duration can be tried on the slide itself.
 *  Slides move by swipe, by the tabs below or by themselves; anything the visitor does with them stops the automatic move. */
export function HeroSlides({ ids }: { ids: string[] }) {
  const products = ids.map(productById).filter((p) => choicesOf(p).length > 0);
  const box = useRef<HTMLElement>(null), track_ = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  const [rest, setRest] = useState(false); // under the pointer or off screen: wait, don't stop
  const count = products.length + 1;

  // Off until the page is ready, and never on for visitors who asked for less motion.
  useEffect(() => { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(true); }, []);
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setRest(!e.isIntersecting), { threshold: 0.4 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  const go = useCallback((i: number) => {
    const el = track_.current;
    if (!el) return;
    el.scrollTo({ left: -i * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); // right to left
  }, []);
  const pick = (i: number) => { setAuto(false); go((i + count) % count); };
  const stop = () => setAuto(false);

  const names = ["اک‌دراپ", ...products.map((p) => nameOf(p).split(" ")[0])];
  return (
    <section className="hs" ref={box} aria-roledescription="اسلایدر" aria-label="معرفی اک‌دراپ و چند سرویس"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setRest(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setRest(false); }}>
      <div className="hs-t" ref={track_} onPointerDown={stop} onWheel={(e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }} onFocus={stop}
        onScroll={(e) => setAt(Math.min(count - 1, Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth)))}>
        <div className="hs-s hs-lime" role="group" aria-label={`اسلاید ${names[0]}`} inert={at !== 0}>
          <div className="wrap">
            <h1>اشتراک جهانی،<br />پرداخت ایرانی</h1>
            <p>خرید و تمدید سرویس‌های محبوب، با تومان</p>
            <Link className="btn btn-dark" href="/services">مشاهده سرویس‌ها</Link>
            <Pixels />
          </div>
        </div>
        {products.map((p, i) => <ProductSlide key={p.id} p={p} look={LOOK[i % LOOK.length]} active={at === i + 1} />)}
      </div>
      <div className="hs-c">
        <div className="wrap">
          <button type="button" className="hs-p" onClick={() => setAuto(!auto)} aria-label={auto ? "توقف حرکت خودکار اسلایدها" : "شروع حرکت خودکار اسلایدها"}>
            <span className={auto ? "ic-pause" : "ic-play"} aria-hidden="true" />
          </button>
          <div className="hs-n">
            {names.map((n, i) => (
              <button type="button" key={n} className={at === i ? "on" : ""} aria-current={at === i ? "true" : undefined} onClick={() => pick(i)}>
                <bdi>{n}</bdi>
                {at === i && auto && <i key={at} style={{ animationPlayState: rest ? "paused" : "running" }} onAnimationEnd={() => go((at + 1) % count)} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="hs-a">
            <button type="button" onClick={() => pick(at - 1)} aria-label="اسلاید قبلی"><Icon id="left" className="flip" /></button>
            <button type="button" onClick={() => pick(at + 1)} aria-label="اسلاید بعدی"><Icon id="left" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProductSlide({ p, look, active }: { p: Product; look: string; active: boolean }) {
  const choices = choicesOf(p).slice(0, 4);
  const [n, setN] = useState(() => choices.reduce((best, c, i) => (c.price < choices[best].price ? i : best), 0));
  const c = choices[n] ?? choices[0];
  const name = nameOf(p);
  const open = () => track("select_item", { item_list_name: "home_hero", items: [itemOf(c)] });
  return (
    <div className={`hs-s hs-${look} ${active ? "on" : ""}`} role="group" aria-label={`اسلاید ${name}`} inert={!active}>
      <div className="wrap">
        <h2 className={name.length > 14 ? "long" : ""}><bdi>{name}</bdi></h2>
        <p>{useOf(p)}</p>
        {choices.length > 1 && (
          <div className="hs-v" role="group" aria-label={`انتخاب ${name}`}>
            {choices.map((x, i) => <button type="button" key={`${x.id}|${x.plan}|${x.type}`} aria-pressed={i === n} onClick={() => { setN(i); track("select_plan", { currency: "IRT", value: x.price, items: [itemOf(x)] }); }}><bdi>{x.label}</bdi></button>)}
          </div>
        )}
        <div className="hs-b">
          <span className="hs-pr" aria-live="polite"><Price value={c.price} /></span>
          <Link className="btn" href={c.href} onClick={open} aria-label={`خرید ${name} ${choices.length > 1 ? c.label : ""}، ${money(c.price)} تومان`}>خرید</Link>
        </div>
        <ProductMark id={p.id} className="hs-m" />
      </div>
    </div>
  );
}
