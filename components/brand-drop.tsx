"use client";

import { useEffect, useRef } from "react";
import { DiscPile, type Disc } from "@/lib/disc-pile";
import { Glyph } from "./brand";

const STEP = 1000 / 60, EVERY = 170;
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** The page's own logo symbol as an image, so the discs land on exactly the letter that is shown. */
const letter = () => {
  const s = document.getElementById("ig")!, [, , w, h] = s.getAttribute("viewBox")!.split(" ").map(Number);
  return load(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="${s.getAttribute("viewBox")}">${s.innerHTML}</svg>`)}`);
};

/** The logos of the services in stock drop into the «پ» of the logo and pile up. They can be pushed, dragged and thrown. */
export function BrandDrop({ logos }: { logos: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null), list = logos.join();
  useEffect(() => {
    const cv = ref.current!, mark = cv.parentElement!.querySelector("svg")!, x = cv.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), on = { signal: stop.signal };
    let pile: DiscPile | null = null, images: HTMLImageElement[] = [], shape: HTMLImageElement | null = null, ink = "", paper = "";
    let raf = 0, last = 0, owed = 0, next = 0, quiet = 0, seen = false, width = 0, moved = false;

    const draw = () => {
      x.clearRect(0, 0, cv.clientWidth, cv.clientHeight);
      for (const d of pile!.discs) {
        const s = d.r * 1.12;
        x.save(); x.translate(d.x, d.y);
        x.beginPath(); x.arc(0, 0, d.r - 1, 0, Math.PI * 2); x.fillStyle = paper; x.fill(); x.lineWidth = 2; x.strokeStyle = ink; x.stroke();
        x.rotate(d.turn); x.drawImage(images[d.mark], -s / 2, -s / 2, s, s); x.restore();
      }
    };
    const frame = (now: number) => {
      const gone = Math.min(50, now - last);
      last = now; owed += gone; next -= gone;
      if (next < 0 && !pile!.full) { next = EVERY; pile!.drop(); }
      for (; owed >= STEP; owed -= STEP) quiet = pile!.step() < 0.12 && pile!.full && !pile!.held ? quiet + 1 : 0;
      draw();
      // Nothing has moved for half a second: rest until the next touch.
      raf = quiet > 30 ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => { quiet = 0; if (!raf && seen && pile && !calm) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const rest = () => { cancelAnimationFrame(raf); raf = 0; };
    const size = () => {
      if (!shape || !images.length || !cv.clientWidth) return;
      rest(); width = cv.clientWidth;
      const h = cv.clientHeight, k = Math.min(2, devicePixelRatio), a = cv.getBoundingClientRect(), b = mark.getBoundingClientRect(), css = getComputedStyle(cv);
      cv.width = width * k; cv.height = h * k; x.setTransform(k, 0, 0, k, 0, 0); ink = css.color; paper = css.getPropertyValue("--card") || "#fff";
      pile = new DiscPile(width, h, { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }, shape, images.length, width < 768 ? 18 : 32);
      if (calm) { for (let i = 0; i < 900; i++) { if (i % 12 === 0 && !pile.full) pile.drop(); pile.step(); } draw(); }
      wake();
    };

    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      const all = await Promise.allSettled([letter(), ...list.split(",").map(load)]);
      if (stop.signal.aborted || all[0].status !== "fulfilled") return;
      shape = all[0].value;
      images = all.slice(1).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      size();
    }, { rootMargin: "600px" });
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else rest(); }, { threshold: 0.2 });
    const ro = new ResizeObserver(() => { if (cv.clientWidth !== width) size(); });
    near.observe(cv); view.observe(cv); ro.observe(cv);

    if (!calm) {
      const spot = (e: MouseEvent): [number, number] => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      const free = (d: Disc | null) => { if (pile && d && pile.held === d) pile.held = null; cv.classList.remove("on"); };
      cv.addEventListener("pointerdown", (e) => {
        moved = false;
        if (!pile) return;
        pile.held = pile.find(...spot(e));
        if (pile.held) { moved = true; cv.setPointerCapture(e.pointerId); cv.classList.add("on"); wake(); }
      }, on);
      cv.addEventListener("pointermove", (e) => {
        const d = pile?.held;
        if (!d) return;
        // Its last place stays behind it, so letting go throws it.
        d.px = d.x; d.py = d.y; [d.x, d.y] = spot(e); wake();
      }, on);
      cv.addEventListener("pointerup", () => free(pile?.held ?? null), on);
      // A vertical swipe scrolls the page; the disc under the finger hops instead of trapping the scroll.
      cv.addEventListener("pointercancel", () => { const d = pile?.held; if (d) { d.px = d.x; d.py = d.y + 9; } free(d ?? null); wake(); }, on);
      cv.addEventListener("click", (e) => { if (moved || !pile) return; const [a, b] = spot(e); pile.drop(a, b); wake(); }, on);
    }
    return () => { stop.abort(); rest(); near.disconnect(); view.disconnect(); ro.disconnect(); };
  }, [list]);
  return (
    <section className="bd" aria-labelledby="bd-h">
      <h2 id="bd-h">اشتراک‌ها اینجا فرود می‌آیند</h2>
      <Glyph className="bd-p" />
      <canvas ref={ref} aria-hidden="true" />
    </section>
  );
}
