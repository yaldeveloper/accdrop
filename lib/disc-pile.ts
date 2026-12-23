// Discs that fall, roll and pile up on a shape. The shape is an image: its own outline is what the discs land on.
export type Disc = { x: number; y: number; px: number; py: number; r: number; turn: number; mark: number };
type Box = { x: number; y: number; w: number; h: number };

const CELL = 4, GAP = 2, ROUNDS = 6;
const between = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** A steady pseudo-random number between 0 and 1, so every visit piles up alike. */
const noise = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };

/** Distance in pixels from each cell to the edge of the shape, negative inside it. */
function distances(shape: CanvasImageSource, box: Box, cols: number, rows: number) {
  const cv = document.createElement("canvas");
  cv.width = cols; cv.height = rows;
  const x = cv.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(shape, box.x / CELL, box.y / CELL, box.w / CELL, box.h / CELL);
  const px = x.getImageData(0, 0, cols, rows).data;
  const to = (solid: boolean) => {
    const d = Float32Array.from({ length: cols * rows }, (_, i) => (px[i * 4 + 3] > 127 === solid ? 0 : 1e4));
    const near = (i: number, j: number, cost: number) => { if (d[j] + cost < d[i]) d[i] = d[j] + cost; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (i) near(k, k - 1, 1);
      if (j) { near(k, k - cols, 1); if (i) near(k, k - cols - 1, Math.SQRT2); if (i < cols - 1) near(k, k - cols + 1, Math.SQRT2); }
    }
    for (let j = rows - 1; j >= 0; j--) for (let i = cols - 1; i >= 0; i--) {
      const k = j * cols + i;
      if (i < cols - 1) near(k, k + 1, 1);
      if (j < rows - 1) { near(k, k + cols, 1); if (i < cols - 1) near(k, k + cols + 1, Math.SQRT2); if (i) near(k, k + cols - 1, Math.SQRT2); }
    }
    return d;
  };
  const out = to(true), inside = to(false);
  return out.map((v, i) => (v - inside[i]) * CELL);
}

export class DiscPile {
  discs: Disc[] = [];
  held: Disc | null = null;
  private made = 0;
  private cols: number;
  private rows: number;
  private field: Float32Array;

  constructor(private w: number, private h: number, private box: Box, shape: CanvasImageSource, private marks: number, readonly limit: number) {
    this.cols = Math.ceil(w / CELL); this.rows = Math.ceil(h / CELL);
    this.field = distances(shape, box, this.cols, this.rows);
  }

  get full() { return this.made >= this.limit; }

  /** Drops the next disc, above the letter unless told where. Past the limit the oldest one makes room. */
  drop(x = this.box.x + this.box.w * (0.36 + noise(this.made, 8) * 0.28), y?: number) {
    const n = this.made++, r = this.box.w * 0.083 * (0.86 + noise(n, 2) * 0.34);
    this.discs.push({ x, y: y ?? -r * 1.5, px: x + (noise(n, 4) - 0.5) * 1.5, py: y ?? -r * 1.5, r, turn: (noise(n, 5) - 0.5) * 0.8, mark: n % this.marks });
    if (this.discs.length > this.limit) this.discs.splice(this.discs.findIndex((d) => d !== this.held), 1);
  }

  find(x: number, y: number) { return this.discs.findLast((d) => Math.hypot(d.x - x, d.y - y) < d.r + 6) ?? null; }

  private at(x: number, y: number) {
    const a = between(x / CELL - 0.5, 0, this.cols - 1.01), b = between(y / CELL - 0.5, 0, this.rows - 1.01);
    const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * this.cols + i, f = this.field;
    return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + this.cols] * (1 - u) + f[k + this.cols + 1] * u) * v;
  }

  /** One sixtieth of a second. Returns how far the fastest disc moved, so the caller can stop when all is still. */
  step() {
    const { discs, held, w, h } = this, pull = w < 768 ? 0.34 : 0.42, was = discs.map((d) => [d.x, d.y]);
    for (const d of discs) {
      if (d === held) continue;
      const vx = between((d.x - d.px) * 0.995, -26, 26), vy = between((d.y - d.py) * 0.995, -26, 22);
      d.px = d.x; d.py = d.y; d.x += vx; d.y += vy + pull; d.turn += (vx / d.r) * 0.9;
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (let i = 0; i < discs.length; i++) for (let j = i + 1; j < discs.length; j++) this.part(discs[i], discs[j], !round);
      for (const d of discs) if (d !== held) this.land(d, !round, w, h);
    }
    return discs.reduce((m, d, i) => Math.max(m, Math.hypot(d.x - was[i][0], d.y - was[i][1])), 0);
  }

  /** Pushes two overlapping discs apart; a held disc does not give way. */
  private part(p: Disc, q: Disc, first: boolean) {
    const dx = q.x - p.x, dy = q.y - p.y, min = p.r + q.r + GAP, sq = dx * dx + dy * dy;
    if (sq >= min * min || !sq) return;
    const d = Math.sqrt(sq), push = ((min - d) / d) * 0.5, pHeld = p === this.held, qHeld = q === this.held;
    if (first && !pHeld && !qHeld) {
      const ax = (p.x - p.px - q.x + q.px) * 0.12, ay = (p.y - p.py - q.y + q.py) * 0.12;
      p.px += ax; p.py += ay; q.px -= ax; q.py -= ay;
    }
    if (!pHeld) { const k = qHeld ? 2 : 1; p.x -= dx * push * k; p.y -= dy * push * k; }
    if (!qHeld) { const k = pHeld ? 2 : 1; q.x += dx * push * k; q.y += dy * push * k; }
  }

  /** Keeps a disc outside the letter and inside the section, with a little friction. */
  private land(d: Disc, first: boolean, w: number, h: number) {
    const gap = this.at(d.x, d.y);
    if (gap < d.r) {
      let nx = this.at(d.x + CELL, d.y) - this.at(d.x - CELL, d.y), ny = this.at(d.x, d.y + CELL) - this.at(d.x, d.y - CELL);
      const l = Math.hypot(nx, ny) || 1, push = d.r - gap;
      nx /= l; ny /= l;
      d.x += nx * push; d.y += ny * push; d.px += nx * push * 0.72; d.py += ny * push * 0.72;
      if (first) { const slide = (d.y - d.py) * nx - (d.x - d.px) * ny; d.px -= ny * slide * 0.06; d.py += nx * slide * 0.06; }
    }
    d.x = between(d.x, d.r, w - d.r);
    if (d.y > h - d.r) { d.y = h - d.r; d.px += (d.x - d.px) * 0.05; }
  }
}
