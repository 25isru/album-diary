// How the cat looks: a drawing in amber pen, by a shaky hand that doesn't always finish its lines. It has no fill: under it is only black,
// roughly cut out, so that it can be seen on top of anything. One of its ears has been in a fight.
// The app's own cut, the one in the icon, only shows when something gets to it: startled, its face comes apart along it.
// Everything is drawn from the numbers in a Pose, in the cat's own space: it faces right, (0, 0) is where it stands, up is negative.
// Turning around happens in space, not by mirroring: `f` goes from 1 (right) through 0 (at you, or away from you) to -1 (left).

import { GARMENTS, worn, type Place } from './wear';
import { BLACK, CREAM, heart, lerp, mean, Pen, rad, ring, spin, trace, within, type Ctx, type V } from './pen';

export const AMBER = '#ffb52e';
export const RED = '#e8341c';
/** The ink she's drawn in on the day of an album like that. */
export const INKS: Record<string, string> = { brat: '#8ace00', gaze: '#ff4d9d' };

export interface Pose {
  /** Hips and shoulders: where, and how round. `arch` lifts the back between them. */
  hx: number; hy: number; hr: number; sx: number; sy: number; sr: number; arch: number;
  /** The head, from the shoulders: where, tilt (degrees), and which way the face looks (-1 to 1). */
  nx: number; ny: number; tilt: number; lookX: number; lookY: number;
  /** Paws: front near and far, back near and far. */
  ax: number; ay: number; bx: number; by: number; cx: number; cy: number; dx: number; dy: number;
  /** Tail: direction at its root (degrees, 180 is straight back, 270 up), bend per joint, how much and how fast it swings, how puffed. */
  tail: number; curl: number; wag: number; beat: number; puff: number;
  /** Eyes: open, how far the lid is down and its slant (sly is positive, sorry negative), smiling shut, wide with shock, and the pupils: slits (0) to round (1). */
  open: number; lid: number; slant: number; smile: number; shock: number; pupil: number;
  /** Ears, turned back. */
  earL: number; earR: number;
  /** Mouth open, tongue out, corners down. */
  mouth: number; blep: number; pout: number;
  /** The whole of it: turned (degrees), squashed (+) or stretched (-), and lowered. */
  turn: number; squash: number; sink: number;
  /** How far its halves have slid: up to 1 it's whole. */
  slip: number;
}

export const STAND: Pose = {
  hx: -12, hy: -18.5, hr: 9.8, sx: 9, sy: -19, sr: 9.2, arch: 0.5,
  nx: 8.5, ny: -13.5, tilt: 0, lookX: 0.35, lookY: 0,
  ax: 13, ay: 0, bx: 6.5, by: 0, cx: -10.5, cy: 0, dx: -17, dy: 0,
  tail: 222, curl: 13, wag: 6, beat: 2.2, puff: 0,
  open: 1, lid: 0, slant: 0, smile: 0, shock: 0, pupil: 0.5, earL: 0, earR: 0, mouth: 0, blep: 0, pout: 0, turn: 0, squash: 0, sink: 0, slip: 1
};

export type Stance = Partial<Pose>;
export const STANCES = {
  stand: {},
  sit: { hx: -6, hy: -11, hr: 11.4, sx: 3.5, sy: -21.5, sr: 9.2, arch: -1, nx: 3.5, ny: -14.5, ax: 9.5, bx: 4.5, cx: 0.5, dx: -7, tail: 176, curl: 16, wag: 10, beat: 1.6 },
  loaf: { hx: -9, hy: -10.6, hr: 11.2, sx: 6, sy: -10.8, sr: 10.6, arch: 2, nx: 6, ny: -11.5, ax: 14, bx: 9, cx: -6, dx: -11, tail: 205, curl: 24, wag: 5, beat: 1 },
  curl: { hx: -8, hy: -11.5, hr: 12, sx: 4, sy: -10.5, sr: 11, arch: 1.5, nx: 7.5, ny: -1.8, tilt: 7, ax: 15, ay: 0, bx: 10, by: 0, cx: 0, cy: 0, dx: -6, dy: -1, tail: 78, curl: -11, wag: 1, beat: 0.6, open: 0, lookY: 0.25, lookX: 0.3 },
  crouch: { hy: -13, sy: -11, hx: -13, sx: 9, arch: 1.5, nx: 11, ny: -7.5, ax: 17, bx: 11, cx: -9, dx: -15, tail: 200, curl: 11, wag: 14, beat: 5, open: 1.1, pupil: 1 },
  stretch: { hx: -13, hy: -21, sx: 11, sy: -9.5, sr: 8.6, arch: -5, nx: 7, ny: -8, ax: 31, bx: 26, cx: -12, dx: -17, tail: 262, curl: 9, wag: 3, smile: 1 },
  arch: { hx: -8, hy: -23, sx: 7, sy: -24, arch: 11, nx: 7, ny: -7, ax: 9, bx: 4, cx: -8, dx: -13, tail: 268, curl: 2, wag: 4, beat: 14, puff: 1, earL: 34, earR: 34, lid: 0.2, slant: 0.5, pupil: 0, mouth: 0.5 },
  /** By its front paws from the edge it's under: (0, 0) is the edge. */
  hang: { hx: -3, hy: 45, hr: 9.6, sx: 0, sy: 21, sr: 9, arch: 0, nx: 0, ny: -1, lookX: 0, ax: 14.5, ay: 1.5, bx: -14.5, by: 1.5, cx: 3, cy: 63, dx: -8, dy: 60, tail: 96, curl: -7, wag: 16, beat: 4 },
  /** By the scruff of its neck. */
  held: { hx: -2, hy: 37, hr: 9.6, sx: 0, sy: 14, sr: 9, arch: 0, nx: 2, ny: -9, ax: 9, ay: 33, bx: -5, by: 32, cx: 4, cy: 58, dx: -8, dy: 56, tail: 88, curl: 8, wag: 12, beat: 3, earL: 16, earR: 16 },
  flop: { hx: -14, hy: -9.4, hr: 10, sx: 6, sy: -9.4, sr: 9.6, arch: 1, nx: 12, ny: -5, tilt: 16, ax: 27, ay: -1, bx: 17, by: -24, cx: -16, cy: -24, dx: -26, dy: -12, tail: 176, curl: 9, wag: 14, beat: 2.4 },
  leap: { hx: -13, hy: -17, sx: 10, sy: -20, arch: 1, nx: 10, ny: -10, ax: 25, ay: -9, bx: 21, by: -14, cx: -24, cy: -7, dx: -28, dy: -10, tail: 196, curl: 8, wag: 3, beat: 6, open: 1.1, pupil: 0.9, earL: 14, earR: 14 },
  fall: { hx: -11, hy: -20, sx: 9, sy: -20, arch: 5, nx: 9, ny: -11, ax: 20, ay: -5, bx: 14, by: -2, cx: -16, cy: -2, dx: -23, dy: -6, tail: 262, curl: 4, wag: 10, beat: 9, shock: 1, earL: 10, earR: 10 },
  /** On its back legs, paws up in front of it. */
  beg: { hx: -5, hy: -12, hr: 11, sx: 1, sy: -28, sr: 9, arch: 0, nx: 3, ny: -14, ax: 14.5, ay: -12, bx: 11, by: -9, cx: 1, dx: -7, tail: 182, curl: 12, wag: 8, beat: 3 }
} satisfies Record<string, Stance>;
export type StanceName = keyof typeof STANCES;

export interface Extras {
  /** Seconds, for what moves by itself. */
  t: number;
  /** How far the tail is in its swing. It adds up over time, or a new beat would make it jump. */
  wave?: number;
  /** Which way the body and the head face: 1 right, 0 at you, -1 left. */
  f?: number;
  hf?: number;
  /** It goes round with its back to you. */
  away?: boolean;
  /** How big it's drawn: small, the pen is thicker. */
  size?: number;
  build?: Build;
  /** What it has on (see wear.ts), one thing in each place. */
  on?: readonly string[];
  /** Drawn in another colour than its own. */
  ink?: string;
  /** Won't come into focus. */
  blur?: boolean;
  /** Only its head. */
  mug?: boolean;
  /** Has a cable in its mouth: how much of it is left, from 1 to 0. */
  cable?: number;
  /** What's behind the edge it stands at isn't drawn. */
  behind?: boolean;
  /** That edge, from where it stands: from `l` to `r`, and `h` high. */
  edge?: { l: number; r: number; h: number };
  hearts?: boolean;
}

/** What she's made of, next to her grown self: she doesn't get bigger, she grows. */
export interface Build {
  size: number; head: number; ear: number; eye: number; len: number; leg: number; body: number; limb: number; foot: number;
  /** How long and how thick the tail is, and the fur on her cheeks and chest. */
  tail: number; bush: number; ruff: number;
  /** After dinner it's rounder. */
  belly: number;
  torn: boolean;
  /** Rings on her tail. */
  rings: number;
  /** How far her eyes can open: they're shut when she's just been born. */
  open: number;
}
export const GROWN: Build = { size: 1, head: 1, ear: 1, eye: 1, len: 1, leg: 1, body: 1, limb: 1, foot: 1, tail: 1, bush: 1, ruff: 0, belly: 1, torn: true, rings: 0, open: 1 };
/** The same pose, for that body. */
export function built(p: Pose, b: Build): Pose {
  if (b === GROWN) return p;
  // Up from the floor: how round she is, and what's left is her legs.
  const lift = (y: number, r: number) => {
    const clear = -y - r;
    return -(r * b.body) - (clear > 0 ? clear * b.leg : clear);
  };
  const n = b.head * 0.55 + b.body * 0.45;
  const down = p.hy > 0;
  const k = (b.len + b.leg) / 2;
  const hy = down ? p.hy * k : lift(p.hy, p.hr);
  const sy = down ? p.sy * k : lift(p.sy, p.sr);
  // A paw is as high as it is on the way to her shoulder, and above that as far as her arms go.
  const paw = (y: number, from: number, to: number) => {
    if (down || from > -4) return y * k;
    return y >= from ? y * (to / from) : to + (y - from) * Math.max(0.5, b.leg);
  };
  return {
    ...p, open: b.open < 1 ? Math.min(p.open, b.open) : p.open, hx: p.hx * b.len, sx: p.sx * b.len, hr: p.hr * b.body * b.belly, sr: p.sr * b.body, arch: p.arch * b.body, hy, sy,
    // A big head on a small body doesn't go through the floor.
    nx: p.nx * n, ny: down ? p.ny * n : Math.min(p.ny * n, 1 - (12.4 + Math.abs(Math.sin(rad(p.tilt))) * 9) * b.head - sy),
    ax: p.ax * b.len, bx: p.bx * b.len, cx: p.cx * b.len, dx: p.dx * b.len, ay: paw(p.ay, p.sy, sy), by: paw(p.by, p.sy, sy), cy: paw(p.cy, p.hy, hy), dy: paw(p.dy, p.hy, hy)
  };
}

type V3 = [number, number, number];
/** The cut: how it leans, how far its halves slide along it, and how wide it gets. */
const CUT = 24;
const SLIP = 5;
const GAP = 1.1;

/** The shape a string around these points would have. */
function hull(points: V[]): V[] {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q: V[]) => {
    const h: V[] = [];
    for (const v of q) {
      while (h.length > 1) {
        const [ox, oy] = h[h.length - 2];
        const [ax, ay] = h[h.length - 1];
        if ((ax - ox) * (v[1] - oy) - (ay - oy) * (v[0] - ox) > 0) break;
        h.pop();
      }
      h.push(v);
    }
    h.pop();
    return h;
  };
  return [...half(s), ...half(s.reverse())];
}

/** What's left of a shape on one side of a line through `o`. */
function cutOff(pts: V[], [ox, oy]: V, a: number, keep: number): V[] {
  const nx = Math.cos(a) * keep;
  const ny = Math.sin(a) * keep;
  const from = ([x, y]: V) => (x - ox) * nx + (y - oy) * ny;
  const out: V[] = [];
  pts.forEach((v, i) => {
    const w = pts[(i + 1) % pts.length];
    const p = from(v);
    const q = from(w);
    if (p >= 0) out.push(v);
    if (p * q < 0) out.push(lerp(v, w, p / (p - q)));
  });
  return out;
}

/** The tail, from its root to its tip. It has no joints: a wave runs down it, and only the end of it really swings. */
function tailOf(p: Pose, wave: number, B: Build): V[] {
  const pts: V[] = [[p.hx - p.hr * 0.7, p.hy + p.hr * 0.05]];
  let a = p.tail;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    a += (p.curl * (0.75 + 0.5 * u) + Math.sin(wave - u * 3.1) * p.wag * (0.1 + 1.25 * u * u)) * (9 / n);
    const [x, y] = pts[i];
    const step = (45 / n) * B.tail;
    // A tail lies on the floor rather than going through it.
    const ny = y + Math.sin(rad(a)) * step;
    pts.push([x + Math.cos(rad(a)) * step, p.cy < 0.5 && p.hy < 0 ? Math.min(-3.6 * B.bush, ny) : ny]);
  }
  return pts;
}

/** Both sides of something this wide along these points. Puffed up they're saws. */
function band(pts: V[], from: number, to: number, puff: number): [V[], V[]] {
  const n = pts.length - 1;
  const one: V[] = [];
  const two: V[] = [];
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const d = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const w = (from + ((to - from) * i) / n) / 2 + puff * (i % 2 ? 6 : 1.5);
    const e = i === n ? 2 : 0;
    const [x, y] = [q[0] + Math.cos(d) * e, q[1] + Math.sin(d) * e];
    one.push([x - Math.sin(d) * w, y + Math.cos(d) * w]);
    two.push([x + Math.sin(d) * w, y - Math.cos(d) * w]);
  });
  return [one, two];
}

/**
 * The paper a tail is cut out of: a few straight cuts on each side, and a slanted one past the tip. `one` and `two` are the
 * lines along both sides of it and `tip` where they meet; all of that is on it, with this much black around it.
 */
const CUTS = 3;
function snipped(pts: V[], one: V[], two: V[], tip: V, edge: number): V[] {
  const n = pts.length - 1;
  const step = n / CUTS;
  const cuts = Array.from({ length: CUTS }, (_, k) => {
    const [a, b] = [pts[k * step], pts[(k + 1) * step]];
    const d = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [u, v] = [-Math.sin(d), Math.cos(d)];
    const on = [...one.slice(k * step, (k + 1) * step + 1), ...two.slice(k * step, (k + 1) * step + 1), ...(k === CUTS - 1 ? [tip] : [])];
    // How far out it has to be on either side to have the whole bend on it.
    const out = [1, -1].map((s) => Math.max(...on.map(([x, y]) => s * ((x - a[0]) * u + (y - a[1]) * v))) + edge);
    return { u, v, out };
  });
  const { u, v } = cuts[CUTS - 1];
  const [x0, y0] = pts[n - step];
  const along = ([x, y]: V) => (x - x0) * v - (y - y0) * u;
  const past = Math.max(...[tip, one[n], two[n]].map(along)) + edge;
  const sides = [1, -1].map((s, j) => {
    const side = Array.from({ length: CUTS }, (_, k): V => {
      const [q, r] = [cuts[Math.max(0, k - 1)], cuts[k]];
      const half = Math.hypot(q.u + r.u, q.v + r.v) / 2 || 1;
      const w = Math.max(q.out[j], r.out[j]) / Math.max(0.7, half) / half;
      return [pts[k * step][0] + s * ((q.u + r.u) / 2) * w, pts[k * step][1] + s * ((q.v + r.v) / 2) * w];
    });
    // The last cut comes in as far as what's on it lets it.
    const [x1, y1] = side[CUTS - 1];
    const from = s * ((x1 - x0) * u + (y1 - y0) * v);
    const at = along([x1, y1]);
    const long = past + (s > 0 ? 0 : 2.4);
    const w = Math.max(...[...(s > 0 ? one : two).slice(n - step + 1), tip].map(([x, y]) => {
      const k = Math.max(0.3, (along([x, y]) - at) / (long - at));
      return from + (s * ((x - x0) * u + (y - y0) * v) + edge - from) / k;
    }));
    side.push([x0 + v * long + s * u * w, y0 - u * long + s * v * w]);
    return side;
  });
  return [...sides[0], ...sides[1].reverse()];
}

/** Where a knee is, from the hip to the heel, with bones this long. */
function knee([x0, y0]: V, [x1, y1]: V, one: number, two: number): V {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.max(0.1, Math.hypot(dx, dy));
  const far = Math.min(d, (one + two) * 0.999);
  const a = Math.max(-1, Math.min(1, (one * one + far * far - two * two) / (2 * one * far)));
  const h = Math.atan2(dy, dx) - Math.acos(a);
  return [x0 + Math.cos(h) * one, y0 + Math.sin(h) * one];
}

/** `s` is which one: -1 left, 1 right. `lead` is the one on the side it faces. */
function eye(pen: Pen, p: Pose, s: number, lead: boolean, look: number, up: number, x: Extras) {
  const { c, w: W } = pen;
  if (x.hearts && (x.build?.open ?? 1) > 0.5) {
    pen.done();
    heart(c, 0, 0.6, 4.9 * (1 + Math.sin(x.t * 9) * 0.1), RED, 1, x.t);
    return;
  }
  // Whatever goes on around an eye stays out of it.
  pen.spot(0, 0.6, 5, 5.6, BLACK);
  if (p.smile > 0.5) {
    const r = lead ? 4.4 : 4.9;
    c.rotate(rad(-s * 10));
    pen.line([[-r, 2], [-r * 0.45, -1.4], [r * 0.45, -1.4], [r, 2]], { w: W * 1.4, shake: 0.25 });
    pen.tick(s * r, 1.3, s * 1.7, -1.1);
    return;
  }
  if (p.open < 0.16) {
    const r = lead ? 4 : 4.5;
    c.rotate(rad(-s * 8));
    pen.line([[-r, 0], [-r * 0.4, 2.2], [r * 0.4, 2.2], [r, 0]], { w: W * 1.4, shake: 0.25 });
    for (const q of [-0.5, 0.15, 0.8]) pen.tick(q * r * s, 2.2 - Math.abs(q) * 0.8, s * 0.9, 1.8);
    return;
  }
  const slant = s * p.slant * 6 * Math.min(1, p.lid * 3);
  const wide = p.shock > 0.4;
  if (wide || p.pupil < 0.12) {
    // Two rings that don't match, around a dot or a slit.
    const r = wide ? (lead ? 4.7 : 6) : 4.9;
    const flat = p.lid > 0.1 && !wide ? 0.82 : 1;
    pen.line(Array.from({ length: 11 }, (_, i): V => [Math.cos(i * 0.67 - 1) * r, 0.4 + Math.sin(i * 0.67 - 1) * r * flat]), { shake: 0.35 });
    pen.spot(look * 1.8, 0.4 + up * 1.6, wide ? 1.8 : 1.15, wide ? 2.1 : r * 0.66, pen.colour);
    if (p.lid > 0.1 && !wide) pen.line([[-r - 1, -r * 0.66 + slant], [r + 1, -r * 0.66 - slant]], { w: W * 1.6 });
    return;
  }
  // Big, soft and wet: two spots of light in it, and bigger still when it wants something.
  const k = 1 + (p.pupil - 0.5) * 0.14;
  const rx = 3.6 * k;
  const ry = 4.5 * k;
  const cut = 1 - ry + p.lid * ry * 1.9;
  const lid = p.lid > 0.06;
  pen.done();
  c.save();
  if (lid) {
    trace(c, [[-9, cut + slant * 1.2], [9, cut - slant * 1.2], [9, 14], [-9, 14]]);
    c.clip();
  }
  const ex = look * 1.05;
  const ey = 1 + up * 0.9;
  const h = ry * Math.min(1.08, p.open);
  // Filled in by hand: solid, but no two of its sides are the same.
  pen.cut(ring(ex, ey, rx, h, 11), pen.colour, { edge: 0, curve: true, shake: 0.55 });
  pen.line([...ring(ex, ey, rx * 0.97, h * 0.97, 11), [ex + rx * 0.97, ey]], { w: W * 0.8, shake: 0.4 });
  if (p.open > 0.6) {
    // The light in it: paper that was left alone.
    const gx = ex - rx * 0.3 + look * 0.5;
    const gy = lid ? Math.max(ey - ry * 0.36, cut + 1.8) : ey - ry * 0.36;
    pen.cut([[gx - 1.4, gy + 0.3], [gx - 0.5, gy - 1.5], [gx + 1.1, gy - 1.2], [gx + 1.4, gy + 0.5], [gx + 0.1, gy + 1.5]], BLACK, { edge: 0, curve: true, shake: 0.3 });
    pen.cut([[ex + rx * 0.36 - 0.8, ey + ry * 0.42], [ex + rx * 0.36 + 0.1, ey + ry * 0.42 - 0.7], [ex + rx * 0.36 + 0.8, ey + ry * 0.42 + 0.1], [ex + rx * 0.36, ey + ry * 0.42 + 0.8]], BLACK, { edge: 0, curve: true, shake: 0.2 });
  }
  pen.done();
  c.restore();
  if (lid) pen.line([[-rx - 0.7, cut + slant * 0.6], [0, cut - 0.4], [rx + 0.7, cut - slant * 0.6]], { w: W * 1.05, shake: 0.15 });
  else {
    pen.tick(ex + s * rx * 0.82, ey - ry * 0.66, s * 1.7, -1.5);
    pen.tick(ex + s * rx * 0.5, ey - ry * 0.95, s * 0.8, -1.8);
  }
}

/** A nose, and under it the two little curves that make it a cat. `way` is the side it smiles on. */
function mouth(pen: Pen, p: Pose, x: number, y: number, way: number) {
  const { w: W } = pen;
  const at = (pts: V[]) => pts.map(([a, b]): V => [x + a, y + b]);
  const nose = () => pen.line([[x - 1.9, y - 0.9], [x + 1.7, y - 1.2], [x + 0.3, y + 1.1], [x - 1.8, y - 0.4]], { shake: 0.2, w: W * 0.95 });
  if (p.mouth > 0.08) {
    // Open: two curves under the nose that stay where they are, and a chin that goes down.
    const w = 2.1 + p.mouth * 1.5;
    const h = 1.2 + p.mouth * 4.4;
    const jaw = at([[-w, 2.5], [-w * 0.86, 2.6 + h * 0.62], [0, 2.7 + h], [w * 0.86, 2.6 + h * 0.62], [w, 2.5]]);
    pen.cut([...jaw, [x, y + 1.6]], BLACK, { edge: 2.4, curve: true, shake: 0.1 });
    if (p.mouth > 0.2) pen.cut(at([[-w * 0.6, 2.8 + h * 0.62], [0, 2.4 + h * 0.42], [w * 0.6, 2.8 + h * 0.62], [w * 0.4, 2.5 + h * 0.9], [-w * 0.4, 2.5 + h * 0.9]]), RED, { edge: 0, curve: true, shake: 0.1 });
    pen.line(jaw, { shake: 0.12, over: 0, w: W * 0.95 });
    if (p.mouth > 0.85 || (p.slant > 0.6 && p.lid > 0.12)) for (const s of [-1, 1]) pen.cut(at([[s * w * 0.62 - 0.85, 2.7], [s * w * 0.62 + 0.85, 2.7], [s * w * 0.62 + 0.1, 4.6]]), CREAM, { edge: 0, shake: 0.1 });
    nose();
    const up = p.smile > 0.5 ? 0.9 : 0;
    for (const s of [-1, 1]) pen.line(at([[0, 1.1], [s * 0.75, 2.75], [s * 2.3, 3.15], [s * (3.4 + up * 0.35), 2.4 - up * 0.3], [s * (3.9 + up * 0.55), 1.4 - up]]), { shake: 0.12, over: 0 });
    return;
  }
  nose();
  if (p.pout > 0.5 && p.smile < 0.5 && p.blep < 0.1) {
    // Not having it, or close to tears: the same line, the other way up.
    const cross = p.lid > 0.12 && p.slant > 0;
    pen.line(cross ? [[x - way * 3.2, y + 4.7], [x - way * 0.9, y + 3.1], [x + way * 2.2, y + 3], [x + way * 5.4, y + 5.3]] : [[x - way * 1.9, y + 4.5], [x - way * 0.2, y + 3], [x + way * 1.7, y + 3.2], [x + way * 3.2, y + 4.9]], { shake: 0.22 });
    return;
  }
  if (p.lid > 0.12 && p.slant > 0) {
    // Up to something: a grin on one side, with a tooth it can't quite hide.
    pen.line([[x - way * 1.6, y + 2.9], [x + way * 1.8, y + 3.7], [x + way * 6, y + 1.6]], { shake: 0.2 });
    pen.shape([[x + way * 2.4, y + 3.7], [x + way * 4.3, y + 2.9], [x + way * 3.8, y + 5.4]], CREAM);
    return;
  }
  if (p.blep > 0.1) {
    pen.shape([[x + way * 0.4, y + 3], [x + way * 3, y + 3.2], [x + way * 2.7, y + 3.6 + p.blep * 3.4], [x + way * 1.1, y + 3.6 + p.blep * 3.6]], RED);
  }
  pen.line([[x + 0.2, y + 1.2], [x - way * 0.2, y + 2.7], [x + way * 2, y + 3.4], [x + way * 4, y + 2.4]], { shake: 0.25 });
}

/** What hangs from its mouth, and the rest of it down to the floor. */
function cable(pen: Pen, left: number, floor: number, way: number, t: number) {
  const pts: V[] = [[-way * 1.8, 0.8], [-way * 3.2, 8], [way * 1.4, 15], [way * 8, 18.5], [way * 12, floor - 2.4], [way * 20, floor - 1.6], [way * 30, floor - 2]];
  // Slurped up from the other end.
  const n = left * (pts.length - 1);
  const shown = pts.filter((_, i) => i <= n);
  const next = Math.ceil(n);
  if (next > n && next < pts.length) shown.push(lerp(pts[next - 1], pts[next], n - next + 1));
  if (left > 0.04) pen.wire(shown, 1.6, CREAM, { shake: 0.4 });
  const { c } = pen;
  c.save();
  const out = Math.min(1, left * 6);
  c.rotate(rad(-way * (24 + Math.sin(t * 2) * 3)));
  c.scale(1, out);
  if (out > 0.1) {
    pen.cut([[-1.25, 7.6], [1.25, 7.6], [1.25, 13], [0, 15.4], [-1.25, 13]], CREAM, { edge: 1.5, shake: 0.15 });
    pen.cut([[-2.3, -0.6], [2.3, -0.6], [2.3, 7.6], [-2.3, 7.6]], CREAM, { edge: 1.5, shake: 0.15 });
    pen.tick(-2.2, 1.8, 4.4, -0.4, 1.1, BLACK);
    pen.tick(-1.2, 9.6, 2.4, 0, 0.9, BLACK);
    pen.tick(-1.2, 11.6, 2.4, 0, 0.9, BLACK);
  }
  c.restore();
}

export function drawCat(c: Ctx, raw: Pose, x: Extras) {
  const B = x.build ?? GROWN;
  const p = built(raw, B);
  const thick = Math.min(1.25, B.bush);
  const shag = Math.max(0, B.bush - 1.25);
  const f = x.f ?? 1;
  const hf = x.hf ?? f;
  // Small, a thin line gets lost.
  const pen = new Pen(c, x.t, x.ink ?? AMBER, Math.max(1.15, 1.5 - ((x.size ?? 1) - 1) * 0.6));
  pen.gathers = true;
  const wears = worn(x.on ?? []);
  const wearing = (...at: Place[]) => wears.filter((id) => at.includes(GARMENTS[id].at));
  c.save();
  c.lineCap = 'round';
  if (x.behind) {
    const { l, r, h } = x.edge ?? { l: -400, r: 400, h: 400 };
    c.beginPath();
    c.rect(-400, -400, 800, 800);
    c.rect(l, 0, r - l, h);
    c.clip('evenodd');
  }
  c.translate(0, p.sink);
  // Turning and squashing happen around the middle of the body, squashing towards the floor.
  if (p.squash) c.scale(1 + p.squash * 0.55, 1 - p.squash);
  if (p.turn) {
    // Hanging, it swings from where it's held.
    const my = p.hy > 0 ? 0 : (p.hy + p.sy) / 2;
    c.translate(0, my);
    c.rotate(rad(p.turn * f));
    c.translate(0, -my);
  }
  // From its own space to the screen's. Seen from in front, its left and right are next to each other.
  const front = Math.sqrt(Math.max(0, 1 - f * f));
  const aside = (f < 0 ? 1 : -1) * front * (x.away ? -1 : 1);
  const X = (v: number, z = 0) => v * f + aside * z;

  // ---- where everything is

  // Along the back, and up from it.
  const len = Math.hypot(p.sx - p.hx, p.sy - p.hy) || 1;
  const ux = (p.sx - p.hx) / len;
  const uy = (p.sy - p.hy) / len;
  const floor = p.hy > 0 ? 999 : -0.4;
  const spot = (cx: number, cy: number, r: number, along: number, up: number, z = 0): V3 => [cx + (ux * along + uy * up) * r, Math.min(floor, cy + (uy * along - ux * up) * r), z * r];
  const pair = ([a, b, z]: V3): V[] => [[X(a, z), b], [X(a, -z), b]];
  const flat = ([a, b]: V3): V => [X(a), b];
  const hip = (along: number, up: number, z = 0) => spot(p.hx, p.hy, p.hr, along, up, z);
  const chest = (along: number, up: number, z = 0) => spot(p.sx, p.sy, p.sr, along, up, z);
  const middle = (up: number, z = 0) => spot((p.hx + p.sx) / 2, (p.hy + p.sy) / 2, 1, 0, up * B.body, z * B.body);

  // The head, on the screen: it shows its front all the way round, and the face moves across it.
  const hx = X(p.sx) + p.nx * hf;
  const hy = p.sy + p.ny;
  const tilt = rad(p.tilt * hf);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const K = B.head;
  const H = ([a, b]: V): V => [hx + (a * ct - b * st) * K, hy + (a * st + b * ct) * K];
  const ew = 0.45 + 0.55 * B.ear;
  const eh = B.ear;
  const side = p.lookX * hf;
  const k = side * 3;
  const down = p.lookY * 3;
  const way = hf < 0 ? -1 : 1;
  const m = Math.max(-1, Math.min(1, hf * 1.5));
  const behind = x.away && Math.abs(hf) < 0.8;
  const cheeks: V[][] = B.ruff > 0.05 ? [-1, 1].map((s) => ([[s * 14, -3], [s * (17 + 5 * B.ruff), 5.4], [s * (14 + 2 * B.ruff), 7], [s * (12 + 5 * B.ruff), 12], [s * 6, 11]] as V[]).map(H)) : [];
  const face = ([[-15.6, -9.5], [15.6, -9.5], [19, 0.6], [10.5, 12.4], [-10.5, 12.4], [-19, 0.6]] as V[]).map(H);
  const back = (s: number) => s * (s * way < 0 ? p.earL : p.earR);
  const ear = (s: number): V[] => ([[s * (11 + 6 * ew), -7.6], spin([s * (11 + 7.4 * eh) + k * 0.5, -8 - 21 * eh], [s * 11, -8], back(s)), [s * (11 - 7.4 * ew) + k * 0.6, -8]] as V[]).map(H);

  // The body: two pieces that meet in the middle, and a neck.
  const waist = [...pair(middle(7 + p.arch * 1.5, 4)), ...pair(middle(-4.6 + p.arch * 0.9, 5))];
  const nape = pair(chest(-0.35, 1, 0.4));
  const breast = [...pair(chest(0.8, 0.1, 0.4)), ...pair(chest(0.74, -0.8, 0.5))];
  const trunk = [
    hull([...pair(hip(0, 0.92, 0.4)), ...pair(hip(-0.92, 0.42, 0.45)), ...pair(hip(-0.85, -0.55, 0.6)), ...pair(hip(0, -0.92, 0.6)), ...waist]),
    hull([...waist, ...nape, ...breast, ...pair(chest(0, -0.95, 0.6))]),
    hull([...nape, ...breast, H([-10, 6]), H([9, 6])])
  ];

  // Paws are flat on the floor, and up in the air they point where the leg goes. Seen from in front they're as wide on either side.
  const paw = (x0: number, y0: number, x1: number, y1: number, z: number, shape: V[]): V[] => {
    const up = Math.min(1, Math.max(0, -y1 / 7));
    const h = p.hy > 0 ? 0 : (Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2) * up;
    return shape.map((v) => {
      const [a, b] = spin(v, [0, -2.4], (h * 180) / Math.PI);
      return [X(x1 + a, z) + (f < 0 ? -1 : 1) * (1 - Math.abs(f)) * (a - 1.2) * 0.85, y1 + b];
    });
  };
  const FOOT: V[] = ([[2.3, -4.8], [5, -3.6], [5.4, 0], [-3, 0], [-2.6, -4.8]] as V[]).map(([a, b]): V => [a * B.foot, b * B.foot]);
  /** A leg is one piece: down its front, over the toes, and up its back. */
  const limb = (jx: number, jy: number, lx: number, ly: number, z: number): V[] => {
    const x0 = X(jx, z * 0.85);
    const h = Math.atan2(ly - 3 - jy, X(lx, z) - x0) + Math.PI / 2;
    const u = Math.cos(h) * 4.6 * B.limb;
    const v = Math.sin(h) * 4.6 * B.limb;
    return [[x0 + u, jy + v], [x0 - u, jy - v], ...paw(jx, jy, lx, ly, z, FOOT)];
  };
  const fore = (lx: number, ly: number, z: number) => limb(p.sx + 0.5, p.sy + 2, lx, ly, z);
  // It walks on its toes, the heel up behind, and sits on its whole foot.
  const up = p.hy > 0 ? 1 : Math.min(1, Math.max(0, (-12 - raw.hy) / 5));
  const hind = (lx: number, ly: number, z: number): V[] => {
    const from: V = [p.hx - 0.5, p.hy + 0.5];
    // Kicking at the air.
    if (p.hy < 0 && ly < p.hy) return limb(from[0], from[1], lx, ly, z);
    const q = p.hr * 0.68;
    const g = B.leg * 0.6 + B.body * 0.4;
    const heel: V = [lx - (6.6 - 1.2 * up) * g, ly - 1 - 6 * up * g];
    const kn = knee(from, heel, 9.6 * g, 9 * g);
    const low = p.hy < 0 ? Math.max(0, ly) - 2.4 : 999;
    const kx = Math.max(kn[0], from[0] + q * 0.5);
    const at = (a: number, b: number): V => [X(a, z), p.hy < 0 ? Math.min(Math.max(0, ly), b) : b];
    const foot = paw(heel[0] + 3, heel[1] - 3, lx, ly, z, ([[1.8, -4.4], [5, -3.6], [5.6, 0], [-3, 0]] as V[]).map(([a, b]): V => [a * B.foot, b * B.foot]));
    return [
      at(from[0] - q * 0.95, from[1] - q * 0.5), at(from[0] + q * 0.4, from[1] - q), at(kx + 2.4, Math.min(low - 2, kn[1] - 1.4)), at(kx + 1, Math.min(low, kn[1] + 2.6)),
      at(heel[0] + 4.6, heel[1] - 0.6 * up - 3 * (1 - up)), ...foot, at(heel[0] - 0.2, heel[1] + 1 - 0.6 * up), at(from[0] - q * 0.9, from[1] + q * 0.7)
    ];
  };
  const joints = tailOf(p, x.wave ?? x.t * p.beat * 2, B).map(([a, b], i): V => [X(a) + front * Math.sin(i * 0.5) * 3.4, b]);
  const shaggy = p.puff + shag * 0.5;
  // The pen's lines on it: down both sides, and round the tip.
  const [one, two] = band(joints, 8 * thick - 3.4, 7 * (thick + shag * 0.5) - 3.2, p.puff * 0.9 + shag * 0.5);
  const end = one.length - 1;
  const tip: V = [(two[end][0] + one[end][0]) / 2 + (two[end][0] - two[end - 1][0]) * 0.35, (two[end][1] + one[end][1]) / 2 + (two[end][1] - two[end - 1][1]) * 0.35];
  // Puffed up its sides are a saw, and the paper goes along with that.
  const saw = shaggy >= 0.3;
  const low = p.cy < 0.5 && p.hy < 0 ? 0.6 : 999;
  const tail = saw ? [...one, tip, ...[...two].reverse()] : snipped(joints, one, two, tip, 1.3).map(([a, b]): V => [a, Math.min(low, b)]);
  const around = saw ? 3.3 : 1.2;
  // Asleep, the tail lies around the front of it; from behind you see it in front too.
  const asleep = p.tail < 120 && p.hy < 0;
  const over = asleep || (x.away && front > 0.5);

  // ---- and how it's drawn: black first, then the pen, from the furthest to the nearest

  const paper = (parts: V[][], grow = 0) => {
    pen.done();
    c.lineJoin = 'miter';
    c.miterLimit = 2;
    c.fillStyle = c.strokeStyle = BLACK;
    c.lineWidth = grow * 2;
    for (const q of parts) {
      trace(c, q);
      if (grow) c.stroke();
      c.fill();
    }
  };
  const drawTail = () => {
    pen.seed = 10;
    const n = end;
    const curve = !saw;
    pen.line(one, { gaps: [[0, 0.1], [0.52, 0.57]], curve });
    pen.line([...two, tip, one[n]], { gaps: [[0, 0.15], [0.7, 0.73]], curve });
    // One for every season she's been through.
    for (let i = 0; i < B.rings; i++) {
      const u = n * (0.9 - i * 0.2);
      const [a, b] = [Math.floor(u), u % 1];
      const m1 = lerp(one[a], one[Math.min(n, a + 1)], b);
      const m2 = lerp(two[a], two[Math.min(n, a + 1)], b);
      pen.line([lerp(m1, m2, 0.02), lerp(m1, m2, 0.5), lerp(m1, m2, 0.98)], { w: pen.w * (2 + B.bush * 0.9), shake: 0.25, over: 0 });
    }
  };
  const toes = (toe: V, heel: V, top: V) => {
    const u: V = [(top[0] - heel[0]) / 4.8, (top[1] - heel[1]) / 4.8];
    for (const q of [0.36, 0.64]) {
      const [a, b] = lerp(toe, heel, q);
      pen.tick(a + u[0] * 0.8, b + u[1] * 0.8, u[0] * 1.7, u[1] * 1.7, pen.w * 0.75);
    }
  };
  // Sitting up, its chest runs on into its leg.
  const upright = p.hy < 0 ? Math.max(0, Math.min(1, -uy * 1.4)) : 0;
  const drawLeg = (q: V[], seed: number, near: boolean) => {
    paper([q]);
    pen.seed = seed;
    if (q.length < 9) {
      const inside = lerp(lerp(q[0], q[1], 0.5), lerp(q[2], q[6], 0.5), 0.6);
      const i = (a: V, b: V, u: number) => within([lerp(a, b, u)], inside, 1.5)[0];
      const foot = within(q.slice(2), mean(q.slice(2)), 1.3);
      const from = near ? 0.42 - upright * 0.24 : 0.42;
      pen.line([i(q[1], q[2], from), i(q[1], q[2], 0.75), foot[0], foot[1], foot[2], lerp(foot[2], foot[3], 0.5), foot[3], foot[4], i(q[0], q[6], 0.6), i(q[0], q[6], 0.3)], { gaps: [[0.7, 0.74]] });
      toes(foot[2], foot[3], foot[4]);
      return;
    }
    const inside = mean(q.slice(0, 4));
    const i = (v: V, by = 1.5) => within([v], inside, by)[0];
    const foot = within(q.slice(5, 9), mean(q.slice(5, 9)), 1.2);
    pen.line([i(q[2]), i(q[3]), lerp(q[4], q[9], 0.22), foot[0], foot[1], foot[2], lerp(foot[2], foot[3], 0.5), foot[3], lerp(q[9], q[4], 0.24), i(q[10], 1.8)], { gaps: [[0.62, 0.66]] });
    if (near && !level) {
      const thigh = i(q[1], 2.5);
      pen.line([lerp(thigh, i(q[2]), 0.12), lerp(thigh, i(q[2]), 0.6), i(q[2])], { gaps: [[0.45, 0.55]] });
    }
    toes(foot[2], foot[3], lerp(foot[0], foot[3], 0.3));
  };
  const drawBody = () => {
    paper(trunk);
    pen.seed = 30;
    const inside = flat(middle(1));
    const spine = within([flat(hip(-0.92, 0.42)), flat(hip(-0.3, 0.86)), flat(middle(7 + p.arch * 1.5)), flat(chest(-0.35, 1))], inside, 2);
    const sideways = Math.abs(f) > 0.5;
    if (p.puff > 0.3) for (let i = 0; i < 3; i++) pen.scribble(spine[i], spine[i + 1], 3, 4 * p.puff);
    else {
      pen.line(spine, { gaps: [[0.4, 0.5], [0.93, 1]] });
      if (sideways) {
        const [a, b] = lerp(spine[1], spine[2], 0.55);
        pen.tick(a, b - 0.6, 0.9 * f, 1.8);
        pen.tick(a + 1.7 * f, b - 0.8, 0.3 * f, 1.8);
      }
    }
    pen.seed = 40;
    const belly = within([flat(hip(0.35, -0.8)), flat(middle(-4.6 + p.arch * 0.9)), flat(chest(0, -0.9))], inside, 1.6);
    if (up > 0.5) {
      pen.line(belly);
      if (sideways) {
        pen.tick(belly[1][0] - 1.2, belly[1][1] - 0.3, -1.1, 1.6);
        pen.tick(belly[1][0] + 0.8, belly[1][1] - 0.3, -0.8, 1.8);
      }
    }
    if (front > 0.7 && p.hy < 0) {
      // Towards you or away from you there's no back or belly to see, but two sides.
      pen.seed = 60;
      for (const s of [-1, 1]) {
        const at = (cx: number, cy: number, z: number): V => [X(cx) + aside * s * z, Math.min(-3, cy)];
        pen.line([at(p.sx, p.sy - 3, p.sr * 0.52), at((p.sx + p.hx) / 2, (p.sy + p.hy) / 2 + 1, p.sr * 0.7), at(p.hx, p.hy + p.hr * 0.4, p.hr * 0.86)], { gaps: s < 0 ? [[0.5, 0.58]] : [[0.72, 0.8]] });
      }
    }
    // The fur on its chest, where the head isn't in front of it.
    pen.seed = 50;
    const [a, b] = within([flat(chest(0.82, 0)), flat(chest(0.74, -0.8))], flat(chest(0, 0)), 1.8);
    if (b[1] > hy + 15 * K && !x.away) pen.scribble(a, b, 3, 1.6 + B.ruff * 2);
    if (B.ruff > 0.3 && !x.away) {
      const [u, v] = flat(chest(0.45, -0.1));
      pen.line([[u - 4.4, v - 2], [u - 3, v + 3 * B.ruff], [u - 1, v + 0.6], [u + 0.6, v + 5 * B.ruff], [u + 2.6, v + 0.8], [u + 4.4, v + 3.4 * B.ruff]], { curve: false, shake: 0.3 });
    }
  };
  // Its eyes don't show through these.
  const hides = wears.some((id) => id === 'shades' || id === 'stars' || id === 'helmet');
  const garb = { t: x.t, f: hf, way, look: k * 1.1 };
  /** All of the head, in its own space, or what can be seen of it on one side. */
  const drawHead = (only = 0) => {
    c.save();
    c.translate(hx, hy);
    c.rotate(tilt);
    c.scale(K, K);
    const sides = only ? [only] : [-1, 1];
    for (const s of sides) {
      pen.seed = 70 + s * 5;
      const tip = spin([s * (11 + 5.6 * eh) + k * 0.5, -8 - 15.8 * eh - (eh < 0.8 ? 1.5 : 0)], [s * 11, -8], back(s));
      const base: V = [s * (11 + 3.6 * ew), -7.6];
      const inner: V = [s * (11 - 5.4 * ew) + k * 0.6, -8.2];
      if (s < 0 && B.torn) {
        // The one that has been in a fight.
        const a = lerp(base, tip, 0.62);
        pen.line([base, lerp(base, tip, 0.3), a, [a[0] - s * 2.7, a[1] + 0.4], lerp(base, tip, 0.76), tip], { curve: false });
      } else pen.line([base, lerp(base, tip, 0.5), tip], { gaps: [[0.55, 0.63]] });
      pen.line([tip, lerp(tip, inner, 0.5), inner], { over: 1.2 });
      if (behind) continue;
      const [a, b] = lerp(lerp(base, inner, 0.5), tip, 0.36);
      pen.tick(a - s * 1.4, b + 1.4, s * 0.5, -3);
      pen.tick(a + s * 0.3, b + 1.8, s * 0.6, -3.6);
    }
    pen.seed = 80;
    const u = k * 0.6;
    pen.line([[-5 + u, -8], [-1.6 + u, -8.7], [u, -11.4], [1.7 + u, -10.6], [1.1 + u, -8.6]], { shake: 0.25 });
    pen.tick(2.8 + u, -8.6, 2.2, 0.4);
    pen.line([[14.8, -7.4], [16.6, -1], [13.8, 4.6], [8.8, 9.6], [2, 10.2], [-3, 9.9]], { gaps: [[0.3, 0.36]] });
    pen.line([[-3.6, 10.1], [-9, 9.7], [-14, 4.4], [-16.6, -0.6], [-14.8, -7.4]], { gaps: [[0, 0.07], [0.6, 0.66]] });
    if (B.ruff > 0.05) for (const s of sides) {
      pen.seed = 85;
      const r = B.ruff;
      pen.line([[s * 15.6, 1], [s * (15.6 + 4.4 * r), 5], [s * (13.6 + 1.6 * r), 6], [s * (12 + 4 * r), 10.6], [s * 9.4, 9.4]], { curve: false, shake: 0.3 });
    }
    if (!behind) {
      pen.seed = 90;
      for (const [a, b, d] of [[-2.6, -6.4, 0.6], [0.4, -6.9, 0.1], [3.2, -6.5, -0.6]]) pen.tick(a + k * 0.9, b + down * 0.4, d, 2.3, pen.w * 0.75);
      for (const [a, b, dx, dy] of [[11.2, 4.2, 4, -0.8], [10.6, 6, 3.2, 0.7]]) for (const s of [-1, 1]) {
        if (s !== -only) pen.tick(s * a + k * 0.5, b + down * 0.5, s * dx, dy, pen.w * 0.7);
        else pen.seed++;
      }
      for (const id of wearing('under')) {
        pen.seed = 280;
        c.save();
        c.translate(0, 0.4 + down);
        GARMENTS[id].draw(pen, garb);
        pen.done();
        c.restore();
      }
      if (!hides) {
        for (const s of sides) {
          pen.seed = 110 + s * 6;
          c.save();
          c.translate(s * 7.4 + k * 0.8, 0.4 + s * m * 0.9 + down);
          c.scale(B.eye, B.eye);
          eye(pen, p, s, s * way > 0, lost ? 0 : side, lost ? (s * way > 0 ? -1 : 1) : p.lookY, x);
          c.restore();
        }
      }
      pen.seed = 130;
      // Open it's wider, and would run into the eye that's turned away.
      const wide = Math.min(1, p.mouth / 0.3);
      mouth(pen, p, k * (1.5 - wide * 0.9) + m * (0.6 - wide * 0.3), 5.2 - wide * 0.2 + down * 0.8, way);
    }
    c.restore();
  };

  // Its face is whole until something gets to it.
  const slip = Math.max(0, p.slip * (wearing('head', 'face', 'under').length ? 0.3 : 1) - 1) * 1.25;
  // So far down that they look for each other.
  const lost = slip > 2.6;
  const lean = rad(CUT * m) + tilt;
  const gap = Math.min(GAP, slip * 2);
  /** They slide as far either way, but past a point it's its cheek that comes down. */
  const half = (s: number): V => {
    const slid = SLIP * m * (Math.min(slip, 1.7) * 0.5 + (s * way > 0 ? Math.max(0, slip - 1.7) : 0));
    return [s * (Math.cos(lean) * gap - Math.sin(lean) * slid), s * (Math.sin(lean) * gap + Math.cos(lean) * slid)];
  };

  const raised = raw.ay < -7 || (p.sy > 0 && p.ay < p.sy - 12);
  const arms = asleep ? [] : [fore(p.bx, p.by, -4.4), fore(p.ax, p.ay, 4.4)];
  const legs = asleep ? [] : [hind(p.dx, p.dy, -6.2), hind(p.cx, p.cy, 6.2)];
  // From the side one of each pair is on the far side. From in front or behind they're next to each other.
  const level = front > 0.75;
  const near = (q: V[]) => q === arms[1] || q === legs[1];
  const seed = (q: V[]) => 150 + 15 * [...arms, ...legs].indexOf(q);
  const [first, last] = level ? (x.away ? [arms, legs] : [legs, arms]) : [[arms[0], legs[0]], [arms[1], legs[1]]];
  const far = first.filter(Boolean);
  const close = last.filter((q) => q && !(raised && p.sy < 0 && q === arms[1]));
  if (!x.mug) {
    if (!over) paper([tail], around);
    paper([...far, ...trunk, ...close], 1.2);
    if (!over) drawTail();
    for (const q of far) drawLeg(q, seed(q), near(q));
    drawBody();
    for (const q of close) drawLeg(q, seed(q), near(q));
  }
  if (!x.away) for (const id of wearing('neck')) {
    pen.done();
    pen.seed = 260;
    c.save();
    // Lying down there's floor under her chin, and it doesn't hang through that.
    if (p.hy < 0) {
      c.beginPath();
      c.rect(-90, -120, 180, 120.6);
      c.clip();
    }
    c.translate((X(p.sx) + hx) / 2 - p.nx * hf * 0.12, hy + 11.4 * K);
    c.scale(K * 0.9, K * 0.9);
    GARMENTS[id].draw(pen, garb);
    pen.done();
    c.restore();
  }

  if (slip > 0.1) {
    const mid = H([k * 0.8 - m * 0.4, 0]);
    const halves = [-1, 1].map((s) => ({ s, at: half(s), parts: [cutOff(face, mid, lean, s), ear(s)] }));
    for (const { at, parts } of halves) {
      c.save();
      c.translate(at[0], at[1]);
      paper(parts, 1.2);
      c.restore();
    }
    for (const { s, at, parts } of halves) {
      c.save();
      c.translate(at[0], at[1]);
      const all = new Path2D();
      for (const q of parts) {
        // Both the same way round, or where they overlap would be a hole.
        const round = q.reduce((sum, [a, b], i) => sum + a * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * b, 0) < 0 ? [...q].reverse() : q;
        round.forEach(([a, b], i) => (i ? all.lineTo(a, b) : all.moveTo(a, b)));
        all.closePath();
      }
      c.fillStyle = BLACK;
      c.fill(all);
      c.clip(all);
      drawHead(s);
      pen.done();
      c.restore();
    }
  } else {
    paper([...cheeks, face, ear(-1), ear(1)], 1.2);
    drawHead();
  }
  if (over) {
    paper([tail], around);
    drawTail();
  }

  pen.seed = 300;
  c.save();
  c.translate(hx, hy);
  c.rotate(tilt);
  c.scale(K, K);
  const put = (id: string, u: number, v: number, z = 1, turn = 0) => {
    pen.done();
    c.save();
    c.translate(u, v);
    if (turn) c.rotate(turn);
    if (z !== 1) c.scale(z, z);
    GARMENTS[id].draw(pen, garb);
    pen.done();
    c.restore();
  };
  if (!behind) for (const id of wearing('face')) put(id, 0, 0.4 + down);
  if (!behind && p.mouth < 0.3 && x.cable === undefined) for (const id of wearing('mouth')) put(id, k * 1.5 + way * 2.6, 8.6 + down * 0.8);
  // Through the one that's whole.
  for (const id of wearing('ear')) put(id, 11 + k * 0.4, -9 - 7.4 * eh, 0.5 + 0.5 * eh);
  for (const id of wearing('head')) put(id, 0, 0);
  // Between its ears, on the half that stays put.
  for (const id of wearing('hat')) put(id, half(-way)[0] - m * 0.6, half(-way)[1] * 0.8 - 10.4, 0.76, -0.07 * m);
  if (x.cable !== undefined && !behind) {
    const [a, b] = half(way);
    c.translate(a + k * 1.5 + way * 3.6, b + 8.4 + down * 0.8);
    cable(pen, x.cable, -hy / K - b - 8.4 - down * 0.8, way, x.t);
  }
  c.restore();

  // Paws that are up in front of it.
  if (raised && !x.mug) {
    if (p.sy > 0) {
      // Holding on to the edge above.
      [[p.ax, p.ay], [p.bx, p.by]].forEach(([px, py], i) => {
        pen.seed = 330 + i * 10;
        const u = X(px);
        paper([[[u - 5, py - 5], [u + 5, py - 5], [u + 4.4, py + 3.4], [u - 4.4, py + 3.4]]], 1);
        pen.line([[u - 3.4, py + 2.4], [u - 3.8, py - 2.6], [u - 1, py - 4], [u + 3, py - 3.6], [u + 3.6, py + 0.4], [u + 2.8, py + 2.6]], { gaps: [[0.84, 0.9]] });
        for (const q of [-1.1, 1.2]) pen.tick(u + q, py - 3.4, 0.2, 2, pen.w * 0.75);
      });
    } else if (arms[1]) {
      paper([arms[1]], 1.2);
      drawLeg(arms[1], seed(arms[1]), true);
    }
  }
  pen.done();
  c.restore();
}
