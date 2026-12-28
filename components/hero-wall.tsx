"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { HeroSlide } from "@/lib/hero";
import { pixelWall, type Wall } from "@/lib/pixel-wall";
import { productById } from "@/lib/catalog";
import { itemOf, track } from "@/lib/analytics";
import { money } from "@/lib/format";
import { Price } from "./ui";
import { Icon } from "./brand";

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

  const open = (i: number, k = 0) => { setMoved(true); setAt((i + count) % count); setN(k); };
  const next = () => (slide && n + 1 < slide.items.length ? setN(n + 1) : open(at + 1));
  const pick = (i: number, k = 0) => { setAuto(false); open(i, k); };

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, c = cv.current!;
    const w = wall.current = pixelWall(c, still, () => foot.current?.offsetHeight ?? 0);
    let width = 0, height = 0;
    // The text keeps clear of the strip at the bottom, whatever its height; the wall redraws when the hero changes size.
    const ro = new ResizeObserver(() => {
      // It can still fire once after the page has moved on, when the refs are gone.
      if (!box.current || !foot.current) return;
      box.current.style.setProperty("--hw-f", `${foot.current.offsetHeight}px`);
      if (c.clientWidth !== width || c.clientHeight !== height) { width = c.clientWidth; height = c.clientHeight; w.resize(); }
    });
    const io = new IntersectionObserver(([e]) => { w.run(e.isIntersecting); setRest(e.intersectionRatio < 0.4); }, { threshold: [0, 0.4] });
    ro.observe(c); ro.observe(foot.current!); io.observe(box.current!);
    setAuto(!still);
    return () => { ro.disconnect(); io.disconnect(); w.run(false); };
  }, []);
  useEffect(() => { wall.current?.show(item?.logo ?? null, "#0B0C0E"); }, [item?.logo]);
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
    <section className={`hw ${moved ? "hw-go" : ""}`} ref={box} aria-roledescription="اسلایدر" aria-label="دسته‌بندی‌ها و چند سرویس هر کدام"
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
              <h1>اشتراک‌های<br />پرمیوم</h1>
              <p className="hw-sl">بی‌دردسر، بی‌ابهام، به‌صرفه</p>
              <p>از ChatGPT تا اسپاتیفای، با تومان و بدون کارت ارزی</p>
              <Link className="btn" href="/services">انتخاب سرویس<Icon id="left" /></Link>
              <ul className="hw-ok">
                <li><Icon id="card" />کارت به کارت با هر بانکی</li>
                <li><Icon id="shield" />کار نکرد؟ پولتان برمی‌گردد</li>
                <li><Icon id="chat" />پشتیبانی فارسی تا ۱۲ شب</li>
              </ul>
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
