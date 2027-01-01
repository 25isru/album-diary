import type { StickerName } from '../data/stickers';
import { buildAt } from './ages';
import { drawBowl } from './dish';
import { AMBER, drawCat, RED, STAND, STANCES, type Extras, type Pose, type StanceName } from './draw';
import { BLACK, CREAM, heart, Pen, rad, ring, type Ctx, type V } from './pen';

// The stickers in Messages: all of her, doing something, over and over. In half of them it's to an album. She's drawn by the
// same hand as everywhere else, and grown, like in the reactions, so one means the same all year.

/** The room one has, `(0, 0)` in the middle of the floor. */
export const STICKER_W = 120;
export const STICKER_H = 104;
const FLOOR = 96;
const GROWN_UP = buildAt(365);

/** The album's picture, and its colour until that's here. */
export interface Art { img: HTMLImageElement | null; colour: string }

const swing = (t: number, every: number, from = 0) => Math.sin((t / every + from) * Math.PI * 2);
/** Goes round and round from 0 to 1, starting at `from`. */
const loop = (t: number, every: number, from = 0) => (((t / every + from) % 1) + 1) % 1;
const clamp = (k: number) => Math.min(1, Math.max(0, k));
const ease = (k: number) => clamp(k) ** 2 * (3 - 2 * clamp(k));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const pose = (name: StanceName, p: Partial<Pose> = {}): Pose => ({ ...STAND, ...STANCES[name], ...p });

/** Her, standing at `x`, `y`. */
function her(c: Ctx, t: number, x: number, y: number, z: number, p: Pose, how: Pick<Extras, 'f' | 'hf' | 'away' | 'on'>) {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  drawCat(c, p, { t, f: 1, size: z, build: GROWN_UP, ...how });
  c.restore();
}
/** A cover standing with the middle of its bottom edge at `x`, `y`, and turned around that. `on`: what she did to it. */
function cover(c: Ctx, { img, colour }: Art, x: number, y: number, s: number, turn = 0, on?: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(rad(turn));
  c.fillStyle = BLACK;
  c.fillRect(-s / 2 - 2, -s - 2, s + 4, s + 4);
  c.fillStyle = colour;
  c.fillRect(-s / 2, -s, s, s);
  if (img?.complete && img.naturalWidth) c.drawImage(img, -s / 2, -s, s, s);
  on?.();
  c.restore();
}
/** One of her paws, over an edge. */
function paw(c: Ctx, t: number, x: number, y: number, seed: number) {
  c.save();
  c.translate(x, y);
  c.scale(1.1, 1.1);
  const pen = new Pen(c, t, AMBER, 1.3);
  pen.seed = seed;
  pen.shape([[-5.4, -5], [5, -5.4], [5.4, 4.6], [-5, 5]], BLACK);
  pen.line([[-3.8, 2.8], [-4.2, -2.4], [-1.2, -4], [3, -3.7], [4, 0.4], [3.2, 3]], { gaps: [[0.84, 0.9]] });
  for (const q of [-1.2, 1.3]) pen.tick(q, -0.4, 0.2, 2.6, 1);
  pen.done();
  c.restore();
}
function inkOf(c: Ctx, t: number, seed: number, colour = CREAM, w = 1.6) {
  const pen = new Pen(c, t, colour, w);
  pen.seed = seed;
  return pen;
}
/** Her breath, going up in letters. */
function snores(c: Ctx, t: number, x: number, y: number) {
  for (const from of [0, 0.5]) {
    const k = loop(t, 2.8, from);
    const s = (5 + k * 6) / 2;
    const [a, b] = [x + k * 12 + Math.sin(k * 6) * 1.6, y - k * 20];
    c.globalAlpha = Math.min(1, k * 6, (1 - k) * 4);
    inkOf(c, t, 700 + from * 20).line([[a - s, b - s], [a + s, b - s], [a - s, b + s], [a + s, b + s]], { w: 2, curve: false, shake: 0.4, over: 0 });
    c.globalAlpha = 1;
  }
}
/** A note on its way up, or two tied together. */
function note(c: Ctx, t: number, x: number, y: number, k: number, two: boolean, seed: number) {
  const pen = inkOf(c, t, seed);
  const [a, b] = [x + Math.sin(k * 7) * 2.4, y - k * 22];
  c.globalAlpha = Math.min(1, k * 6, (1 - k) * 3.5);
  const head = (u: number, v: number, top: number) => {
    pen.cut(ring(u, v, 2.9, 2.2, 8), CREAM, { edge: 1.2 });
    pen.wire([[u + 2.5, v], [u + 2.7, top]], 1.5, CREAM, { shake: 0.2 });
  };
  head(a, b, b - 10);
  if (two) {
    head(a + 8.4, b - 1.4, b - 11.6);
    pen.wire([[a + 2.6, b - 10], [a + 11.2, b - 11.6]], 2.6, CREAM, { shake: 0.2 });
  } else pen.wire([[a + 2.7, b - 10], [a + 6.6, b - 7]], 2, CREAM, { shake: 0.2 });
  c.globalAlpha = 1;
}

/** `still`: when it says best what it is. In the list you pick from it begins there, or `from` where that's halfway a story. */
const DRAWN: Record<StickerName, { still: number; from?: number; draw: (c: Ctx, t: number, art: Art) => void }> = {
  hug: { still: 0.6, draw: (c, t, art) => {
    const k = swing(t, 2.2);
    const s = 41;
    her(c, t, 0, -7 + k * 0.5, 1.16, pose('beg', { smile: 1, tilt: 10 + k * 3, earL: 12, earR: 12, ax: 4, ay: -10, bx: 4, by: -10, tail: 176, curl: 15, wag: 12 }), { f: 0.16, hf: 0.1 });
    cover(c, art, 1, 0, s, k * 1.6);
    paw(c, t, -14 + k * 0.6, -s - 0.5 - k * 0.4, 610);
    paw(c, t, 15 + k * 0.6, -s + k * 0.6, 620);
    for (const from of [0, 0.5]) {
      const q = loop(t, 2.4, from);
      c.globalAlpha = Math.min(1, q * 6, (1 - q) * 3.5);
      heart(c, (from ? -33 : 35) + Math.sin(q * 6) * 2, -58 - q * 20, 3.2 + q * 2.6, RED, 1.4, t);
      c.globalAlpha = 1;
    }
  } },
  // Three taps towards the edge, looking at you in between. Then she looks where it went.
  push: { still: 2.02, from: 0.3, draw: (c, t, art) => {
    const T = loop(t, 3.6) * 3.6;
    const s = 30;
    const edge = 19;
    const taps = [0.7, 1.25, 1.8];
    const by = [7, 7, 9].reduce((x, d, i) => x + d * ease((T - taps[i]) / 0.12), 0);
    const tap = Math.max(0, ...taps.map((at) => (T > at - 0.14 && T < at + 0.3 ? Math.sin(((T - at + 0.14) / 0.44) * Math.PI) : 0)));
    const off = Math.max(0, T - 1.84);
    const after = T > 2.5;
    const atYou = T < 0.55 || (T > 0.98 && T < 1.15) || (T > 1.5 && T < 1.7);
    if (off < 1) {
      c.save();
      c.translate(edge, off > 0.34 ? (off - 0.34) ** 2 * 420 : 0);
      c.rotate(rad(Math.min(104, off * off * 330 + off * 50)));
      cover(c, art, by - 7 - edge + s / 2, 0, s);
      c.restore();
    }
    c.fillStyle = BLACK;
    c.fillRect(-STICKER_W, 1, STICKER_W + edge - 1, 30);
    inkOf(c, t, 800, CREAM, 1.9).line([[-56, 0], [-10, 0.5], [edge, 0], [edge + 0.4, 8]], { shake: 0.5, curve: false });
    const look: Partial<Pose> = after ? { ax: 13, ay: 0, lookX: 0.7, lookY: 0.7, lid: 0.2, pupil: 0.9, tilt: 10, nx: 9 } : { ax: 13 + tap * 9 + by * 0.62, ay: -9 - tap * 4, lookX: atYou ? -0.35 : 0.6, lid: 0.5, pupil: 0.35, tilt: -4, nx: 4 };
    her(c, t, -27, 0, 1.04, pose('sit', { tail: 205, curl: 24, wag: 12, beat: 2.4, earR: 8, ...look }), { hf: after ? 1 : 0.55 });
  } },
  sleep: { still: 1.9, draw: (c, t, art) => {
    const k = swing(t, 2.8);
    const s = 48;
    cover(c, art, 0, 0, s);
    her(c, t, 0, 1 - s, 1.06, pose('loaf', { squash: k * 0.03, hx: -12, nx: 8, ny: -5, tilt: 12 + k * 1.5, open: 0, tail: 96, curl: -7, wag: 2, earL: 14, earR: 6, lookY: 0.2 }), { hf: 0.7 });
    snores(c, t, 32, -70);
  } },
  eat: { still: 2.28, draw: (c, t, art) => {
    const T = loop(t, 4.2) * 4.2;
    const bites: V[] = [[-22, -44], [-23, -31], [-11, -45], [-13, -33], [-22, -19]];
    const at = (i: number) => 0.5 + i * 0.62;
    const n = T > 3.9 ? 0 : bites.filter((_, i) => T > at(i)).length;
    const snap = Math.max(0, ...bites.map((_, i) => 1 - Math.abs(T - at(i) + 0.02) / 0.15));
    const chew = n && T < 3.7 && snap < 0.1 ? Math.abs(Math.sin(T * 15)) : 0;
    cover(c, art, 28, 0, 46, 4, () => bites.slice(0, n).forEach(([x, y], i) => {
      const edge = Array.from({ length: 11 }, (_, q): V => {
        const a = (q / 11) * Math.PI * 2 + i;
        const r = q % 2 ? 9.6 : 8;
        return [x + Math.cos(a) * r, y + Math.sin(a) * r];
      });
      inkOf(c, t, 640 + i * 9).cut(edge, BLACK, { edge: 0.6, curve: true, shake: 0.5 });
    }));
    her(c, t, -20, 0, 1.1, pose('sit', { nx: 7 + snap * 7, ny: -13 + snap * 2, mouth: snap > 0.1 ? 1.3 * snap : chew * 0.45, smile: n && snap < 0.1 ? 1 : 0, pupil: 1, tilt: 4 + snap * 7 + chew * 3, ax: 25, ay: -13, bx: 21, by: -4, lookX: 0.6, tail: 203, curl: 21, wag: 11, beat: 3 }), { hf: 0.86 });
    const k = n ? (T - at(n - 1)) / 0.6 : 1;
    if (k < 1) for (let i = 0; i < 5; i++) {
      const [x, y] = [4 + i * 3.4 + k * (i - 2) * 6, -40 - Math.sin(k * 2.6) * 9 + k * k * 34];
      inkOf(c, t, 660 + i).cut([[x - 2, y - 1.6], [x + 2.2, y - 1.2], [x + 0.8, y + 2.2]], CREAM, { edge: 1 });
    }
  } },
  shred: { still: 1.5, draw: (c, t, art) => {
    const a = swing(t, 0.34);
    const n = Math.min(4, Math.floor((loop(t, 2.6) * 2.6 + 0.2) / 0.36));
    cover(c, art, 29, 0, 50, 3 + a * 1.4, () => [[-16, -44, 25], [3, -37, 23], [-15, -22, 15], [12, -47, 18]].slice(0, n).forEach(([x, y, l], i) => {
      const pen = inkOf(c, t, 640 + i * 12, BLACK, 2);
      for (const q of [0, 1, 2]) pen.line([[x + q * 5.4 + 4, y + q * 1.5], [x + q * 5.4 + 1, y + l * 0.5 + q], [x + q * 5.4 - 3.4, y + l]], { w: 2.5 - Math.abs(q - 1) * 0.5, over: 0, shake: 0.4 });
    }));
    her(c, t, -20, 0, 1.06, pose('beg', { lid: 0.42, slant: 1, mouth: 1.1, earL: 38, earR: 38, pupil: 0.2, tilt: a * 3, ax: 23 + a * 3, ay: -28 - a * 10, bx: 22 - a * 3, by: -27 + a * 10, tail: 214, curl: 20, wag: 10, beat: 9, puff: 0.5, nx: 4 }), { hf: 0.86 });
    // What's left of it.
    for (let i = 0; i < 5; i++) {
      const k = loop(t, 0.75, i * 0.21);
      const [x, y] = [10 + i * 5 + k * (i % 2 ? 20 : -12), -44 - Math.sin(k * 2.4) * 18 + k * k * 42];
      c.globalAlpha = Math.min(1, (1 - k) * 2);
      inkOf(c, t, 680 + i * 3).cut([[x - 3, y - 1], [x + 2.6, y - 2.6], [x + 3, y + 0.4], [x - 2, y + 2]], CREAM, { edge: 1 });
      c.globalAlpha = 1;
    }
  } },
  show: { still: 0.28, draw: (c, t, art) => {
    const k = Math.abs(swing(t, 1.1));
    const low = 43 + k * 4;
    c.save();
    c.translate(20, 0);
    c.rotate(swing(t, 2.2) * 0.05);
    inkOf(c, t, 859, BLACK, 1.5).wire([[-3, -18], [-1, -low * 0.6], [0, -low - 10]], 3.2, '#c9a06a', { shake: 0.3 });
    cover(c, art, 0, -low, 44, 2);
    c.restore();
    her(c, t, -14, 0, 1.04, pose('beg', { mouth: 0.8, open: 1.12, pupil: 1, squash: 0.05 - k * 0.09, earL: 8, earR: 8, ax: 27, ay: -26 - k * 2, bx: 24, by: -33 - k * 2, nx: 1, ny: -13, lookX: 0.1, tail: 190, curl: 20, tilt: -5 }), { hf: 0.5 });
  } },
  // Comes up behind it, looks left and right, and is gone again.
  peek: { still: 1.5, draw: (c, t, art) => {
    const T = loop(t, 4) * 4;
    const s = 50;
    const up = ease((T - 0.3) / 0.5) * (1 - ease((T - 2.9) / 0.16));
    const look = T > 1.2 && T < 1.9 ? -1 : T > 1.9 && T < 2.6 ? 1 : 0;
    c.save();
    c.beginPath();
    c.rect(-STICKER_W, -STICKER_H, STICKER_W * 2, STICKER_H - s + 1);
    c.clip();
    her(c, t, 0, mix(8, -22, up), 1.06, pose('beg', { open: 1.3, pupil: 0, shock: 0.6, earL: 24 - up * 8, earR: 24 - up * 8, tilt: look * 4, ax: 4, ay: -6, bx: 4, by: -6 }), { f: 0.1, hf: 0.02 + look * 0.5 });
    c.restore();
    cover(c, art, 0, 0, s);
    for (const side of [-1, 1]) paw(c, t, side * 18, 2.5 - s - up * 3, 615 + side * 5);
  } },
  listen: { still: 0.3, draw: (c, t, art) => {
    const b = Math.abs(swing(t, 1.2));
    cover(c, art, 30, 0, 42, 4);
    her(c, t, -15, 0, 1.13, pose('sit', { smile: 1, tilt: 8 * swing(t, 2.4), ny: -14.5 + b * 2.6, squash: b * 0.03, tail: 198, wag: 13, beat: 2.6 }), { f: 0.7, hf: 0.35, on: ['phones'] });
    note(c, t, -49, -52, loop(t, 2.4), false, 720);
    note(c, t, 8, -59, loop(t, 2.4, 0.5), true, 740);
  } },
  // Looks at you, looks at it, and taps it.
  hungry: { still: 0.5, draw: (c, t) => {
    const T = loop(t, 3.4) * 3.4;
    const down = T > 1.7 && T < 2.6;
    const tap = T > 2.7 ? Math.abs(Math.sin((T - 2.7) * 13)) : 0;
    her(c, t, -21, 0, 1.12, pose('sit', { pupil: 1, open: 1.14, lid: 0.08, slant: -0.9, lookX: down ? 0.8 : 0, lookY: down ? 0.9 : 0, tilt: down ? 9 : -7, nx: down ? 7 : 4, ax: 13 + tap * 8, ay: -tap * 11, tail: 196, curl: 24, wag: 6, beat: 1.2 }), { f: 0.9, hf: down ? 0.9 : 0.28 });
    c.save();
    c.translate(31 + tap * 0.8, 0);
    c.scale(0.54, 0.54);
    drawBowl(c, t, [null, null]);
    c.restore();
  } },
  hi: { still: 0.16, draw: (c, t) => {
    const k = swing(t, 0.62);
    her(c, t, -8, 0, 1.36, pose('sit', { smile: 1, mouth: 0.5, tilt: -8 + k * 2, ax: 25 + k * 5, ay: -39 + Math.abs(k) * 3, tail: 190, curl: 22, wag: 14, beat: 3, nx: 1 }), { hf: 0.3 });
  } },
  laugh: { still: 0.1, draw: (c, t) => {
    const k = swing(t, 0.34);
    const hit = Math.max(0, swing(t, 0.68));
    her(c, t, -6, 0, 1.36, pose('crouch', { smile: 1, mouth: 1.1 + k * 0.25, tilt: 15 + k * 5, hx: -14, hy: -17, sx: 5, sy: -12, nx: 8, ny: -13 - Math.abs(k) * 2.4, ax: 27, ay: -hit * 17, bx: 8, by: 0, cx: -12, dx: -18, tail: 212, curl: 19, wag: 16, beat: 5, earL: 16, earR: 16, squash: Math.abs(k) * 0.03 }), { hf: 0.3 });
    for (const s of [0, 1]) {
      const q = loop(t, 0.9, s * 0.5);
      const [x, y] = [s ? 34 + q * 14 : -22 - q * 12, -40 - Math.sin(q * 2.5) * 14 + q * 12];
      inkOf(c, t, 700 + s).cut([[x - 1, y - 5], [x + 2.8, y], [x, y + 3.2], [x - 3, y + 0.4]], CREAM, { edge: 1.2, curve: true });
    }
    if (hit > 0 && hit < 0.3) for (const a of [-20, 20]) inkOf(c, t, 712 + a).line([[35 + a * 0.5, -6], [37 + a * 0.75, -11]], { w: 2, over: 0 });
  } },
  cry: { still: 0.4, draw: (c, t) => {
    const sob = Math.max(0, swing(t, 1.5));
    const z = 1.3;
    inkOf(c, t, 730).cut(ring(0, 1, 43 * (1 + 0.03 * swing(t, 3)), 5.4, 16), CREAM, { edge: 1.4, curve: true, shake: 0.8 });
    her(c, t, 0, 0, z, pose('sit', { lid: 0.42, slant: -1, lookY: 0.6, lookX: 0, pupil: 1, mouth: 0.5 + sob * 0.5, earL: 34, earR: 34, tilt: 3, ny: -14.5 + sob * 2, squash: sob * 0.03 }), { f: 0.12, hf: 0.02 });
    const y = (-36 + sob * 2) * z;
    for (const s of [-1, 1]) for (const [colour, w] of [[BLACK, 5.6], [CREAM, 3]] as const) inkOf(c, t, 740 + s * 4, colour).line([[s * 11, y + 6], [s * 15, y + 16], [s * 19 + swing(t, 0.5), y + 30], [s * 21, -2]], { w, over: 0, shake: 0.6 });
  } },
  sulk: { still: 2.1, draw: (c, t) => {
    const T = loop(t, 4.4) * 4.4;
    const back = ease((T - 1.9) / 0.14) * (1 - ease((T - 2.9) / 0.14));
    const thump = Math.max(0, swing(t, 0.9));
    her(c, t, 0, 0, 1.34, pose('sit', { lid: 0.45, slant: 0.7, pout: 1, earL: 24, earR: 24, lookX: 0.2, tail: 178 + thump * 24, curl: 9 - thump * 4, wag: 0, squash: 0.02 }), { f: 0, hf: back > 0.3 ? 0.86 : 0, away: true });
  } },
  dance: { still: 0.16, draw: (c, t) => {
    const beat = Math.floor(t / 0.26);
    const to = beat % 2 ? 1 : -1;
    const q = mix(-to, to, ease(((t / 0.26) % 1) * 2.2));
    const arms: Partial<Pose> = Math.floor(beat / 8) % 2 ? { ax: 24, ay: -36 + q * 7, bx: -8, by: -37 - q * 7, squash: q * 0.06, tilt: 6 * q } : { nx: 2 + 3 * q, tilt: 12 * q, ax: 23 + 4 * q, ay: -24 - 11 * q, bx: 15 - 4 * q, by: -12 + 9 * q, hx: -5 - 3.4 * q };
    her(c, t, -5 + q * 4, -(1 - Math.abs(q)) * 5, 1.25, pose('beg', { smile: 1, mouth: 0.5, tail: 200, curl: 18, ...arms }), { hf: 0.3 * q + 0.15 });
    note(c, t, -50, -48, loop(t, 1.9), true, 720);
    note(c, t, 42, -56, loop(t, 1.9, 0.5), false, 740);
  } },
  run: { still: 0.07, draw: (c, t) => {
    const g = loop(t, 0.42) * Math.PI * 2;
    const q = (Math.cos(g) + 1) / 2;
    const long = pose('leap', { open: 1.12, pupil: 1, mouth: 0.5, smile: 0 });
    const short = pose('crouch', { hx: -9, hy: -18, sx: 7, sy: -18, arch: 7, ax: 1, ay: -2, bx: -3, by: -4, cx: 9, cy: -3, dx: 4, dy: -1, nx: 11, ny: -9, tail: 196, curl: 5, open: 1.12, pupil: 1, mouth: 0.5 });
    const p = { ...long };
    for (const n of Object.keys(long) as (keyof Pose)[]) p[n] = mix(short[n], long[n], q);
    // The floor goes by.
    [-8, -46, -28, -60, -17].forEach((y, i) => {
      const x = mix(52, -66, loop(t, 0.5, i * 0.37));
      inkOf(c, t, 760 + i).line([[x, y], [x - 15 - (i % 2) * 7, y + 0.5]], { w: 1.9, over: 0 });
    });
    her(c, t, 0, -Math.sin(g) * 3 - 4, 1.1, { ...p, earL: 22, earR: 22, tail: p.tail + 8, curl: 14 }, {});
    for (const from of [0, 0.5]) {
      const k = loop(t, 0.42, from);
      c.globalAlpha = 1 - k;
      inkOf(c, t, 780 + from * 8).line(ring(-37 - k * 13, -3 - k * 4, 2 + k * 3.4, 1.6 + k * 2.6, 8).slice(0, 7), { w: 1.6 });
      c.globalAlpha = 1;
    }
  } },
  spook: { still: 0.12, draw: (c, t) => {
    const T = loop(t, 1.9) * 1.9;
    const jump = T < 0.5 ? Math.sin((T / 0.5) * Math.PI) : 0;
    her(c, t, -4 + swing(t, 0.09) * 0.6, -jump * 8, 1.1, pose('arch', { tail: 236, curl: 12, shock: 1, open: 1.34, pupil: 0, mouth: 1, lid: 0, puff: 1, squash: T > 0.5 && T < 0.62 ? 0.14 : -jump * 0.06 }), { hf: 0.5 });
    for (const [a, l] of [[-96, 9], [-66, 10], [-38, 10], [-12, 9]]) {
      const r = 39 + jump * 3;
      const [x, y] = [Math.cos(rad(a)), Math.sin(rad(a)) * 0.9];
      inkOf(c, t, 790 + a).line([[5 + x * r, -38 + y * r - jump * 5], [5 + x * (r + l), -38 + y * (r + l) - jump * 5]], { w: 2.3, over: 0 });
    }
  } }
};

/** One the app doesn't know yet is her saying hello. */
const of = (name: string) => DRAWN[name as StickerName] ?? DRAWN.hi;
export const stillOf = (name: string) => of(name).still;
export const startOf = (name: string) => of(name).from ?? of(name).still;
/** Draws one, `w` wide, on a canvas that's as high as `STICKER_H` asks for. */
export function drawSticker(c: Ctx, name: string, w: number, t: number, art: Art) {
  const z = w / STICKER_W;
  c.save();
  c.clearRect(0, 0, w, (w * STICKER_H) / STICKER_W);
  c.scale(z, z);
  c.beginPath();
  c.rect(0, 0, STICKER_W, STICKER_H);
  c.clip();
  c.translate(STICKER_W / 2, FLOOR);
  c.lineCap = c.lineJoin = 'round';
  of(name).draw(c, t, art);
  c.restore();
}
