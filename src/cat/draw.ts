// How the cat looks: a burglar. Flat amber with a black edge, a black mask, a ringed tail and a record on its hip, so it reads
// on any cover and its eyes shine on the black ground.
// Everything is drawn from the numbers in a Pose, in the cat's own space: it faces right, (0, 0) is where it stands, up is negative.
// Turning around happens in space, not by mirroring: `f` goes from 1 (right) through 0 (at you, or away from you) to -1 (left).

export const AMBER = '#ffb52e';
const SHADE = '#dc8d14';
const BLACK = '#0b0b0c';
const CREAM = '#f4f3f1';
export const RED = '#e8341c';
const TONGUE = '#ff7a66';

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
}

export const STAND: Pose = {
  hx: -12, hy: -18.5, hr: 9.8, sx: 9, sy: -19, sr: 9.2, arch: 0.5,
  nx: 8.5, ny: -13.5, tilt: 0, lookX: 0.35, lookY: 0,
  ax: 13, ay: 0, bx: 6.5, by: 0, cx: -10.5, cy: 0, dx: -17, dy: 0,
  tail: 222, curl: 13, wag: 6, beat: 2.2, puff: 0,
  open: 1, lid: 0, slant: 0, smile: 0, shock: 0, pupil: 0.5, earL: 0, earR: 0, mouth: 0, blep: 0, turn: 0, squash: 0, sink: 0
};

export type Stance = Partial<Pose>;
export const STANCES = {
  stand: {},
  sit: { hx: -6, hy: -11, hr: 11.4, sx: 3.5, sy: -21.5, sr: 9.2, arch: -1, nx: 3.5, ny: -14.5, ax: 9.5, bx: 4.5, cx: 0.5, dx: -7, tail: 176, curl: 16, wag: 10, beat: 1.6 },
  loaf: { hx: -9, hy: -10.6, hr: 11.2, sx: 6, sy: -10.8, sr: 10.6, arch: 2, nx: 6, ny: -11.5, ax: 13, ay: -1, bx: 9, by: -1, cx: -8, cy: -2, dx: -12, dy: -2, tail: 205, curl: 24, wag: 5, beat: 1 },
  curl: { hx: -8, hy: -11.5, hr: 12, sx: 4, sy: -10.5, sr: 11, arch: 1.5, nx: 7.5, ny: -1.8, tilt: 7, ax: 15, ay: 0, bx: 10, by: 0, cx: 0, cy: 0, dx: -6, dy: -1, tail: 78, curl: -11, wag: 1, beat: 0.6, open: 0, lookY: 0.25, lookX: 0.3 },
  crouch: { hy: -13, sy: -11, hx: -13, sx: 9, arch: 1.5, nx: 11, ny: -7.5, ax: 17, bx: 11, cx: -9, dx: -15, tail: 200, curl: 11, wag: 14, beat: 5, open: 1.1, pupil: 1 },
  stretch: { hx: -13, hy: -21, sx: 11, sy: -9.5, sr: 8.6, arch: -5, nx: 7, ny: -8, ax: 31, bx: 26, cx: -12, dx: -17, tail: 262, curl: 9, wag: 3, smile: 1 },
  arch: { hx: -8, hy: -23, sx: 7, sy: -24, arch: 11, nx: 7, ny: -7, ax: 9, bx: 4, cx: -8, dx: -13, tail: 268, curl: 2, wag: 4, beat: 14, puff: 1, earL: 34, earR: 34, lid: 0.2, slant: 0.5, pupil: 0, mouth: 0.5 },
  /** By its front paws from the edge it's under: (0, 0) is the edge. */
  hang: { hx: -3, hy: 41, hr: 9.6, sx: 0, sy: 21, sr: 9, arch: 0, nx: 0, ny: -1, lookX: 0, ax: 14.5, ay: 1.5, bx: -14.5, by: 1.5, cx: 3, cy: 56, dx: -8, dy: 54, tail: 96, curl: -7, wag: 16, beat: 4 },
  /** By the scruff of its neck. */
  held: { hx: -2, hy: 37, hr: 9.6, sx: 0, sy: 14, sr: 9, arch: 0, nx: 2, ny: -9, ax: 9, ay: 33, bx: -5, by: 32, cx: 4, cy: 58, dx: -8, dy: 56, tail: 88, curl: 8, wag: 12, beat: 3, earL: 16, earR: 16 },
  flop: { hx: -14, hy: -9.4, hr: 10, sx: 6, sy: -9.4, sr: 9.6, arch: 1, nx: 12, ny: -5, tilt: 16, ax: 27, ay: -1, bx: 17, by: -24, cx: -16, cy: -24, dx: -26, dy: -12, tail: 176, curl: 9, wag: 14, beat: 2.4 },
  leap: { hx: -13, hy: -17, sx: 10, sy: -20, arch: 1, nx: 10, ny: -10, ax: 25, ay: -9, bx: 21, by: -14, cx: -24, cy: -7, dx: -28, dy: -10, tail: 196, curl: 8, wag: 3, beat: 6, open: 1.1, pupil: 0.9, earL: 14, earR: 14 },
  fall: { hx: -11, hy: -20, sx: 9, sy: -20, arch: 5, nx: 9, ny: -11, ax: 20, ay: -5, bx: 14, by: -2, cx: -16, cy: -2, dx: -23, dy: -6, tail: 262, curl: 4, wag: 10, beat: 9, shock: 1, earL: 10, earR: 10 },
  /** On its back legs, paws up in front of it. */
  beg: { hx: -5, hy: -12, hr: 11, sx: 1, sy: -28, sr: 9, arch: 0, nx: 3, ny: -14, ax: 15, ay: -24, bx: 11, by: -20, cx: 1, dx: -7, tail: 182, curl: 12, wag: 8, beat: 3 }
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
type Leg = [number, number, number, number, number, boolean];
/** The black edge around everything. */
const E = 2.3;
/** How far a leg is from the middle of the body, seen from in front. */
const Z = 5.2;

/** Where the tail's joints are. */
function tailOf(p: Pose, t: number): [number, number][] {
  const pts: [number, number][] = [[p.hx - p.hr * 0.72, p.hy + p.hr * 0.1]];
  let a = p.tail;
  for (let i = 0; i < 9; i++) {
    a += p.curl * (i > 1 ? 1 : 0.4) + Math.sin(t * p.beat * 2 - i * 0.62) * p.wag * (0.25 + i / 9);
    const [x, y] = pts[i];
    // A tail lies on the floor rather than going through it.
    const ny = y + Math.sin(rad(a)) * 5.2;
    pts.push([x + Math.cos(rad(a)) * 5.2, p.cy <= 0 && p.hy < 0 ? Math.min(-3.4, ny) : ny]);
  }
  return pts;
}

/** Points along the back, from hips to shoulders, with how thick the body is there. */
function spine(p: Pose) {
  const mx = (p.hx + p.sx) / 2;
  const my = (p.hy + p.sy) / 2;
  const len = Math.hypot(p.sx - p.hx, p.sy - p.hy) || 1;
  // Up from the line between them.
  const ux = (p.sy - p.hy) / len;
  const uy = -(p.sx - p.hx) / len;
  const cx = mx + ux * p.arch * 2 * (uy > 0 ? -1 : 1);
  const cy = my + uy * p.arch * 2 * (uy > 0 ? -1 : 1);
  const n = Math.max(8, Math.ceil(len / 2.4));
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const j = 1 - k;
    // Stretched long, it's thinner in the middle.
    const thin = 1 - Math.min(0.3, Math.max(0, len - 26) / 90) * Math.sin(k * Math.PI);
    return [j * j * p.hx + 2 * j * k * cx + k * k * p.sx, j * j * p.hy + 2 * j * k * cy + k * k * p.sy, (j * p.hr + k * p.sr) * thin] as const;
  });
}

function line(c: Ctx, pts: readonly (readonly [number, number])[], width: number, colour: string) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  c.lineWidth = width;
  c.strokeStyle = colour;
  c.stroke();
}

const HEAD = new Path2D('M-18.6 1.6C-19-8.2-11-13.2 0-13.2S19-8.2 18.6 1.6C18.2 9.6 9.8 12.8 0 12.8S-18.2 9.6-18.6 1.6Z');
const EAR = new Path2D('M-7 6L0.6-10.4Q1.4-11.4 2.1-10.2L8 4Z');
const EAR_IN = new Path2D('M-2.6 2.6L0.9-6L4 1.8Z');
/** Eyes: how far apart, and how big. */
const EYE = 7.6;
const EYE_R = 4.9;

function head(c: Ctx, p: Pose, x: Extras, f: number) {
  // On the screen from here on: the head shows its front all the way round, and the face moves across it.
  const side = p.lookX * f;
  const look = side * 4.6;
  const down = p.lookY * 3;
  const way = f < 0 ? -1 : 1;
  const ears = (grow: number, colour: string) => {
    for (const s of [-1, 1]) {
      c.save();
      // The ear on the far side of a turned head comes closer.
      c.translate(s * 11.4 + (s * side < 0 ? 2.4 : -0.6) * side, -9.6 + down * 0.25);
      c.scale(s * 1.12, 1.2);
      c.rotate(rad((s * way < 0 ? p.earL : p.earR) + 5));
      c.lineWidth = 2.4 + grow * 1.75;
      c.strokeStyle = c.fillStyle = colour;
      c.stroke(EAR);
      c.fill(EAR);
      if (!grow) {
        c.fillStyle = BLACK;
        c.fill(EAR_IN);
      }
      c.restore();
    }
  };
  ears(E, BLACK);
  c.lineWidth = E * 2;
  c.strokeStyle = BLACK;
  c.stroke(HEAD);
  ears(0, AMBER);
  c.fillStyle = AMBER;
  c.fill(HEAD);

  const ey = 0.4 + down;
  if (x.away && Math.abs(f) < 0.8) {
    // From behind: the mask is tied with a knot.
    c.save();
    c.clip(HEAD);
    c.fillStyle = BLACK;
    c.fillRect(-24, ey - 2.4, 48, 5);
    c.restore();
    c.strokeStyle = BLACK;
    c.lineWidth = 3;
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(-8 * f, ey);
      c.lineTo(-8 * f + s * 4.4, ey + 9);
    }
    c.stroke();
    if (x.hat) hat(c, x.hat, x.t, f);
    return;
  }
  // The mask, right across.
  c.save();
  c.clip(HEAD);
  c.beginPath();
  c.moveTo(-24, ey - 2.4);
  c.quadraticCurveTo(-8 + look, ey - 9.4, look, ey - 4);
  c.quadraticCurveTo(8 + look, ey - 9.4, 24, ey - 2.4);
  c.lineTo(24, ey + 1);
  c.quadraticCurveTo(9 + look, ey + 9.6, look, ey + 3.6);
  c.quadraticCurveTo(-9 + look, ey + 9.6, -24, ey + 1);
  c.fillStyle = BLACK;
  c.fill();
  c.restore();
  if (x.shades) shades(c, look, ey);
  else for (const s of [-1, 1]) {
    c.save();
    c.translate(s * EYE + look, ey);
    // The far eye is a little narrower on a turned head.
    if (s * side > 0) c.scale(1 - Math.abs(side) * 0.14, 1);
    eye(c, p, s, side, x);
    c.restore();
  }

  const nx = look * 1.18;
  const ny = 5.6 + down * 1.1;
  c.fillStyle = BLACK;
  c.beginPath();
  c.moveTo(nx - 2.3, ny - 1);
  c.quadraticCurveTo(nx, ny - 1.6, nx + 2.3, ny - 1);
  c.quadraticCurveTo(nx + 1.2, ny + 1.4, nx, ny + 1.5);
  c.quadraticCurveTo(nx - 1.2, ny + 1.4, nx - 2.3, ny - 1);
  c.fill();
  if (p.mouth > 0.08) {
    const h = 0.8 + p.mouth * 4;
    c.beginPath();
    c.ellipse(nx, ny + 1.6 + h * 0.7, 1.9 + p.mouth * 2.2, h, 0, 0, 7);
    c.fillStyle = BLACK;
    c.fill();
    c.save();
    c.clip();
    c.beginPath();
    c.ellipse(nx, ny + 2.4 + h * 1.4, 2.8, h * 0.62, 0, 0, 7);
    c.fillStyle = TONGUE;
    c.fill();
    c.fillStyle = CREAM;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(nx + s * 2.9, ny + 0.6);
      c.lineTo(nx + s * 1.7, ny + 3.6);
      c.lineTo(nx + s * 0.6, ny + 0.6);
      c.fill();
    }
    c.restore();
  } else {
    c.strokeStyle = BLACK;
    c.lineWidth = 1.35;
    if (p.lid > 0.12 && p.slant > 0) {
      // Up to something: a grin on one side, with a tooth it can't quite hide.
      c.beginPath();
      c.moveTo(nx - 4.6 * way, ny + 2.6);
      c.quadraticCurveTo(nx + way, ny + 6, nx + 8 * way, ny + 0.6);
      c.stroke();
      c.beginPath();
      c.moveTo(nx + 2.2 * way, ny + 4.2);
      c.lineTo(nx + 3.4 * way, ny + 6.6);
      c.lineTo(nx + 4.7 * way, ny + 3.3);
      c.fillStyle = CREAM;
      c.fill();
    } else {
      if (p.blep > 0.1) {
        c.beginPath();
        c.ellipse(nx + 0.2, ny + 3.6 + p.blep * 1.5, 1.8, 0.9 + p.blep * 1.8, 0, 0, 7);
        c.fillStyle = TONGUE;
        c.fill();
      }
      c.beginPath();
      c.moveTo(nx - 4.2, ny + 2.2);
      c.quadraticCurveTo(nx - 2.2, ny + 4.6, nx, ny + 2.3);
      c.quadraticCurveTo(nx + 2.2, ny + 4.6, nx + 4.3, ny + 2);
      c.stroke();
    }
  }
  if (x.phones) phones(c);
  if (x.hat) hat(c, x.hat, x.t, f);
}

/** Cream in the black mask. Lids are black as well, so they only cut something off. */
function eye(c: Ctx, p: Pose, s: number, side: number, x: Extras) {
  if (x.hearts) {
    heart(c, 0, 0, 4.8 * (1 + Math.sin(x.t * 9) * 0.1), RED);
    return;
  }
  if (p.smile > 0.5 || p.open < 0.16) {
    c.strokeStyle = CREAM;
    c.lineWidth = 1.9;
    c.beginPath();
    if (p.smile > 0.5) {
      c.moveTo(-3.6, 1.6);
      c.quadraticCurveTo(0, -4, 3.6, 1.6);
    } else {
      c.moveTo(-3.6, 0);
      c.quadraticCurveTo(0, 3, 3.6, 0);
    }
    c.stroke();
    return;
  }
  const wide = p.shock > 0.4;
  const r = wide ? EYE_R * 1.1 : EYE_R;
  c.save();
  if (p.lid > 0.05 && !wide) {
    // Slanting towards the nose when it's up to something.
    const y = -r + p.lid * r * 2;
    const d = s * p.slant * 3.6;
    c.beginPath();
    c.moveTo(-8, y + d * 1.6);
    c.lineTo(8, y - d * 1.6);
    c.lineTo(8, 9);
    c.lineTo(-8, 9);
    c.clip();
  }
  c.beginPath();
  c.ellipse(0, 0, r, r * Math.min(1.08, wide ? 1 : p.open), 0, 0, 7);
  c.fillStyle = CREAM;
  c.fill();
  c.clip();
  const w = wide ? 1.15 : 0.95 + 2.5 * p.pupil;
  const px = side * 1.8;
  const py = p.lookY * 1.7;
  c.beginPath();
  c.ellipse(px, py, w, wide ? 1.25 : 3.9, 0, 0, 7);
  c.fillStyle = BLACK;
  c.fill();
  if (w > 1.7) {
    c.beginPath();
    c.arc(px - 0.9, py - 1.6, 0.85, 0, 7);
    c.fillStyle = CREAM;
    c.fill();
  }
  c.restore();
}

export function heart(c: Ctx, x: number, y: number, r: number, colour: string) {
  c.beginPath();
  c.moveTo(x, y + r * 0.95);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.75, y - r * 1.15, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.75, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.95);
  c.fillStyle = colour;
  c.fill();
}

function shades(c: Ctx, look: number, y: number) {
  c.fillStyle = BLACK;
  c.beginPath();
  for (const s of [-1, 1]) c.roundRect(s * 7.4 + look - 6.2, y - 4.6, 12.4, 9.6, [1.5, 1.5, 4.4, 4.4]);
  c.fill();
  c.strokeStyle = CREAM;
  c.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 7.4 + look - 3.2, y + 1.8);
    c.lineTo(s * 7.4 + look - 0.2, y - 2);
    c.moveTo(s * 7.4 + look - 0.2, y + 2.2);
    c.lineTo(s * 7.4 + look + 1.4, y + 0.2);
    c.stroke();
  }
}

function phones(c: Ctx) {
  c.lineWidth = 6.4;
  c.strokeStyle = BLACK;
  c.beginPath();
  c.arc(0, 1.5, 18.6, Math.PI * 1.06, Math.PI * 1.94);
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = CREAM;
  c.stroke();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.roundRect(s * 18.4 - 4.2, -5, 8.4, 14, 3.8);
    c.fillStyle = CREAM;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = BLACK;
    c.stroke();
  }
}

/** `f`: which way the head faces, and so which way the tip hangs. */
function hat(c: Ctx, kind: 'santa' | 'party', t: number, f: number) {
  c.save();
  c.translate(1.5 * f, -11.8);
  c.rotate(0.12 * f);
  c.strokeStyle = BLACK;
  c.lineWidth = 4.6;
  if (kind === 'party') {
    const cone = new Path2D('M-7.5 0L0-19L7.5 0Z');
    c.stroke(cone);
    c.fillStyle = CREAM;
    c.fill(cone);
    c.save();
    c.clip(cone);
    c.fillStyle = RED;
    for (const y of [-4, -11, -18]) c.fillRect(-9, y, 18, 3.4);
    c.restore();
    c.beginPath();
    c.arc(0, -19.5, 2.8, 0, 7);
    c.stroke();
    c.fillStyle = AMBER;
    c.fill();
  } else {
    const w = Math.sin(t * 2.4) * 1.2;
    const cap = new Path2D(`M-9.8 0C-8.6-9 ${-5 + 2 * f}-15.8 ${3 * f}-15.8S8.6-9 9.8 0Z`);
    const tip: [number, number][] = [[2 * f, -12.4], [11 * f + w * 0.5, -13], [14.4 * f + w, -5]];
    line(c, tip, 6.6 + 4.6, BLACK);
    c.lineWidth = 4.6;
    c.stroke(cap);
    line(c, tip, 6.6, RED);
    c.fillStyle = RED;
    c.fill(cap);
    c.lineWidth = 4.6;
    c.strokeStyle = BLACK;
    c.fillStyle = CREAM;
    c.beginPath();
    c.arc(14.4 * f + w, -3.6, 3.6, 0, 7);
    c.stroke();
    c.fill();
    c.beginPath();
    c.roundRect(-12, -2.6, 24, 5.8, 2.9);
    c.stroke();
    c.fill();
  }
  c.restore();
}

export function drawCat(c: Ctx, p: Pose, x: Extras) {
  const f = x.f ?? 1;
  const hf = x.hf ?? f;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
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

  const back = spine(p).map(([bx, by, r]) => [X(bx), by, r] as const);
  const tail = tailOf(p, x.t).map(([tx, ty], i) => [X(tx) + front * Math.sin(i * 0.55) * 3.2, ty] as [number, number]);
  const fat = 7.4 + p.puff * 6.5;
  const leg = ([jx, jy, lx, ly, z, hind]: Leg, grow: number, colour: string) => {
    const x0 = X(jx, z * 0.8);
    const x1 = X(lx, z);
    const y1 = ly - 2.8;
    const dx = x1 - x0;
    const dy = y1 - jy;
    // Knees bend backwards in front and forwards behind, the more the shorter the way down is.
    const bend = Math.max(0, 15 - Math.hypot(dx, dy)) * 0.45 * (hind ? 1 : -1) * f;
    c.beginPath();
    c.moveTo(x0, jy);
    c.quadraticCurveTo(x0 + dx * 0.5 + bend, jy + dy * 0.55, x1 - 0.6 * f, y1);
    c.lineWidth = 6.6 + grow * 2;
    c.strokeStyle = colour;
    c.stroke();
    c.beginPath();
    c.ellipse(x1 + 0.9 * f, y1 + 0.1, 4.6 + grow, 2.9 + grow, 0, 0, 7);
    c.fillStyle = colour;
    c.fill();
  };
  const far: Leg[] = [[p.sx - 1.5, p.sy + 4, p.bx, p.by, -Z, false], [p.hx - 2, p.hy + 3, p.dx, p.dy, -Z, true]];
  const near: Leg[] = [[p.sx + 1, p.sy + 5, p.ax, p.ay, Z, false], [p.hx + 1, p.hy + 4, p.cx, p.cy, Z, true]];
  const body = (grow: number, colour: string) => {
    c.fillStyle = colour;
    for (const [bx, by, r] of back) {
      c.beginPath();
      c.arc(bx, by, r + grow, 0, 7);
      c.fill();
    }
  };
  const drawTail = () => {
    line(c, tail, fat, AMBER);
    c.lineCap = 'butt';
    for (const i of [3, 5, 7]) {
      const [x0, y0] = tail[i];
      const [x1, y1] = tail[i + 1];
      const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
      const u = Math.cos(a) * fat * 0.56;
      const v = Math.sin(a) * fat * 0.56;
      c.beginPath();
      c.moveTo(x0 - u, y0 - v);
      c.lineTo(x0 + u, y0 + v);
      c.lineWidth = 2.6;
      c.strokeStyle = BLACK;
      c.stroke();
    }
    c.lineCap = 'round';
  };
  // The edge of everything first, then everything.
  line(c, tail, fat + E * 2, BLACK);
  for (const l of [...far, ...near]) leg(l, E, BLACK);
  body(E, BLACK);
  // In the shade, unless they're next to the others.
  for (const l of far) leg(l, 0, front > 0.75 ? AMBER : SHADE);
  // Asleep, the tail lies around the front of it.
  const wrapped = p.tail < 120 && p.hy < 0;
  const last = x.away && front > 0.5;
  if (!wrapped && !last) drawTail();
  body(0, AMBER);
  // The record on its hip, out of sight from in front.
  const seen = (Math.abs(f) - 0.4) / 0.6;
  if (seen > 0.05) {
    c.save();
    c.beginPath();
    for (const [bx, by, r] of back) {
      c.moveTo(bx + r, by);
      c.arc(bx, by, r, 0, 7);
    }
    c.clip();
    c.translate(X(p.hx + (1 - seen) * -3), p.hy + 0.4);
    c.scale(seen, 1);
    // It plays along with the music.
    c.rotate(-0.5 + (x.phones ? x.t * 5 : 0));
    c.strokeStyle = BLACK;
    c.lineWidth = 1.5;
    const k = p.hr / 9.8;
    for (const [r, from, to] of [[7, 0.5, 5.2], [4.2, -2.4, 2.4]] as const) {
      c.beginPath();
      c.arc(0, 0, r * k, from, to);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 1.5, 0, 7);
    c.fillStyle = BLACK;
    c.fill();
    c.restore();
  }
  for (const l of near) leg(l, 0, AMBER);
  if (wrapped) {
    line(c, tail, fat + 3.4, BLACK);
    drawTail();
  }
  c.save();
  c.translate(X(p.sx) + p.nx * hf, p.sy + p.ny);
  c.rotate(rad(p.tilt * hf));
  head(c, p, x, hf);
  c.restore();
  if (last) {
    line(c, tail, fat + 3.4, BLACK);
    drawTail();
  }
  // Paws that are up in front of its face.
  if ((p.ay < -16 && p.sy < 0) || p.ay < p.sy - 12) {
    if (p.sy > 0) {
      // Holding on to the edge above: only the paws are in front.
      for (const [grow, colour] of [[E, BLACK], [0, AMBER]] as const) {
        for (const [px, py] of [[p.ax, p.ay], [p.bx, p.by]]) {
          c.beginPath();
          c.ellipse(X(px), py - 1.6, 4.4 + grow, 3.6 + grow, 0, 0, 7);
          c.fillStyle = colour;
          c.fill();
        }
      }
    } else {
      leg(near[0], E, BLACK);
      leg(near[0], 0, AMBER);
    }
  }
  c.restore();
}
