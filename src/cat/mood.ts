import { axis, bySize, LAST, wordAt } from '../data/mood';
import type { Mood } from '../data/types';
import { ageOn, buildAt } from './ages';
import { built, drawCat, STAND, STANCES, type Build, type Pose } from './draw';

// Her face for every mood there is (the words are in src/data/mood.ts). It goes from one to the next without a jump.

const smooth = (k: number) => k * k * (3 - 2 * k);
const FACES: Partial<Pose>[][] = [
  [
    { open: 0, tilt: 8, lookY: 0.1, earL: 5, earR: 5 },
    { smile: 1, tilt: 11 },
    { smile: 1, mouth: 0.34, tilt: -7 },
    { open: 1.12, pupil: 1, mouth: 0.55, tilt: -5, earL: -5, earR: -5 },
    { open: 1.28, pupil: 1, mouth: 1, tilt: 10, earL: -8, earR: -8 }
  ],
  [
    { lid: 0.5, slant: -0.25, lookX: 0.5, lookY: -0.8, tilt: -11 },
    { pupil: 1, lid: 0.14, slant: -0.4, lookX: 0.2, lookY: 0.2, tilt: 12 },
    { open: 1.08, pupil: 0.9, blep: 1, tilt: 9, earL: -4 },
    { lid: 0.3, slant: 0.5, lookX: 0.7, lookY: -0.2, tilt: -10 },
    { open: 1.3, pupil: 0, blep: 1, tilt: -14, earL: 22, earR: -6 }
  ],
  [
    { lid: 0.58, slant: 0, lookX: -0.9, lookY: 0.15, tilt: -7, earL: 15, earR: 15 },
    { lid: 0.42, slant: -0.08, lookX: 0.3, tilt: 7 },
    { lid: 0.38, slant: 0.3, lookX: 0.5, tilt: 3 },
    { open: 1.06, pupil: 0.2, lid: 0.12, slant: 0.35, lookX: -0.8, tilt: 6, earL: 14 },
    { open: 1.34, pupil: 0, mouth: 0.75, slant: -0.3, tilt: -9, earL: 14, earR: 28 }
  ],
  [
    { pupil: 1, lid: 0.3, slant: -0.7, lookX: -0.7, lookY: 0.4, tilt: 7, earL: 18, earR: 18 },
    { lid: 0.34, slant: -0.45, lookX: 0.8, lookY: -0.5, tilt: -9, earL: 11, earR: 6 },
    { open: 1.12, pupil: 0, lid: 0.12, slant: -0.5, lookX: -0.8, earL: 24, earR: 12 },
    { open: 1.08, pupil: 0, lid: 0.2, slant: 0.5, lookX: 0.5, pout: 1, earL: 26, earR: 26 },
    { pupil: 0, lid: 0.32, slant: 0.85, mouth: 0.45, tilt: -8, earL: 27, earR: 20 }
  ],
  [
    { lid: 0.44, slant: -0.95, lookY: 0.8, earL: 30, earR: 30, tilt: -6 },
    { lid: 0.52, slant: -0.5, lookX: -0.2, lookY: 0.6, pout: 1, earL: 23, earR: 23, tilt: 3 },
    { open: 1.32, pupil: 0, lookX: 0, lookY: 0, tilt: 17 },
    { pupil: 0, lid: 0.5, slant: 0.9, lookX: 0.2, tilt: -3, earL: 30, earR: 30 },
    { lid: 0.42, slant: 1, mouth: 0.95, earL: 34, earR: 34, tilt: 3 }
  ]
];
/** Awake, and nothing in particular. */
export const NEUTRAL: Pose = { ...STAND, ...STANCES.sit, nx: 0, tilt: 0, tail: 176, curl: 0, wag: 0 } as Pose;
const at = (r: number, c: number): Pose => ({ ...NEUTRAL, ...FACES[r][c] });
const mixed = (p: Pose, q: Pose, k: number) => { const out = { ...p }; for (const n of Object.keys(p) as (keyof Pose)[]) out[n] = p[n] * (1 - k) + q[n] * k; return out; };
const whole = (out: Pose) => {
  // Her eyes close on the way to a smile, and open again on the way out of it.
  if (out.smile > 0.5) out.smile = 1;
  else { out.open *= 1 - out.smile * 1.6; out.smile = 0; }
  // Shut, or open far enough to look out of.
  out.open = out.open < 0.5 ? 0 : Math.max(0.78, out.open);
  if (out.blep < 0.5) out.blep = 0;
  return out;
};
/** Any mood there is: `x` calm to loud, `y` bright to dark, both 0 to 1. With a `t` it's alive: when she's bored, she yawns. */
export function faceAt(x: number, y: number, t?: number): Pose {
  const [u, v] = [axis(x), axis(y)];
  const [c, r] = [Math.min(LAST - 1, Math.floor(u)), Math.min(LAST - 1, Math.floor(v))];
  const [a, b] = [smooth(u - c), smooth(v - r)];
  const out = whole(mixed(mixed(at(r, c), at(r, c + 1), a), mixed(at(r + 1, c), at(r + 1, c + 1), a), b));
  if (t !== undefined && wordAt(x, y) === 'Bored') {
    const k = (t % 4.4) / 1.5;
    if (k < 1) { const wide = Math.sin(k * Math.PI); out.mouth = Math.max(0, wide * 1.35 - 0.2); if (wide > 0.45) out.open = 0; out.tilt += wide * 9; out.ny = NEUTRAL.ny - wide * 2; }
  }
  return out;
}
/** All of it in one face: mostly the one, and every so often one of the others comes through, for as long as it's much of the album. */
const ROUND = 7;
export function faceNow(mood: readonly Mood[], t: number): Pose {
  const by = bySize(mood);
  if (by.length < 2) return by.length ? faceAt(by[0].x, by[0].y, t) : NEUTRAL;
  const all = by.reduce((n, m) => n + m.share, 0);
  let k = t % ROUND;
  for (const [i, m] of by.entries()) {
    const long = (m.share / all) * ROUND;
    if (k < long) {
      const was = by[(i + by.length - 1) % by.length];
      const here = faceAt(m.x, m.y, k);
      return k < 0.22 ? whole(mixed(faceAt(was.x, was.y), here, smooth(k / 0.22))) : here;
    }
    k -= long;
  }
  return faceAt(by[0].x, by[0].y);
}

/** Only her head, `(0, 0)` in the middle of it. */
export function mug(c: CanvasRenderingContext2D, x: number, y: number, z: number, p: Pose, t: number, build: Build, line?: string) {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  const b = { ...build, head: 1, size: 1 };
  // Up from where her shoulders would be: a small one holds it lower.
  const on = built(NEUTRAL, b);
  c.translate(-on.sx, -on.sy - on.ny);
  drawCat(c, p, { t, size: z, build: b, mug: true, ink: line });
  c.restore();
}
/** The youngest that has a face to pull: before that her eyes are shut and her ears are folded. */
const FACE = 16;
/** What she looked like on a date. */
export const buildOn = (date: string): Build => {
  const day = ageOn(date);
  return buildAt(day < 0 ? day : Math.max(FACE, day));
};
/** How big her head was then, next to what it is at the end of the year. */
export const grown = (b: Build) => (b.size * (0.55 + b.head * 0.45)) / 1.18;
