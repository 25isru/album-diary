// How the cat looks. One flat amber shape with a black edge, so it reads on any cover and disappears into the black ground.
// Everything is drawn from the numbers in a Pose, in the cat's own space: it faces right, (0, 0) is where it stands, up is negative.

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
  /** Eyes: open, how far the lid is down and its slant (sly is positive, sorry negative), smiling shut, wide with shock. */
  open: number; lid: number; slant: number; smile: number; shock: number;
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
  open: 1, lid: 0, slant: 0, smile: 0, shock: 0, earL: 0, earR: 0, mouth: 0, blep: 0, turn: 0, squash: 0, sink: 0
};

export type Stance = Partial<Pose>;
export const STANCES = {
  stand: {},
  sit: { hx: -6, hy: -11, hr: 11.4, sx: 3.5, sy: -21.5, sr: 9.2, arch: -1, nx: 3.5, ny: -14.5, ax: 9.5, bx: 4.5, cx: 0.5, dx: -7, tail: 176, curl: 16, wag: 10, beat: 1.6 },
  loaf: { hx: -9, hy: -10.6, hr: 11.2, sx: 6, sy: -10.8, sr: 10.6, arch: 2, nx: 6, ny: -11.5, ax: 13, ay: -1, bx: 9, by: -1, cx: -8, cy: -2, dx: -12, dy: -2, tail: 205, curl: 24, wag: 5, beat: 1 },
  curl: { hx: -8, hy: -11.5, hr: 12, sx: 4, sy: -10.5, sr: 11, arch: 1.5, nx: 7.5, ny: -1.8, tilt: 7, ax: 15, ay: 0, bx: 10, by: 0, cx: 0, cy: 0, dx: -6, dy: -1, tail: 78, curl: -11, wag: 1, beat: 0.6, open: 0, lookY: 0.25, lookX: 0.3 },
  crouch: { hy: -13, sy: -11, hx: -13, sx: 9, arch: 1.5, nx: 11, ny: -7.5, ax: 17, bx: 11, cx: -9, dx: -15, tail: 200, curl: 11, wag: 14, beat: 5, open: 1.14 },
  stretch: { hx: -13, hy: -21, sx: 11, sy: -9.5, sr: 8.6, arch: -5, nx: 7, ny: -8, ax: 31, bx: 26, cx: -12, dx: -17, tail: 262, curl: 9, wag: 3, smile: 1 },
  arch: { hx: -8, hy: -23, sx: 7, sy: -24, arch: 11, nx: 7, ny: -7, ax: 9, bx: 4, cx: -8, dx: -13, tail: 268, curl: 2, wag: 4, beat: 14, puff: 1, earL: 34, earR: 34, lid: 0.2, slant: 0.5, mouth: 0.5 },
  /** By its front paws from the edge it's under: (0, 0) is the edge. */
  hang: { hx: -3, hy: 41, hr: 9.6, sx: 0, sy: 21, sr: 9, arch: 0, nx: 0, ny: -1, lookX: 0, ax: 14.5, ay: 1.5, bx: -14.5, by: 1.5, cx: 3, cy: 56, dx: -8, dy: 54, tail: 96, curl: -7, wag: 16, beat: 4 },
  /** By the scruff of its neck. */
  held: { hx: -2, hy: 37, hr: 9.6, sx: 0, sy: 14, sr: 9, arch: 0, nx: 2, ny: -9, ax: 9, ay: 33, bx: -5, by: 32, cx: 4, cy: 58, dx: -8, dy: 56, tail: 88, curl: 8, wag: 12, beat: 3, earL: 16, earR: 16 },
  flop: { hx: -14, hy: -9.4, hr: 10, sx: 6, sy: -9.4, sr: 9.6, arch: 1, nx: 12, ny: -5, tilt: 16, ax: 27, ay: -1, bx: 17, by: -24, cx: -16, cy: -24, dx: -26, dy: -12, tail: 176, curl: 9, wag: 14, beat: 2.4 },
  leap: { hx: -13, hy: -17, sx: 10, sy: -20, arch: 1, nx: 10, ny: -10, ax: 25, ay: -9, bx: 21, by: -14, cx: -24, cy: -7, dx: -28, dy: -10, tail: 196, curl: 8, wag: 3, beat: 6, open: 1.12, earL: 14, earR: 14 },
  fall: { hx: -11, hy: -20, sx: 9, sy: -20, arch: 5, nx: 9, ny: -11, ax: 20, ay: -5, bx: 14, by: -2, cx: -16, cy: -2, dx: -23, dy: -6, tail: 262, curl: 4, wag: 10, beat: 9, shock: 1, earL: 10, earR: 10 },
  /** On its back legs, paws up in front of it. */
  beg: { hx: -5, hy: -12, hr: 11, sx: 1, sy: -28, sr: 9, arch: 0, nx: 3, ny: -14, ax: 15, ay: -24, bx: 11, by: -20, cx: 1, dx: -7, tail: 182, curl: 12, wag: 8, beat: 3 }
} satisfies Record<string, Stance>;
export type StanceName = keyof typeof STANCES;

const rad = (d: number) => (d * Math.PI) / 180;

export interface Extras {
  /** Seconds, for what moves by itself. */
  t: number;
  hat?: 'santa' | 'party' | null;
  phones?: boolean;
  shades?: boolean;
  /** Nothing below its feet is drawn: it's behind the edge it stands at. */
  behind?: boolean;
  hearts?: boolean;
}

type Ctx = CanvasRenderingContext2D;

/** Where the tail's joints are. */
function tailOf(p: Pose, t: number): [number, number][] {
  const pts: [number, number][] = [[p.hx - p.hr * 0.72, p.hy + p.hr * 0.1]];
  let a = p.tail;
  for (let i = 0; i < 9; i++) {
    a += p.curl * (i > 1 ? 1 : 0.4) + Math.sin(t * p.beat * 2 - i * 0.62) * p.wag * (0.25 + i / 9);
    const [x, y] = pts[i];
    // A tail lies on the floor rather than going through it.
    const ny = y + Math.sin(rad(a)) * 4.3;
    pts.push([x + Math.cos(rad(a)) * 4.3, p.cy <= 0 && p.hy < 0 ? Math.min(-3, ny) : ny]);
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

function leg(c: Ctx, jx: number, jy: number, x: number, y: number, back: boolean, grow: number, colour: string) {
  const py = y - 2.8;
  const dx = x - jx;
  const dy = py - jy;
  // Knees bend backwards in front and forwards behind, the more the shorter the way down is.
  const bend = Math.max(0, 15 - Math.hypot(dx, dy)) * 0.45 * (back ? 1 : -1);
  c.beginPath();
  c.moveTo(jx, jy);
  c.quadraticCurveTo(jx + dx * 0.5 + bend, jy + dy * 0.55, x - 0.6, py);
  c.lineWidth = 6.6 + grow * 2;
  c.strokeStyle = colour;
  c.stroke();
  c.beginPath();
  c.ellipse(x + 0.9, py + 0.1, 4.5 + grow, 2.9 + grow, 0, 0, 7);
  c.fillStyle = colour;
  c.fill();
}

const HEAD = new Path2D('M-16.6 2.4C-17-7.6-9.4-13.4 0-13.4S17-7.6 16.6 2.4C16.2 9.8 8.6 12.8 0 12.8S-16.2 9.8-16.6 2.4Z');
const EAR = new Path2D('M-6 5.5L-1.2-8.4L6.4 3Z');
const EAR_IN = new Path2D('M-2.6 2.6L-0.8-4.4L3 1.6Z');

function head(c: Ctx, p: Pose, x: Extras) {
  const look = p.lookX * 4.4;
  const down = p.lookY * 3;
  const ears = (grow: number, colour: string) => {
    for (const s of [-1, 1]) {
      c.save();
      // The ear on the far side of a turned head comes closer.
      c.translate(s * 10.4 + p.lookX * (s < 0 ? 2.2 : -0.6), -10.8 + down * 0.25);
      c.scale(s, 1);
      c.rotate(rad(s < 0 ? p.earL : p.earR));
      c.lineWidth = 2.4 + grow * 2;
      c.strokeStyle = c.fillStyle = colour;
      c.stroke(EAR);
      c.fill(EAR);
      if (!grow) {
        c.fillStyle = SHADE;
        c.fill(EAR_IN);
      }
      c.restore();
    }
  };
  ears(2.3, BLACK);
  c.lineWidth = 4.6;
  c.strokeStyle = BLACK;
  c.stroke(HEAD);
  ears(0, AMBER);
  c.fillStyle = AMBER;
  c.fill(HEAD);

  // Three marks on its forehead.
  c.lineCap = 'round';
  c.strokeStyle = SHADE;
  c.lineWidth = 2.1;
  for (const [mx, top, end] of [[-4.6, -11.2, -8], [0, -12, -6.8], [4.6, -11.2, -8]] as const) {
    c.beginPath();
    c.moveTo(mx + look * 0.35, top);
    c.lineTo(mx * 0.92 + look * 0.5, end + down * 0.4);
    c.stroke();
  }

  const ex = 6.7;
  const ey = 1.1 + down;
  // Whiskers.
  c.strokeStyle = BLACK;
  c.lineWidth = 0.95;
  for (const s of [-1, 1]) {
    for (const [a, b] of [[4.6, 3.6], [7, 7.6]] as const) {
      c.beginPath();
      c.moveTo(s * 11.6 + look * 0.55, a + down * 0.7);
      c.lineTo(s * 19.4 + look * 0.3, b + down * 0.5 + Math.sin(x.t * 3 + a) * 0.3);
      c.stroke();
    }
  }

  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * ex + look, ey);
    // The far eye is a little narrower on a turned head.
    if (s * p.lookX > 0) c.scale(1 - Math.abs(p.lookX) * 0.16, 1);
    eye(c, p, s, x);
    c.restore();
  }

  const nx = look * 1.18;
  const ny = 5.2 + down * 1.1;
  c.fillStyle = BLACK;
  c.beginPath();
  c.moveTo(nx - 1.9, ny - 0.9);
  c.quadraticCurveTo(nx, ny - 1.7, nx + 1.9, ny - 0.9);
  c.quadraticCurveTo(nx + 1.2, ny + 1.1, nx, ny + 1.3);
  c.quadraticCurveTo(nx - 1.2, ny + 1.1, nx - 1.9, ny - 0.9);
  c.fill();
  if (p.mouth > 0.08) {
    const h = 0.8 + p.mouth * 4.4;
    c.beginPath();
    c.ellipse(nx, ny + 2 + h * 0.7, 1.7 + p.mouth * 2, h, 0, 0, 7);
    c.fillStyle = BLACK;
    c.fill();
    c.save();
    c.clip();
    c.beginPath();
    c.ellipse(nx, ny + 2.6 + h * 1.4, 2.6, h * 0.62, 0, 0, 7);
    c.fillStyle = TONGUE;
    c.fill();
    c.fillStyle = CREAM;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(nx + s * 2.6, ny + 1);
      c.lineTo(nx + s * 1.5, ny + 3.6);
      c.lineTo(nx + s * 0.6, ny + 1);
      c.fill();
    }
    c.restore();
  } else {
    if (p.blep > 0.1) {
      c.beginPath();
      c.ellipse(nx + 0.2, ny + 3.2 + p.blep * 1.6, 1.7, 0.9 + p.blep * 1.9, 0, 0, 7);
      c.fillStyle = TONGUE;
      c.fill();
    }
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(nx - 4, ny + 2.2);
    c.quadraticCurveTo(nx - 2.2, ny + 4.4, nx, ny + 2.3);
    c.quadraticCurveTo(nx + 2.2, ny + 4.4, nx + 4, ny + 2);
    c.stroke();
    // One tooth it can't quite hide.
    if (p.lid > 0.12 && p.slant > 0) {
      c.beginPath();
      c.moveTo(nx + 1.5, ny + 3.4);
      c.lineTo(nx + 2.3, ny + 5.6);
      c.lineTo(nx + 3.2, ny + 3);
      c.fillStyle = CREAM;
      c.fill();
    }
  }
  if (x.shades) shades(c, look, ey);
  if (x.phones) phones(c);
  if (x.hat) hat(c, x.hat, x.t);
}

function eye(c: Ctx, p: Pose, s: number, x: Extras) {
  if (x.hearts) {
    const k = 1 + Math.sin(x.t * 9) * 0.1;
    heart(c, 0, 0, 4.6 * k, RED);
    return;
  }
  c.strokeStyle = BLACK;
  if (p.smile > 0.5 || p.open < 0.16) {
    const up = p.smile > 0.5 ? -1 : 1;
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(-3.3, up < 0 ? 1.2 : 0.2);
    c.quadraticCurveTo(0, up * 3.4 + (up < 0 ? 0 : 0.2), 3.3, up < 0 ? 1.2 : 0.2);
    c.stroke();
    return;
  }
  if (p.shock > 0.4) {
    c.beginPath();
    c.arc(0, -0.4, 4.7, 0, 7);
    c.fillStyle = CREAM;
    c.fill();
    c.lineWidth = 1.3;
    c.stroke();
    c.beginPath();
    c.arc(p.lookX * 1.6, -0.4 + p.lookY * 1.6, 1.35, 0, 7);
    c.fillStyle = BLACK;
    c.fill();
    return;
  }
  const rx = 2.85 * (0.9 + p.open * 0.1);
  const ry = 3.9 * p.open;
  c.save();
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, 7);
  c.fillStyle = BLACK;
  c.fill();
  c.clip();
  c.beginPath();
  c.arc(-0.9 + p.lookX * 0.9, -1.35 * p.open + p.lookY * 0.8 + p.lid * 1.6, 1.05, 0, 7);
  c.fillStyle = CREAM;
  c.fill();
  c.restore();
  if (p.lid > 0.05) {
    // Lids of the same amber, slanting towards the nose when it's up to something.
    const y = -ry + p.lid * ry * 2;
    const d = s * p.slant * 3.4;
    c.beginPath();
    c.moveTo(-4.4, y + d);
    c.lineTo(4.4, y - d);
    c.lineTo(4.4, -6);
    c.lineTo(-4.4, -6);
    c.fillStyle = AMBER;
    c.fill();
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-3.5, y + d * 0.8);
    c.lineTo(3.5, y - d * 0.8);
    c.stroke();
  }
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
  for (const s of [-1, 1]) c.roundRect(s * 6.7 + look - 5.6, y - 3.6, 11.2, 7.4, [1, 1, 3.6, 3.6]);
  c.rect(look - 2, y - 3.4, 4, 2);
  c.rect(-16, y - 3.2, 32, 1.7);
  c.fill();
  c.strokeStyle = CREAM;
  c.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 6.7 + look - 2.8, y + 1.2);
    c.lineTo(s * 6.7 + look - 0.6, y - 1.4);
    c.stroke();
  }
}

function phones(c: Ctx) {
  c.lineWidth = 6;
  c.strokeStyle = BLACK;
  c.beginPath();
  c.arc(0, 0.5, 16.8, Math.PI * 1.04, Math.PI * 1.96);
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = CREAM;
  c.stroke();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.roundRect(s * 16.2 - 4, -4.6, 8, 13, 3.6);
    c.fillStyle = CREAM;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = BLACK;
    c.stroke();
  }
}

function hat(c: Ctx, kind: 'santa' | 'party', t: number) {
  c.save();
  c.translate(1.5, -11.6);
  c.rotate(0.12);
  c.lineJoin = 'round';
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
    const cap = new Path2D(`M-9.5 0C-8-10-3-16.5 4-16.5C9-16.5 13.5-12.5 ${15 + w}-6L${11 + w}-5C9-8.5 8.6-8 9.5 0Z`);
    c.stroke(cap);
    c.fillStyle = RED;
    c.fill(cap);
    c.beginPath();
    c.arc(13.2 + w, -4, 3.3, 0, 7);
    c.stroke();
    c.fillStyle = CREAM;
    c.fill();
    c.beginPath();
    c.roundRect(-11.5, -2.6, 23, 5.6, 2.8);
    c.stroke();
    c.fill();
  }
  c.restore();
}

export function drawCat(c: Ctx, p: Pose, x: Extras) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (x.behind) {
    c.beginPath();
    c.rect(-200, -300, 400, 300);
    c.clip();
  }
  c.translate(0, p.sink);
  // Turning and squashing happen around the middle of the body, squashing towards the floor.
  if (p.squash) c.scale(1 + p.squash * 0.55, 1 - p.squash);
  if (p.turn) {
    // Hanging, it swings from where it's held.
    const my = p.hy > 0 ? 0 : (p.hy + p.sy) / 2;
    c.translate(0, my);
    c.rotate(rad(p.turn));
    c.translate(0, -my);
  }
  const back = spine(p);
  const tail = tailOf(p, x.t);
  const fat = 6.4 + p.puff * 6.5;
  const far: [number, number, number, number, boolean][] = [[p.sx - 1.5, p.sy + 4, p.bx, p.by, false], [p.hx - 2, p.hy + 3, p.dx, p.dy, true]];
  const near: [number, number, number, number, boolean][] = [[p.sx + 1, p.sy + 5, p.ax, p.ay, false], [p.hx + 1, p.hy + 4, p.cx, p.cy, true]];
  const E = 2.3;
  const body = (grow: number, colour: string) => {
    c.fillStyle = colour;
    for (const [bx, by, r] of back) {
      c.beginPath();
      c.arc(bx, by, r + grow, 0, 7);
      c.fill();
    }
  };
  // The edge of everything first, then everything.
  line(c, tail, fat + E * 2, BLACK);
  for (const l of [...far, ...near]) leg(c, ...l, E, BLACK);
  body(E, BLACK);
  for (const l of far) leg(c, ...l, 0, SHADE);
  // Asleep, it lies around the front of it.
  const wrapped = p.tail < 120 && p.hy < 0;
  const drawTail = () => {
    line(c, tail, fat, AMBER);
    line(c, tail.slice(-3), fat, SHADE);
  };
  if (!wrapped) drawTail();
  body(0, AMBER);
  // Marks across its back.
  c.save();
  c.beginPath();
  for (const [bx, by, r] of back) {
    c.moveTo(bx + r, by);
    c.arc(bx, by, r, 0, 7);
  }
  c.clip();
  c.strokeStyle = SHADE;
  c.lineWidth = 2.5;
  for (const k of [0.16, 0.42, 0.68]) {
    const [bx, by, r] = back[Math.round(k * (back.length - 1))];
    const [qx, qy] = back[Math.min(back.length - 1, Math.round(k * (back.length - 1)) + 1)];
    const a = Math.atan2(qy - by, qx - bx) - Math.PI / 2;
    c.beginPath();
    c.moveTo(bx + Math.cos(a) * r, by + Math.sin(a) * r);
    c.lineTo(bx + Math.cos(a) * r * 0.42, by + Math.sin(a) * r * 0.42);
    c.stroke();
  }
  c.restore();
  for (const l of near) leg(c, ...l, 0, AMBER);
  // Sitting, its haunch.
  if (p.hy > -13.5 && p.sy < -18) {
    c.lineWidth = 1.3;
    c.strokeStyle = SHADE;
    c.beginPath();
    c.arc(p.hx + 0.5, p.hy + 2.4, p.hr * 0.72, -1.15, 0.75);
    c.stroke();
  }
  if (wrapped) {
    line(c, tail.slice(2), fat + 2.4, SHADE);
    drawTail();
  }
  c.save();
  c.translate(p.sx + p.nx, p.sy + p.ny);
  c.rotate(rad(p.tilt));
  head(c, p, x);
  c.restore();
  // Paws that are up in front of its face.
  if ((p.ay < -16 && p.sy < 0) || p.ay < p.sy - 12) {
    if (p.sy > 0) {
      // Holding on to the edge above: only the paws are in front.
      for (const [grow, colour] of [[E, BLACK], [0, AMBER]] as const) {
        for (const [px, py] of [[p.ax, p.ay], [p.bx, p.by]]) {
          c.beginPath();
          c.ellipse(px, py - 1.6, 4.4 + grow, 3.6 + grow, 0, 0, 7);
          c.fillStyle = colour;
          c.fill();
        }
      }
    } else {
      leg(c, ...near[0], E, BLACK);
      leg(c, ...near[0], 0, AMBER);
    }
  }
  c.restore();
}
