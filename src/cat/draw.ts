// How the cat looks: cut out of amber paper with straight cuts, and the app's own cut through its face: like in the icon, its halves have slipped.
// Nothing about it is round but its eyes: two records, with a slit or a round hole.
// The cut is also how it feels: content, its halves close up; startled, they slide apart.
// Everything is drawn from the numbers in a Pose, in the cat's own space: it faces right, (0, 0) is where it stands, up is negative.
// Turning around happens in space, not by mirroring: `f` goes from 1 (right) through 0 (at you, or away from you) to -1 (left).

export const AMBER = '#ffb52e';
const SHADE = '#dc8d14';
const BLACK = '#0b0b0c';
const CREAM = '#f4f3f1';
export const RED = '#e8341c';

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
  /** Mouth open, tongue out. */
  mouth: number; blep: number;
  /** The whole of it: turned (degrees), squashed (+) or stretched (-), and lowered. */
  turn: number; squash: number; sink: number;
  /** How far its halves have slid: 0 is whole, 1 how it usually is. */
  slip: number;
}

export const STAND: Pose = {
  hx: -12, hy: -18.5, hr: 9.8, sx: 9, sy: -19, sr: 9.2, arch: 0.5,
  nx: 8.5, ny: -13.5, tilt: 0, lookX: 0.35, lookY: 0,
  ax: 13, ay: 0, bx: 6.5, by: 0, cx: -10.5, cy: 0, dx: -17, dy: 0,
  tail: 222, curl: 13, wag: 6, beat: 2.2, puff: 0,
  open: 1, lid: 0, slant: 0, smile: 0, shock: 0, pupil: 0.5, earL: 0, earR: 0, mouth: 0, blep: 0, turn: 0, squash: 0, sink: 0, slip: 1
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

const rad = (d: number) => (d * Math.PI) / 180;

export interface Extras {
  /** Seconds, for what moves by itself. */
  t: number;
  /** Which way the body and the head face: 1 right, 0 at you, -1 left. */
  f?: number;
  hf?: number;
  /** It goes round with its back to you. */
  away?: boolean;
  hat?: 'santa' | 'party' | null;
  phones?: boolean;
  shades?: boolean;
  /** What's behind the edge it stands at isn't drawn. */
  behind?: boolean;
  /** That edge, from where it stands: from `l` to `r`, and `h` high. */
  edge?: { l: number; r: number; h: number };
  hearts?: boolean;
}

type Ctx = CanvasRenderingContext2D;
type V = [number, number];
type V3 = [number, number, number];
/** The black edge around everything. */
const E = 2.2;
/** The cut: how it leans, how far its halves have slid along it, and how wide it is. */
const CUT = 24;
const SLIP = 5;
const GAP = 1.25;

const lerp = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const spin = ([x, y]: V, [ox, oy]: V, d: number): V => {
  const a = rad(d);
  return [ox + (x - ox) * Math.cos(a) - (y - oy) * Math.sin(a), oy + (x - ox) * Math.sin(a) + (y - oy) * Math.cos(a)];
};

function poly(c: Ctx, pts: readonly V[], fill: string | null, edge = 0) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  c.closePath();
  if (edge) {
    c.lineWidth = edge * 2;
    c.strokeStyle = BLACK;
    c.stroke();
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
}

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

/** Where the tail bends: three straight pieces, each in three, for when it stands on end. */
function tailOf(p: Pose, t: number): V[] {
  const pts: V[] = [[p.hx - p.hr * 0.7, p.hy + p.hr * 0.05]];
  let a = p.tail;
  for (let i = 0; i < 9; i++) {
    a += p.curl * (i > 1 ? 1 : 0.4) + Math.sin(t * p.beat * 2 - i * 0.62) * p.wag * (0.25 + i / 9);
    const [x, y] = pts[i];
    // A tail lies on the floor rather than going through it.
    const ny = y + Math.sin(rad(a)) * 5.3;
    pts.push([x + Math.cos(rad(a)) * 5.3, p.cy <= 0 && p.hy < 0 ? Math.min(-3.4, ny) : ny]);
  }
  return pts.map((_, i) => lerp(pts[Math.floor(i / 3) * 3], pts[Math.min(9, Math.floor(i / 3) * 3 + 3)], (i % 3) / 3));
}

/** A straight-edged band along the tail. Puffed up it's a saw. */
function band(pts: V[], from: number, to: number, puff: number): V[] {
  const n = pts.length - 1;
  const one: V[] = [];
  const two: V[] = [];
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const d2 = i < n ? Math.atan2(b[1] - q[1], b[0] - q[0]) : 0;
    const d1 = i ? Math.atan2(q[1] - a[1], q[0] - a[0]) : d2;
    let m = i < n ? d2 - d1 : 0;
    if (m > Math.PI) m -= Math.PI * 2;
    if (m < -Math.PI) m += Math.PI * 2;
    const h = d1 + m / 2 + Math.PI / 2;
    const w = (from + ((to - from) * i) / n) / 2 / Math.max(0.6, Math.cos(m / 2)) + puff * (i % 2 ? 7 : 1.5);
    // The end is cut off at a slant.
    const e = i === n ? 1.8 : 0;
    one.push([q[0] + Math.cos(h) * w + Math.cos(d1) * e, q[1] + Math.sin(h) * w + Math.sin(d1) * e]);
    two.push([q[0] - Math.cos(h) * w - Math.cos(d1) * e, q[1] - Math.sin(h) * w - Math.sin(d1) * e]);
  });
  return [...one, ...two.reverse()];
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

/** A record: black, with a hole that's a slit or round. Lids cut it off straight. */
function eye(c: Ctx, p: Pose, r0: number, s: number, side: number, up: number, x: Extras) {
  if (x.hearts) {
    heart(c, 0, 0, r0 * 0.98 * (1 + Math.sin(x.t * 9) * 0.1), RED);
    return;
  }
  const wide = p.shock > 0.4;
  const r = r0 * (wide ? 1.1 : 1);
  if (p.smile > 0.5 || p.open < 0.16) {
    const up = p.smile > 0.5 ? 1 : -0.75;
    c.strokeStyle = BLACK;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-r * 0.86, r * 0.32 * up);
    c.lineTo(0, -r * 0.4 * up);
    c.lineTo(r * 0.86, r * 0.32 * up);
    c.stroke();
    return;
  }
  c.save();
  if (p.lid > 0.05 && !wide) {
    // Slanting towards the nose when it's up to something.
    const y = -r + p.lid * r * 2;
    const d = s * p.slant * 7;
    poly(c, [[-12, y + d * 1.4], [12, y - d * 1.4], [12, 12], [-12, 12]], null);
    c.clip();
  }
  c.beginPath();
  c.ellipse(0, 0, r, r * Math.min(1.08, wide ? 1 : p.open), 0, 0, 7);
  c.fillStyle = BLACK;
  c.fill();
  c.clip();
  c.beginPath();
  c.ellipse(side * r * 0.36, up * r * 0.34, wide ? 1.15 : 0.95 + 1.75 * p.pupil, wide ? 1.15 : r * (0.74 - 0.31 * p.pupil), 0, 0, 7);
  c.fillStyle = AMBER;
  c.fill();
  c.restore();
}

/** `way` is the side its cheek is on. */
function mouth(c: Ctx, p: Pose, x: number, y: number, way: number) {
  poly(c, [[x - 2.3, y - 1.3], [x + 2.3, y - 1.3], [x, y + 1.3]], BLACK);
  if (p.mouth > 0.08) {
    const w = 2.2 + p.mouth * 2.2;
    const h = 1.8 + p.mouth * 6.4;
    const top = y + 1.7;
    poly(c, [[x - w, top], [x + w, top], [x + w * 0.4, top + h], [x - w * 0.4, top + h]], BLACK);
    poly(c, [[x - w * 0.5, top + h * 0.55], [x + w * 0.5, top + h * 0.55], [x + w * 0.3, top + h - 0.6], [x - w * 0.3, top + h - 0.6]], RED);
    for (const s of [-1, 1]) poly(c, [[x + s * w * 0.82, top], [x + s * w * 0.55, top + h * 0.46], [x + s * w * 0.28, top]], CREAM);
    return;
  }
  c.strokeStyle = BLACK;
  c.lineWidth = 1.6;
  c.beginPath();
  if (p.lid > 0.12 && p.slant > 0) {
    // Up to something: a grin on one side, with a tooth it can't quite hide.
    c.moveTo(x - 2.4 * way, y + 3);
    c.lineTo(x + 1.6 * way, y + 4.6);
    c.lineTo(x + 8.4 * way, y + 1.4);
    c.stroke();
    poly(c, [[x + 2.2 * way, y + 4.4], [x + 5.2 * way, y + 3], [x + 4.2 * way, y + 7]], CREAM);
    return;
  }
  if (p.blep > 0.1) poly(c, [[x - 0.2, y + 3], [x + 4, y + 3], [x + 3, y + 3.6 + p.blep * 4], [x + 0.8, y + 3.6 + p.blep * 4]], RED);
  c.moveTo(x - 4.2, y + 2.1);
  c.lineTo(x - 2, y + 4.3);
  c.lineTo(x, y + 2.3);
  c.lineTo(x + 2.2, y + 4.3);
  c.lineTo(x + 4.4, y + 2.1);
  c.stroke();
}

export function heart(c: Ctx, x: number, y: number, r: number, colour: string) {
  poly(c, [[0, 1], [-1.12, -0.12], [-1.02, -0.72], [-0.5, -0.96], [0, -0.46], [0.5, -0.96], [1.02, -0.72], [1.12, -0.12]].map(([u, v]): V => [x + u * r, y + v * r]), colour);
}

/** Holds its face together. */
function shades(c: Ctx, look: number, y: number) {
  poly(c, [[-19, -5.4], [19, -5.4], [17, 4.6], [5 + look, 5.4], [2 + look, -0.6], [-2 + look, -0.6], [-5 + look, 5.4], [-17, 4.6]].map(([u, v]): V => [u, v + y]), BLACK);
  c.strokeStyle = CREAM;
  c.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 10 + look - 3, y + 2.4);
    c.lineTo(s * 10 + look, y - 2.6);
    c.moveTo(s * 10 + look + 0.4, y + 2.4);
    c.lineTo(s * 10 + look + 2, y - 0.4);
    c.stroke();
  }
}

function phones(c: Ctx) {
  for (const [w, colour] of [[7, BLACK], [2.8, CREAM]] as const) {
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.beginPath();
    c.moveTo(-19, 0);
    c.lineTo(-14, -14);
    c.lineTo(14, -14);
    c.lineTo(19, 0);
    c.stroke();
  }
  for (const s of [-1, 1]) poly(c, [[s * 15.4, -5], [s * 20.4, -7.4], [s * 23.6, -4.4], [s * 23.6, 5.4], [s * 20.4, 8.4], [s * 15.4, 6]], CREAM, 2);
}

/** `f`: which way the head faces, and so which way the tip hangs. */
function hat(c: Ctx, kind: 'santa' | 'party', t: number, f: number) {
  if (kind === 'party') {
    const cone: V[] = [[-8, 0], [0, -20], [8, 0]];
    poly(c, cone, CREAM, E);
    c.save();
    poly(c, cone, null);
    c.clip();
    for (const y of [-3, -9.5, -16]) poly(c, [[-9, y + 2], [9, y - 3], [9, y - 6.4], [-9, y - 1.4]], RED);
    c.restore();
    poly(c, [[0, -25], [3.4, -21], [0, -17], [-3.4, -21]], AMBER, E);
    return;
  }
  const w = Math.sin(t * 2.4) * 1.1;
  const tip: V = [14.6 * f + w, -5.4];
  // The end of it has folded over.
  const fold: V[] = [[3 * f - 2.4, -17.6], [6 * f + 1.6, -17.4], [tip[0] + 1.8, tip[1] - 2], [tip[0] - 2.4, tip[1]]];
  poly(c, [[-9.6, 0], [2 * f - 2.6, -17.6], [5.4 * f + 1.6, -17.6], [9.6, 0]], RED, E);
  poly(c, fold, null, E);
  poly(c, fold, RED);
  poly(c, [[tip[0], tip[1] - 4.6], [tip[0] + 4.4, tip[1]], [tip[0], tip[1] + 4.6], [tip[0] - 4.4, tip[1]]], CREAM, E);
  poly(c, [[-12.4, -2.6], [11.8, -3.6], [12.6, 2], [-11.6, 3]], CREAM, E);
}

export function drawCat(c: Ctx, p: Pose, x: Extras) {
  const f = x.f ?? 1;
  const hf = x.hf ?? f;
  c.save();
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
  c.miterLimit = 2;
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

  // Along the back, and up from it.
  const len = Math.hypot(p.sx - p.hx, p.sy - p.hy) || 1;
  const ux = (p.sx - p.hx) / len;
  const uy = (p.sy - p.hy) / len;
  const floor = p.hy > 0 ? 999 : -0.4;
  const spot = (cx: number, cy: number, r: number, along: number, up: number, z: number): V3 => [cx + (ux * along + uy * up) * r, Math.min(floor, cy + (uy * along - ux * up) * r), z * r];
  const pair = ([a, b, z]: V3): V[] => [[X(a, z), b], [X(a, -z), b]];

  // The head, on the screen: it shows its front all the way round, and the face moves across it.
  const hx = X(p.sx) + p.nx * hf;
  const hy = p.sy + p.ny;
  const tilt = rad(p.tilt * hf);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const H = ([a, b]: V): V => [hx + a * ct - b * st, hy + a * st + b * ct];
  const side = p.lookX * hf;
  const k = side * 3;
  const down = p.lookY * 3;
  const face = ([[-15.6, -9.5], [15.6, -9.5], [19.4, 0.6], [10, 11.8], [-10, 11.8], [-19.4, 0.6]] as V[]).map(H);

  // The body: two pieces that meet in the middle, and a neck.
  const hip = (along: number, up: number, z: number) => pair(spot(p.hx, p.hy, p.hr, along, up, z));
  const chest = (along: number, up: number, z: number) => pair(spot(p.sx, p.sy, p.sr, along, up, z));
  const waist = [...pair(spot((p.hx + p.sx) / 2, (p.hy + p.sy) / 2, 1, 0, 7 + p.arch * 1.5, 4)), ...pair(spot((p.hx + p.sx) / 2, (p.hy + p.sy) / 2, 1, 0, -4.6 + p.arch * 0.9, 5))];
  const nape = chest(-0.35, 1, 0.4);
  const breast = [...chest(0.8, 0.1, 0.4), ...chest(0.74, -0.8, 0.5)];
  const trunk = [
    hull([...hip(0, 0.92, 0.4), ...hip(-0.92, 0.42, 0.45), ...hip(-0.85, -0.55, 0.6), ...hip(0, -0.92, 0.6), ...waist]),
    hull([...waist, ...nape, ...breast, ...chest(0, -0.95, 0.6)]),
    hull([...nape, ...breast, H([-10, 6]), H([9, 6])])
  ];

  // The cut leans the way it faces: towards you it stands straight up, and its halves are level.
  const m = Math.max(-1, Math.min(1, hf * 1.5));
  const way = hf < 0 ? -1 : 1;
  const lean = rad(CUT * m) + tilt;
  const middle = H([k * 0.8 - m * 0.6, 0]);
  const slip = p.slip * (x.shades || x.phones ? 0.3 : 1);
  // They slide as far either way, but past a point it's its cheek that comes down.
  const half = (s: number): V => {
    const slid = SLIP * m * (Math.min(slip, 1.7) * 0.5 + (s * way > 0 ? Math.max(0, slip - 1.7) : 0));
    return [s * (Math.cos(lean) * GAP - Math.sin(lean) * slid), s * (Math.sin(lean) * GAP + Math.cos(lean) * slid)];
  };
  // So far down that they look for each other.
  const lost = slip > 3;
  const halves = [-1, 1].map((s) => {
    const tip = spin([s * 17.4 + k * 0.5, -28.5], [s * 11, -8], s * (s * way < 0 ? p.earL : p.earR));
    const root: V = [s * 10.6 + k * 0.3, -9.4];
    return {
      s, at: half(s), face: cutOff(face, middle, lean, s), ear: ([[s * 16.4, -7.6], tip, [s * 4 + k * 0.6, -8]] as V[]).map(H),
      inner: [H(lerp(root, tip, 0.72)), H([root[0] + s * 2.6, root[1]]), H([root[0] - s * 2.6, root[1]])]
    };
  });

  // Paws are flat on the floor, and up in the air they point where the leg goes. Seen from in front they're as wide on either side.
  const paw = (x0: number, y0: number, x1: number, y1: number, z: number, shape: V[]): V[] => {
    const up = Math.min(1, Math.max(0, -y1 / 7));
    const h = p.hy > 0 ? 0 : (Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2) * up;
    return shape.map((v) => {
      const [a, b] = spin(v, [0, -2.4], (h * 180) / Math.PI);
      return [X(x1 + a, z) + (f < 0 ? -1 : 1) * (1 - Math.abs(f)) * (a - 1.2) * 0.85, y1 + b];
    });
  };
  /** A leg is one piece: down its front, over the toes, and up its back. */
  const fore = (lx: number, ly: number, z: number): V[] => {
    const jx = p.sx + 0.5;
    const jy = p.sy + 2;
    const foot = paw(jx, jy, lx, ly, z, [[2.1, -4.4], [4.4, -3], [4.8, 0], [-2.4, 0], [-2.2, -4.4]]);
    const x0 = X(jx, z * 0.85);
    const h = Math.atan2(ly - 3 - jy, X(lx, z) - x0) + Math.PI / 2;
    const u = Math.cos(h) * 4.4;
    const v = Math.sin(h) * 4.4;
    return [[x0 + u, jy + v], [x0 - u, jy - v], ...foot];
  };
  // It walks on its toes, the heel up behind, and sits on its whole foot.
  const up = p.hy > 0 ? 1 : Math.min(1, Math.max(0, (-12 - p.hy) / 5));
  const hind = (lx: number, ly: number, z: number): V[] => {
    const from: V = [p.hx - 0.5, p.hy + 0.5];
    const q = p.hr * 0.68;
    if (p.hy < 0 && ly < p.hy) {
      // Kicking at the air.
      const x0 = X(from[0], z * 0.8);
      const h = Math.atan2(ly + 2 - from[1], X(lx, z) - x0) + Math.PI / 2;
      const [u, v] = [Math.cos(h) * 5, Math.sin(h) * 5];
      return [[x0 + u, from[1] + v], [x0 - u, from[1] - v], ...paw(from[0], from[1], lx, ly, z, [[2.1, -4.4], [4.4, -3], [4.8, 0], [-2.4, 0], [-2.2, -4.4]])];
    }
    const heel: V = [lx - 6.6 + 1.2 * up, ly - 1 - 6 * up];
    const kn = knee(from, heel, 9.6, 9);
    const low = p.hy < 0 ? Math.max(0, ly) - 2.4 : 999;
    const kx = Math.max(kn[0], from[0] + q * 0.5);
    const at = (a: number, b: number): V => [X(a, z), p.hy < 0 ? Math.min(Math.max(0, ly), b) : b];
    const foot = paw(heel[0] + 3, heel[1] - 3, lx, ly, z, [[1.6, -4], [4.6, -3], [5, 0], [-2.6, 0]]);
    return [
      at(from[0] - q * 0.95, from[1] - q * 0.5), at(from[0] + q * 0.4, from[1] - q), at(kx + 2.2, Math.min(low - 2, kn[1] - 1.4)), at(kx + 0.8, Math.min(low, kn[1] + 2.6)),
      at(heel[0] + 4.4, heel[1] - 0.6 * up - 3 * (1 - up)), ...foot, at(heel[0], heel[1] + 1 - 0.6 * up), at(from[0] - q * 0.9, from[1] + q * 0.7)
    ];
  };
  const joints = tailOf(p, x.t).map(([a, b], i): V => [X(a) + front * Math.sin(i * 0.5) * 3.4, b]);
  const tail = band(joints, 6.6, 5, p.puff);
  // Asleep, the tail lies around the front of it; from behind you see it in front too.
  const asleep = p.tail < 120 && p.hy < 0;
  const over = asleep || (x.away && front > 0.5);
  /** Several shapes as if they were one. */
  const one = (parts: V[][], fill: string | null, edge = 0) => {
    c.beginPath();
    for (const q of parts) {
      q.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
      c.closePath();
    }
    if (edge) {
      c.lineWidth = edge * 2;
      c.strokeStyle = BLACK;
      c.stroke();
    }
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
  };

  /** Along its back, from the root of the tail to its neck. */
  const spine = [spot(p.hx, p.hy, p.hr, -0.92, 0.42, 0), spot(p.hx, p.hy, p.hr, 0, 0.92, 0), spot((p.hx + p.sx) / 2, (p.hy + p.sy) / 2, 1, 0, 7 + p.arch * 1.5, 0), spot(p.sx, p.sy, p.sr, -0.35, 1, 0)].map(([a, b]): V => [X(a), b]);
  const along = (q: number): V => lerp(spine[Math.min(2, Math.floor(q * 3))], spine[Math.min(2, Math.floor(q * 3)) + 1], q * 3 - Math.min(2, Math.floor(q * 3)));
  const saw: V[][] = [];
  if (p.puff > 0.05 && Math.abs(f) > 0.3) {
    // Its hair stands on end.
    for (let i = 0; i < 6; i++) {
      const [sx, sy] = along((i + 0.4) / 6);
      saw.push([along(i / 6), [sx - 2 * f * p.puff, sy - 7 * p.puff], along((i + 1) / 6)]);
    }
  }

  // The edge of everything first, then everything.
  const raised = p.ay < -7 || (p.sy > 0 && p.ay < p.sy - 12);
  const arms = asleep ? [] : [fore(p.bx, p.by, -4.4), fore(p.ax, p.ay, 4.4)];
  const legs = asleep ? [] : [hind(p.dx, p.dy, -6.2), hind(p.cx, p.cy, 6.2)];
  // From the side one of each pair is on the far side, in the shade. From in front or behind they're next to each other.
  const level = front > 0.75;
  const [first, last] = level ? (x.away ? [arms, legs] : [legs, arms]) : [[arms[0], legs[0]], [arms[1], legs[1]]];
  const back = first.filter(Boolean);
  const fronts = last.filter((q) => q && !(raised && q === arms[1]));
  if (!over) poly(c, tail, null, E);
  // Its corners are cut short, or they'd stick out where two parts meet.
  c.lineJoin = 'bevel';
  one([...back, ...trunk, ...fronts, ...saw], null, E);
  c.lineJoin = 'miter';
  if (!over) poly(c, tail, AMBER);
  for (const q of back) poly(c, q, level ? AMBER : SHADE);
  one([...saw, ...trunk], AMBER);
  for (const q of fronts) poly(c, q, AMBER);

  // Everything else is cuts: wedges, wide at the edge and sharp at the other end.
  const wedge = ([x0, y0]: V, [x1, y1]: V, w: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const u = (-(y1 - y0) / d) * w * 0.5;
    const v = ((x1 - x0) / d) * w * 0.5;
    const o: V = [x0 - ((x1 - x0) / d) * 0.8, y0 - ((y1 - y0) / d) * 0.8];
    poly(c, [[o[0] + u, o[1] + v], [x1, y1], [o[0] - u, o[1] - v]], BLACK);
  };
  const flat = Math.abs(f);
  if (flat > 0.25 && up < 0.9 && !asleep && p.cy >= p.hy) {
    // Its thigh.
    const [kx, ky] = legs[1][3];
    wedge([kx, Math.min(floor, ky + 0.6 + 2 * (1 - up))], [X(p.hx + p.hr * 0.02), p.hy - p.hr * 0.5], 3 * flat * (1 - up));
  }
  if (level && !asleep) wedge([X(p.sx, 0), 0.6], [X(p.sx, 0), Math.max(p.sy + 6, -12)], 2.6);
  for (const q of halves) {
    c.save();
    c.translate(q.at[0], q.at[1]);
    poly(c, q.face, null, E);
    poly(c, q.ear, null, E);
    c.restore();
  }
  const behind = x.away && Math.abs(hf) < 0.8;
  for (const q of halves) {
    c.save();
    c.translate(q.at[0], q.at[1]);
    poly(c, q.face, AMBER);
    poly(c, q.ear, AMBER);
    if (!behind) {
      poly(c, q.inner, BLACK);
      c.translate(hx, hy);
      c.rotate(tilt);
      if (!x.shades) {
        c.save();
        c.translate(q.s * 9 + k * 1.3, -1.4 + down);
        // The far eye is a little narrower on a turned head.
        if (q.s * side > 0) c.scale(1 - Math.abs(side) * 0.12, 1);
        eye(c, p, 6.2, q.s, side, lost ? (q.s * way > 0 ? -1 : 1) : p.lookY, x);
        c.restore();
      }
      if (q.s * way > 0) mouth(c, p, k * 1.2 + m * 1.6, 6 + down * 0.7 - Math.abs(m) * 1.4, way);
    }
    c.restore();
  }
  if (over) poly(c, tail, AMBER, E);

  c.save();
  c.translate(hx, hy);
  c.rotate(tilt);
  if (x.shades && !behind) shades(c, k * 1.3, -1.6 + down);
  if (x.phones) phones(c);
  if (x.hat) {
    // Between its ears, on the half that stays put.
    const [a, b] = half(-way);
    c.translate(a - m * 0.6, b * 0.8 - 10.8);
    c.rotate(-0.07 * m);
    c.scale(0.8, 0.8);
    hat(c, x.hat, x.t, hf);
  }
  c.restore();

  // Paws that are up in front of it.
  if (raised) {
    if (p.sy > 0) {
      // Holding on to the edge above: only the paws are in front.
      for (const [px, py] of [[p.ax, p.ay], [p.bx, p.by]]) poly(c, [[X(px) - 4.6, py - 4.6], [X(px) + 4.6, py - 4.6], [X(px) + 3.6, py + 2.6], [X(px) - 3.6, py + 2.6]], AMBER, E);
    } else if (arms[1]) poly(c, arms[1], AMBER, E);
  }
  c.restore();
}
