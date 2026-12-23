"use client";

import { useEffect, useRef } from "react";
import { pixelWall } from "@/lib/pixel-wall";

/** The product's logo built from the home hero's pixels, in the bottom corner of its page's header; it parts under the pointer. */
export function ProductWall({ logo, color }: { logo: string; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, area = c.parentElement!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The logo takes the room left under the text, so a long name or description never runs over it.
    const wall = pixelWall(c, still, () => 8, (w, h) => {
      const text = area.querySelector("p")!, room = h - text.offsetTop - text.offsetHeight - 36, big = innerWidth >= 1024;
      const size = Math.min(big ? 330 : 172, w * 0.42, room);
      return { size, left: big ? 8 : 14, cell: big ? Math.max(8, size / 25) : 7.5 };
    });
    let width = 0, height = 0;
    const ro = new ResizeObserver(() => { if (c.clientWidth && (c.clientWidth !== width || c.clientHeight !== height)) { width = c.clientWidth; height = c.clientHeight; wall.resize(); } });
    const io = new IntersectionObserver(([e]) => wall.run(e.isIntersecting));
    const touch = (e: PointerEvent) => { const b = c.getBoundingClientRect(); wall.touch(e.clientX - b.left, e.clientY - b.top); };
    wall.show(logo, color);
    ro.observe(c); io.observe(c);
    area.addEventListener("pointermove", touch, { passive: true }); area.addEventListener("pointerdown", touch, { passive: true });
    return () => { ro.disconnect(); io.disconnect(); wall.run(false); area.removeEventListener("pointermove", touch); area.removeEventListener("pointerdown", touch); };
  }, [logo, color]);
  return <canvas ref={ref} aria-hidden="true" />;
}
