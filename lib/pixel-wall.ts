// A wall of square pixels on a canvas that draws a logo, redraws itself into the next one and parts under the pointer.
type Mask = { n: number; on: Float32Array };
type Layer = { g: number; cols: number; rows: number; now: Float32Array; goal: Float32Array; wait: Float32Array; from: number };

/** Wordmarks need smaller pixels to stay readable. */
const FINE = /\/(canva|zoom)\.svg$/;
const masks = new Map<string, Promise<Mask>>();

/** How much of each cell of an n×n grid the logo covers. White parts of a logo count as empty. */
function maskOf(src: string, n: number): Promise<Mask> {
  const key = `${src}|${n}`;
  if (!masks.has(key)) masks.set(key, fetch(src).then((r) => r.text()).then(async (svg) => {
    const img = new Image(), s = n * 4;
    img.src = `data:image/svg+xml,${encodeURIComponent(/^<svg[^>]*\swidth=/.test(svg) ? svg : svg.replace("<svg", `<svg width="${s}" height="${s}"`))}`; // Firefox needs a size to draw it
    await img.decode();
    const cv = document.createElement("canvas"), x = cv.getContext("2d", { willReadFrequently: true })!;
    cv.width = cv.height = s; x.drawImage(img, 0, 0, s, s);
    const d = x.getImageData(0, 0, s, s).data, on = new Float32Array(n * n);
    for (let i = 0; i < s * s; i++) if (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 720) on[Math.floor(i / s / 4) * n + Math.floor((i % s) / 4)] += d[i * 4 + 3] / 4080;
    return { n, on };
  }));
  return masks.get(key)!;
}

export type Wall = { show: (logo: string | null, color: string) => void; touch: (x: number, y: number) => void; resize: () => void; run: (on: boolean) => void };

/** `place` puts the logo somewhere else than the home hero does: its size and its distance from the left, in pixels. */
export function pixelWall(cv: HTMLCanvasElement, still: boolean, floor: () => number, place?: (w: number, h: number) => { size: number; left: number; cell: number }): Wall {
  const x = cv.getContext("2d")!;
  let W = 0, H = 0, raf = 0, last = 0, turn = 0, color = "#000", logo: string | null = null, layers: Layer[] = [], heat: { x: number; y: number; t: number }[] = [];
  const wide = () => W >= 768;

  const draw = (now: number) => {
    x.clearRect(0, 0, W, H); x.fillStyle = color;
    heat = heat.filter((h) => now - h.t < 700);
    const reach = wide() ? 90 : 52;
    layers = layers.filter((l, k) => {
      const { g, cols, rows } = l, t = now - l.from;
      let left = false;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const c = j * cols + i;
        if (still) l.now[c] = l.goal[c]; else if (t > l.wait[c]) l.now[c] += (l.goal[c] - l.now[c]) * 0.2;
        let v = l.now[c], push = 0;
        for (const h of heat) { const d = Math.hypot(i * g + g / 2 - h.x, j * g + g / 2 - h.y); if (d < reach) push = Math.max(push, (1 - d / reach) * (1 - (now - h.t) / 700)); }
        if (v > 0.05) { left = true; if (!still) v *= 0.91 + Math.sin(now * 0.0022 + i * 0.45 + j * 0.32) * 0.09; v *= 1 - push * 0.8; } else v = k === layers.length - 1 ? push * 0.7 : 0;
        if (v > 0.05) { const z = g * Math.min(1, v) * 0.95; x.fillRect(i * g + (g - z) / 2, j * g + (g - z) / 2, z, z); }
      }
      return k === layers.length - 1 || left; // an old layer goes once it has shrunk away
    });
  };
  const loop = (now: number) => { raf = requestAnimationFrame(loop); if (now - last < 24) return; last = now; draw(now); };

  const aim = async () => {
    const mine = ++turn, put = place?.(W, H), g = (put?.cell ?? (wide() ? 19 : 12)) / (logo && FINE.test(logo) ? 2 : 1), box = put ? put.size : wide() ? Math.min(H - floor() - 30, W * 0.42) : Math.min(238, W * 0.62), n = Math.max(8, Math.round(box / g));
    const mask = logo ? await maskOf(logo, n).catch(() => null) : null;
    if (mine !== turn) return;
    const cols = Math.ceil(W / g), rows = Math.ceil(H / g), top = layers.at(-1), same = top && top.g === g && top.cols === cols && top.rows === rows;
    const goal = new Float32Array(cols * rows), wait = new Float32Array(cols * rows), left = put ? Math.round(put.left / g) : wide() ? Math.round(W * 0.05 / g) : 0, up = Math.floor((H - floor() - (wide() ? 16 : 10)) / g) - n;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = i - left, b = j - up, c = j * cols + i, big = Math.max(3, Math.round(n / 4));
      if (mask) goal[c] = a >= 0 && b >= 0 && a < n && b < n ? mask.on[b * n + a] : 0;
      else if (!logo && b >= 0) { const p = Math.floor(a / big) + 8, q = Math.floor(b / big); goal[c] = (p + q) % 2 === 0 && a < n - (3 - Math.min(3, q)) * big * 0.75 ? 1 : 0; } // the scattered dots of the AccDrop letters
      wait[c] = Math.hypot(i * g - W * 0.15, j * g - H) * 0.75 + Math.random() * 160;
    }
    if (top && !same) top.goal = new Float32Array(top.goal.length);
    if (same) Object.assign(top, { goal, wait, from: performance.now() });
    else layers = [...layers.slice(-1), { g, cols, rows, goal, wait, now: new Float32Array(cols * rows), from: performance.now() }];
    if (still) { layers = layers.slice(-1); draw(0); }
  };

  return {
    show: (l, c) => { logo = l; color = c; void aim(); },
    touch: (a, b) => { if (!still) heat = [...heat.slice(-9), { x: a, y: b, t: performance.now() }]; },
    resize: () => { const r = Math.min(2, devicePixelRatio); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); layers = []; void aim(); },
    run: (on) => { cancelAnimationFrame(raf); if (on && !still) raf = requestAnimationFrame(loop); },
  };
}
