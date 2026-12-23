"use client";

import { useEffect, useRef } from "react";

/** Runs `frame` about 30 times a second while the canvas is on screen; once, already settled, for visitors who asked for less motion. */
function usePixels(start: (cv: HTMLCanvasElement, still: boolean) => { size: () => void; frame: (now: number) => void; touch: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), begin = useRef(start);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, area = cv.closest("footer") ?? cv;
    const run = begin.current(cv, still);
    let raf = 0, last = 0, width = 0;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (now - last < 32) return; last = now; run.frame(now); };
    const ro = new ResizeObserver(() => { if (cv.clientWidth === width) return; width = cv.clientWidth; run.size(); run.frame(0); });
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting && !still) raf = requestAnimationFrame(loop); });
    const move = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); run.touch(e.clientX - b.left, e.clientY - b.top); };
    ro.observe(cv); io.observe(cv);
    if (!still) { area.addEventListener("pointermove", move as EventListener, { passive: true }); area.addEventListener("pointerdown", move as EventListener, { passive: true }); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); area.removeEventListener("pointermove", move as EventListener); area.removeEventListener("pointerdown", move as EventListener); };
  }, []);
  return ref;
}

/** Sizes the canvas for the screen's pixels and gives its grid of square cells. */
function grid(cv: HTMLCanvasElement, cell: number) {
  const r = Math.min(2, devicePixelRatio), w = cv.clientWidth, h = cv.clientHeight, x = cv.getContext("2d")!;
  cv.width = w * r; cv.height = h * r; x.setTransform(r, 0, 0, r, 0, 0);
  const cols = Math.max(1, Math.round(w / cell)), g = w / cols;
  return { x, w, h, g, cols, rows: Math.ceil(h / g) };
}
/** A cell on whole pixels, so neighbours meet without a hairline between them. */
const fill = (x: CanvasRenderingContext2D, a: number, b: number, g: number, end = b + g) => x.fillRect(Math.round(a), Math.round(b), Math.round(a + g) - Math.round(a), Math.round(end) - Math.round(b));
/** A steady pseudo-random number between 0 and 1 for a cell. */
const noise = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
const cellSize = () => (innerWidth < 768 ? 13 : 20);

/** The page breaking up into the footer's black: cells come and go, and follow the pointer. */
export function PixelEdge({ className }: { className: string }) {
  const ref = usePixels((cv) => {
    let a = grid(cv, cellSize()), color = "", px = -99, heat = 0;
    return {
      size: () => { a = grid(cv, cellSize()); color = getComputedStyle(cv).color; },
      touch: (x) => { px = x / a.g; heat = 1; },
      frame: (now) => {
        const { x, w, h, g, cols, rows } = a;
        x.clearRect(0, 0, w, h); x.fillStyle = color; heat *= 0.985;
        for (let i = 0; i < cols; i++) {
          const near = heat * Math.max(0, 1 - Math.abs(i - px) / 7);
          for (let j = 0; j < rows; j++) {
            const depth = (j + 1) / rows, wave = Math.sin(now * 0.0009 + noise(i, j) * 6.3 + i * 0.15) * 0.16;
            if (noise(i, j) < depth * depth * 1.15 + wave * (1 - depth) * depth * 3 + near * depth) fill(x, i * g, h - (rows - j) * g, g);
          }
        }
      },
    };
  });
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Pixels dropping from the wordmark and piling up on the floor under it. */
export function PixelDrop({ className }: { className: string }) {
  const ref = usePixels((cv, still) => {
    let a = grid(cv, cellSize()), color = "", heap: number[] = [], drops: { i: number; y: number; v: number }[] = [], next = 0;
    /** How high the pile may grow in a column: a skyline, never a wall over the letters. */
    const top = (i: number) => 1 + Math.floor(noise(i, 3) * 3 + noise(Math.floor(i / 4), 9) * 3);
    return {
      size: () => { a = grid(cv, cellSize()); color = getComputedStyle(cv).color; drops = []; heap = Array.from({ length: a.cols }, (_, i) => (still ? top(i) : Math.min(1, top(i)))); },
      touch: (x, y) => { if (drops.length < 90 && y > -a.h) drops.push({ i: Math.min(a.cols - 1, Math.max(0, Math.floor(x / a.g + (Math.random() - 0.5) * 4))), y: Math.max(-1, Math.floor(y / a.g)), v: 0.3 }); },
      frame: (now) => {
        const { x, w, h, g, cols, rows } = a;
        if (!still && now > next) { next = now + 70; if (drops.length < 60) drops.push({ i: Math.floor(Math.random() * cols), y: -1, v: 0.12 + Math.random() * 0.12 }); }
        x.clearRect(0, 0, w, h); x.fillStyle = color;
        drops = drops.filter((d) => {
          d.v = Math.min(0.9, d.v + 0.018); d.y += d.v;
          if (d.y < rows - heap[d.i] - 1) { if (d.y >= 0) fill(x, d.i * g, Math.floor(d.y) * g, g); return true; }
          // A full column sheds its pixels, so the skyline keeps changing.
          heap[d.i] = heap[d.i] >= top(d.i) + 1 ? Math.max(0, heap[d.i] - 3) : heap[d.i] + 1;
          return false;
        });
        for (let i = 0; i < cols; i++) fill(x, i * g, h - heap[i] * g, g, h);
      },
    };
  });
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
