// The hand that draws the cat and everything it holds. It shakes, presses harder here and there, and lifts the pen where it feels like it.
// A few times a second it draws the same line again, a hair off, which is what makes the lines shiver.

export type Ctx = CanvasRenderingContext2D;
export type V = [number, number];

export const BLACK = '#0b0b0c';
export const CREAM = '#f4f3f1';

export const rad = (d: number) => (d * Math.PI) / 180;
export const lerp = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const spin = ([x, y]: V, [ox, oy]: V, d: number): V => {
  const a = rad(d);
  return [ox + (x - ox) * Math.cos(a) - (y - oy) * Math.sin(a), oy + (x - ox) * Math.sin(a) + (y - oy) * Math.cos(a)];
};
export const mean = (pts: V[]): V => [pts.reduce((s, v) => s + v[0], 0) / pts.length, pts.reduce((s, v) => s + v[1], 0) / pts.length];
/** These points, this much closer to `centre`. */
export const within = (pts: V[], centre: V, by: number): V[] => pts.map((v) => lerp(v, centre, Math.min(0.5, by / (Math.hypot(v[0] - centre[0], v[1] - centre[1]) || 1))));
export const ring = (x: number, y: number, rx: number, ry = rx, n = 12): V[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry]);

// The same shakiness every time, so that a line stays the same line from one frame to the next.
const ROUGH = Float32Array.from({ length: 4096 }, (_, i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
});
/** From -1 to 1, smoothly along `x`, and different for every `seed`. */
function rough(seed: number, x: number) {
  const i = Math.floor(x);
  const u = x - i;
  const k = u * u * (3 - 2 * u);
  const at = seed * 131 + i;
  return ROUGH[at & 4095] * (1 - k) + ROUGH[(at + 1) & 4095] * k;
}

export function trace(c: Ctx, pts: readonly V[]) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  c.closePath();
}

// The line being drawn, point by point. There's only ever one, so it always goes in the same place.
const PX = new Float32Array(2048);
const PY = new Float32Array(2048);
const EX = new Float32Array(2048);
const EY = new Float32Array(2048);
/** How far apart its points are. */
const STEP = 1.9;

/** Goes along these points, bending or straight from one to the next, and says how many points that took. */
function along(pts: readonly V[], curve: boolean, round: boolean): number {
  const n = pts.length;
  let m = 0;
  for (let i = 0; i < (round ? n : n - 1); i++) {
    const a = pts[round ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pts[i];
    const d = pts[(i + 1) % n];
    const e = pts[round ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const steps = Math.min(2040 - m, Math.max(2, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / STEP)));
    for (let j = 0; j < steps; j++) {
      const u = j / steps;
      if (curve) {
        const u2 = u * u;
        const u3 = u2 * u;
        PX[m] = 0.5 * (2 * b[0] + (d[0] - a[0]) * u + (2 * a[0] - 5 * b[0] + 4 * d[0] - e[0]) * u2 + (3 * b[0] - a[0] - 3 * d[0] + e[0]) * u3);
        PY[m++] = 0.5 * (2 * b[1] + (d[1] - a[1]) * u + (2 * a[1] - 5 * b[1] + 4 * d[1] - e[1]) * u2 + (3 * b[1] - a[1] - 3 * d[1] + e[1]) * u3);
      } else {
        PX[m] = b[0] + (d[0] - b[0]) * u;
        PY[m++] = b[1] + (d[1] - b[1]) * u;
      }
    }
  }
  if (!round) {
    PX[m] = pts[n - 1][0];
    PY[m++] = pts[n - 1][1];
  }
  return m;
}

export interface Line {
  w?: number;
  /** Where the pen was off the paper, from 0 (the start) to 1. */
  gaps?: [number, number][];
  curve?: boolean;
  shake?: number;
  /** How far past its start the line begins. */
  over?: number;
  colour?: string;
}

export class Pen {
  /** Every line shakes in its own way. Give a part its own number, and its lines stay themselves whatever else is drawn. */
  seed = 0;
  private readonly again: number;
  /** Lines that wait to be painted, all in one go: only until something else is, or it would end up under them. */
  private waiting: string | null = null;
  gathers = false;

  constructor(readonly c: Ctx, t: number, public colour: string, public w = 1.2) {
    this.again = Math.floor(t * 6) % 4;
  }

  /** Paints the lines so far. Before anything that isn't a line, and at the end. */
  done() {
    if (!this.waiting) return;
    this.c.fillStyle = this.waiting;
    this.waiting = null;
    this.c.fill();
  }

  private shaky(n: number, shake: number) {
    const s = ++this.seed * 7;
    const z = this.again;
    for (let i = 0; i < n; i++) {
      PX[i] += rough(s, i * 0.36) * shake + rough(s + z + 1, i * 0.6) * 0.2;
      PY[i] += rough(s + 5, i * 0.36) * shake + rough(s + z + 9, i * 0.6) * 0.2;
    }
  }

  line(pts: readonly V[], { w = this.w, gaps, curve = true, shake = 0.55, over = 0.4, colour = this.colour }: Line = {}) {
    if (pts.length < 2) return;
    const { c } = this;
    const n = along(pts, curve, false) - 1;
    this.shaky(n + 1, shake);
    const s = this.seed * 7 + 3;
    if (over) {
      const dx = PX[0] - PX[1];
      const dy = PY[0] - PY[1];
      const d = Math.hypot(dx, dy) || 1;
      PX[0] += (dx / d) * over;
      PY[0] += (dy / d) * over;
    }
    if (this.waiting !== colour) {
      this.done();
      this.waiting = colour;
      c.beginPath();
    }
    let from = 0;
    for (let g = 0; g <= (gaps?.length ?? 0); g++) {
      const gap = gaps?.[g];
      const a = from;
      const b = gap ? Math.floor(gap[0] * n) : n;
      if (gap) from = Math.ceil(gap[1] * n);
      if (b - a < 1) continue;
      // One side of the line, round its end, and back along the other.
      for (let i = a; i <= b; i++) {
        const u = i > a ? i - 1 : a;
        const v = i < b ? i + 1 : b;
        const dx = PX[v] - PX[u];
        const dy = PY[v] - PY[u];
        const h = ((w / 2) * (1 + rough(s, i * 0.15) * 0.2) * Math.min(1, 0.72 + Math.min(i - a, b - i) * 0.21)) / (Math.sqrt(dx * dx + dy * dy) || 1);
        const nx = -dy * h;
        const ny = dx * h;
        if (i === a) c.moveTo(PX[i] - ny * 0.8, PY[i] + nx * 0.8);
        c.lineTo(PX[i] + nx, PY[i] + ny);
        if (i === b) c.lineTo(PX[i] + ny * 0.8, PY[i] - nx * 0.8);
        EX[i] = PX[i] - nx;
        EY[i] = PY[i] - ny;
      }
      for (let i = b; i >= a; i--) c.lineTo(EX[i], EY[i]);
      c.closePath();
    }
    if (!this.gathers) this.done();
  }

  /** A short one, from `x, y`, this far. */
  tick(x: number, y: number, dx: number, dy: number, w = this.w * 0.8, colour = this.colour) {
    this.line([[x, y], [x + dx * 0.5 + dy * 0.08, y + dy * 0.5 - dx * 0.08], [x + dx, y + dy]], { w, shake: 0.15, over: 0, colour });
  }

  /** Fur: back and forth, `n` times on the way from `a` to `b`. */
  scribble(a: V, b: V, n: number, h: number, w = this.w * 0.8, colour = this.colour) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / d;
    const ny = -(b[0] - a[0]) / d;
    this.line(Array.from({ length: n * 2 + 1 }, (_, i): V => {
      const [x, y] = lerp(a, b, i / (n * 2));
      const k = i % 2 ? h : -h * 0.25;
      return [x + nx * k, y + ny * k];
    }), { curve: false, w, shake: 0.35, over: 0, colour });
  }

  /** Cut out of paper by the same hand, with black around it. */
  cut(pts: readonly V[], fill: string, { edge = 2.1, curve = false, shake = 0.35 }: { edge?: number; curve?: boolean; shake?: number } = {}) {
    const { c } = this;
    this.done();
    const n = along(pts, curve, true);
    this.shaky(n, shake);
    c.beginPath();
    for (let i = 0; i < n; i++) c.lineTo(PX[i], PY[i]);
    c.closePath();
    if (edge) {
      c.lineJoin = 'round';
      c.lineWidth = edge * 2;
      c.strokeStyle = BLACK;
      c.stroke();
    }
    c.fillStyle = fill;
    c.fill();
  }

  /** Exactly this. */
  shape(pts: readonly V[], fill: string) {
    this.done();
    trace(this.c, pts);
    this.c.fillStyle = fill;
    this.c.fill();
  }
  spot(x: number, y: number, rx: number, ry: number, fill: string) {
    const { c } = this;
    this.done();
    c.beginPath();
    c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, 7);
    c.fillStyle = fill;
    c.fill();
  }

  /** A string, a wire, a stick: with black around it. */
  wire(pts: readonly V[], w: number, colour: string, o: Line = {}) {
    const { seed } = this;
    this.line(pts, { ...o, w: w + 2.8, colour: BLACK, over: 0 });
    this.seed = seed;
    this.line(pts, { ...o, w, colour, over: 0 });
  }
}

export function star(c: Ctx, r: number, colour: string, t = 0) {
  const pts = Array.from({ length: 10 }, (_, i): V => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.44 : r;
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
  new Pen(c, t, colour).cut(pts, colour, { edge: 1.4, shake: 0.3 });
}
/** Two bumps that don't match. */
export function heart(c: Ctx, x: number, y: number, r: number, colour: string, edge = 0, t = 0) {
  const pts = ([[0, 1.05], [-0.75, 0.3], [-1.1, -0.35], [-0.72, -0.95], [-0.2, -0.8], [0.02, -0.34], [0.3, -0.9], [0.8, -0.86], [1.08, -0.3], [0.7, 0.36]] as V[]).map(([u, v]): V => [x + u * r, y + v * r]);
  new Pen(c, t, colour).cut(pts, colour, { edge, shake: r * 0.05 });
}
