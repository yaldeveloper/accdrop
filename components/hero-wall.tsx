"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { HeroSlide } from "@/lib/hero";
import type { Shelf } from "@/lib/shelves";
import { pixelWall, type Wall } from "@/lib/pixel-wall";
import { productById } from "@/lib/catalog";
import { itemOf, track } from "@/lib/analytics";
import { money } from "@/lib/format";
import { Price } from "./ui";

/** Ground, text and pixel colour of each slide. */
const LOOK: Partial<Record<Shelf | "home", [string, string, string]>> = {
  home: ["#B9F54A", "#0B0C0E", "#0B0C0E"], ai: ["#0B0C0E", "#FFFFFF", "#B9F54A"], design: ["#6D28D9", "#FFFFFF", "#FFFFFF"], music: ["#1ED760", "#0B0C0E", "#0B0C0E"],
  learn: ["#FFE14D", "#0B0C0E", "#0B0C0E"], soft: ["#FF7A45", "#0B0C0E", "#0B0C0E"], social: ["#39ADF0", "#0B0C0E", "#FFFFFF"],
};

/** «Spotify Premium یک ماهه» reads right to left although it starts with a Latin word. */
const dirOf = (name: string) => (/[\u0600-\u06FF]/.test(name) ? "rtl" : "ltr");

/** The home hero: a wall of pixels that builds the logos of each category's products, one after the other. The visitor can swipe,
 *  choose a category or a product, and touch the wall; choosing stops the automatic move. */
export function HeroWall({ slides }: { slides: HeroSlide[] }) {
  const box = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), foot = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null), wall = useRef<Wall | null>(null);
  const [at, setAt] = useState(0); // 0 is the shop's own slide
  const [n, setN] = useState(0);
  const [auto, setAuto] = useState(false);
  const [rest, setRest] = useState(false); // under the pointer or off screen: wait, don't stop
  const [moved, setMoved] = useState(false);
  const count = slides.length + 1, slide = at ? slides[at - 1] : null, item = slide?.items[Math.min(n, slide.items.length - 1)] ?? null;
  const [bg, ink, dots] = LOOK[slide?.key ?? "home"] ?? LOOK.home!;

  const open = (i: number, k = 0) => { setMoved(true); setAt((i + count) % count); setN(k); };
  const next = () => (slide && n + 1 < slide.items.length ? setN(n + 1) : open(at + 1));
  const pick = (i: number, k = 0) => { setAuto(false); open(i, k); };

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, c = cv.current!;
    const w = wall.current = pixelWall(c, still, () => foot.current?.offsetHeight ?? 0);
    let width = 0;
    const ro = new ResizeObserver(() => { if (c.clientWidth !== width) { width = c.clientWidth; w.resize(); } });
    const io = new IntersectionObserver(([e]) => { w.run(e.isIntersecting); setRest(e.intersectionRatio < 0.4); }, { threshold: [0, 0.4] });
    ro.observe(c); io.observe(box.current!);
    setAuto(!still);
    return () => { ro.disconnect(); io.disconnect(); w.run(false); };
  }, []);
  useEffect(() => { wall.current?.show(item?.logo ?? null, dots); }, [item?.logo, dots]);
  // The header takes the slide's colours, so the two read as one surface.
  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--hd-bg", bg); s.setProperty("--hd-ink", ink);
    return () => { s.removeProperty("--hd-bg"); s.removeProperty("--hd-ink"); };
  }, [bg, ink]);
  // Keep the open tab in view inside its own row, without moving the page.
  useEffect(() => {
    const row = tabs.current, on = row?.children[at] as HTMLElement | undefined;
    if (moved && row && on) row.scrollBy({ left: on.getBoundingClientRect().left + on.offsetWidth / 2 - row.getBoundingClientRect().left - row.clientWidth / 2, behavior: "smooth" });
  }, [at, moved]);

  const from = useRef<[number, number] | null>(null);
  const touch = (e: React.PointerEvent) => { const b = cv.current!.getBoundingClientRect(); wall.current?.touch(e.clientX - b.left, e.clientY - b.top); };
  const swipe = (e: React.PointerEvent) => {
    const [x, y] = from.current ?? [e.clientX, e.clientY];
    from.current = null;
    if (e.pointerType !== "mouse" && Math.abs(e.clientX - x) > 44 && Math.abs(e.clientX - x) > Math.abs(e.clientY - y) * 1.4) pick(at + (e.clientX > x ? 1 : -1)); // right to left
  };
  const run = { animationPlayState: rest ? "paused" : "running" } as CSSProperties;

  return (
    <section className={`hw ${moved ? "hw-go" : ""}`} ref={box} aria-roledescription="اسلایدر" aria-label="دسته‌بندی‌ها و چند سرویس هر کدام" style={{ "--b": bg, "--i": ink } as CSSProperties}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setRest(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setRest(false); }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setAuto(false); }}>
      <div className="hw-s" onPointerMove={touch} onPointerDown={(e) => { from.current = [e.clientX, e.clientY]; touch(e); }} onPointerUp={swipe} onPointerCancel={() => { from.current = null; }}>
        <canvas ref={cv} aria-hidden="true" />
        <div className="wrap hw-t" key={at}>
          {slide && item ? (
            <>
              <h2>{slide.title}</h2>
              <p>{item.use}</p>
              <Link className="btn" href={item.href} onClick={() => track("select_item", { item_list_name: "home_hero", items: [itemOf(item)] })}
                aria-label={`خرید ${item.name}، ${item.from ? "از " : ""}${money(item.price)} تومان`}><span>خرید <bdi dir={dirOf(item.name)}>{item.name}</bdi></span></Link>
            </>
          ) : (
            <>
              <h1>اشتراک جهانی،<br />پرداخت ایرانی</h1>
              <p>خرید و تمدید سرویس‌های محبوب، با تومان</p>
              <Link className="btn" href="/services">مشاهده سرویس‌ها</Link>
            </>
          )}
        </div>
      </div>
      <div className="hw-f" ref={foot}>
        <div className="hw-i" role="group" aria-label={slide ? `چند سرویس ${slide.title}` : "شروع از یک دسته"}>
          {slide ? slide.items.map((x, k) => (
            <button type="button" key={x.href} aria-pressed={x === item} onClick={() => pick(at, k)}>
              <b><bdi dir={dirOf(x.label)}>{x.label}</bdi></b><Price value={x.price} from={x.from} />
              {x === item && auto && <i style={run} onAnimationEnd={next} aria-hidden="true" />}
            </button>
          )) : slides.slice(0, 3).map((s, k) => <button type="button" key={s.key} onClick={() => pick(k + 1)}><b>{s.title}</b><span>{s.items.map((x) => productById(x.id).name.split(" ")[0]).filter((x, i, a) => a.indexOf(x) === i).join("، ")}</span></button>)}
        </div>
        <div className="hw-c">
          <button type="button" className="hw-p" onClick={() => setAuto(!auto)} aria-label={auto ? "توقف حرکت خودکار اسلایدها" : "شروع حرکت خودکار اسلایدها"}><span className={auto ? "ic-pause" : "ic-play"} aria-hidden="true" /></button>
          <div className="hw-n" ref={tabs}>
            {["اک‌دراپ", ...slides.map((s) => s.short)].map((t, i) => (
              <button type="button" key={t} className={at === i ? "on" : ""} aria-current={at === i ? "true" : undefined} onClick={() => pick(i)}>{t}
                {at === 0 && i === 0 && auto && <i style={run} onAnimationEnd={next} aria-hidden="true" />}</button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
