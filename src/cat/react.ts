import type { Reaction } from '../data/reactions';
import { buildAt } from './ages';
import type { Pose } from './draw';
import { mug, NEUTRAL } from './mood';
import { Pen, rad, type Ctx, type V } from './pen';

// How you react to a message. Seven that can't be mistaken for each other, not even when they're small: each has its own
// outline, not only its own eyes. They're drawn by the same hand as she is, so their lines never quite hold still.

const RED = '#e8341c';
const CREAM = '#f4f3f1';
/** She's grown in these, so a face means the same all year. */
const GROWN_UP = buildAt(365);

/** The room one needs, from the middle: her head with her ears up, and what flies off it. */
export const REACT_W = 80;
export const REACT_H = 70;
/** How big her head is in it. */
const HEAD = 1.36;

const swing = (t: number, every: number) => Math.sin((t / every) * Math.PI * 2);
/** 0 most of the time, and up to 1 and back for the last `part` of every `every` seconds. */
const now = (t: number, every: number, part: number) => {
  const k = (t % every) / every;
  return k < 1 - part ? 0 : Math.sin(((k - 1 + part) / part) * Math.PI);
};
/** Goes round and round from 0 to 1, starting at `from`. */
const loop = (t: number, every: number, from = 0) => (t / every + from) % 1;

const drop = (pen: Pen, x: number, y: number, r: number, lean = 0) => pen.cut(([[lean * r, -r * 1.7], [r * 0.85, 0.1 * r], [0.1 * r, r], [-r * 0.85, 0.15 * r]] as V[]).map(([a, b]): V => [x + a, y + b]), CREAM, { edge: 1.5, curve: true, shake: 0.2 });

/** One of them, `(0, 0)` in its middle, at any time `t`. */
function draw(c: Ctx, kind: Reaction, t: number, z: number) {
  const pen = new Pen(c, t, CREAM, z < 0.75 ? 1.7 : 1.35);
  const face = (p: Partial<Pose>, dx = 0, dy = 0) => {
    c.save();
    // At the size it's really drawn: small, the pen is thicker.
    c.scale(1 / z, 1 / z);
    mug(c, dx * z, (dy + 6) * z, HEAD * z, { ...NEUTRAL, ...p }, t, GROWN_UP);
    c.restore();
  };
  switch (kind) {
    case 'heart': {
      const r = 25 * (1 + now(t, 1.3, 0.24) * 0.1 + now(t + 0.28, 1.3, 0.2) * 0.06);
      const at = (pts: V[]) => pts.map(([x, y]): V => [x * r, 1 + y * r]);
      // Coloured in, then gone over with the same pen, a hair beside it. The light on it is where the paper was left alone.
      pen.cut(at([[0.02, -0.42], [-0.3, -0.86], [-0.74, -0.94], [-1.1, -0.5], [-0.98, 0.06], [-0.5, 0.6], [0, 1.06], [0.52, 0.58], [0.96, 0.08], [1.1, -0.46], [0.8, -0.92], [0.34, -0.88]]), RED, { edge: 0, curve: true, shake: 1.1 });
      pen.line(at([[0.04, -0.3], [-0.2, -0.82], [-0.72, -1.04], [-1.19, -0.56], [-1.06, 0.1], [-0.56, 0.68], [0, 1.18], [0.54, 0.7], [1.05, 0.14], [1.2, -0.5], [0.86, -1.01], [0.36, -0.92], [0.06, -0.2]]), { w: 2, colour: RED, shake: 0.9 });
      pen.line(at([[-0.82, -0.3], [-0.74, -0.56], [-0.5, -0.68]]), { w: 3, shake: 0.5 });
      break;
    }
    case 'laugh': {
      const ha = Math.abs(swing(t, 0.62));
      face({ smile: 1, mouth: 0.8 + ha * 0.4, tilt: -9 + ha * 4, earL: 14, earR: 14 }, 0, 1.5 - ha * 3.2);
      // Tears of it, off both sides.
      for (const s of [-1, 1]) {
        const k = loop(t, 0.95, s > 0 ? 0.45 : 0);
        drop(pen, s * (27 + k * 9), 3 - Math.sin(k * 2.4) * 11 + k * 8, 4 * (1 - k * 0.45), -s * 0.7);
      }
      break;
    }
    case 'gasp': {
      const jolt = now(t, 2.2, 0.14);
      face({ open: 1.34, pupil: 0, shock: 1, mouth: 1.15, earL: 2, earR: 2, lookX: swing(t, 0.4) * 0.1 }, swing(t, 0.13) * jolt * 1.6, 5 - jolt * 4);
      const far = 1 + jolt * 0.16;
      for (const [a, long] of [[-166, 6], [-112, 7], [-68, 7], [-14, 6]]) {
        const [x, y] = [Math.cos(rad(a)), Math.sin(rad(a))];
        pen.line([[x * 32 * far, y * 27 * far + 1], [x * (32 + long) * far, y * (27 + long) * far + 1]], { w: 2.6, shake: 0.4, over: 0 });
      }
      break;
    }
    case 'cry': {
      const sob = now(t, 1.7, 0.3);
      face({ lid: 0.42, slant: -1, lookY: 0.7, lookX: 0, pupil: 1, mouth: 0.42 + sob * 0.3, earL: 36, earR: 36, tilt: 4 }, 0, -4 - sob * 2);
      // Two streams that run down her face, and drops where they end.
      for (const s of [-1, 1]) {
        pen.line(Array.from({ length: 5 }, (_, i): V => [s * (12 + i * 0.9) + swing(t + i * 0.19, 0.7) * 0.9, 8 + i * 4.6 - sob * 2]), { w: 4.4, shake: 0.3, over: 0, colour: '#0b0b0c' });
        pen.line(Array.from({ length: 5 }, (_, i): V => [s * (12 + i * 0.9) + swing(t + i * 0.19, 0.7) * 0.9, 8 + i * 4.6 - sob * 2]), { w: 2.3, shake: 0.3, over: 0 });
        const k = loop(t, 0.8, s > 0 ? 0.5 : 0);
        drop(pen, s * (17 + k * 4), 26 + k * 6, 3.2 * (1 - k * 0.3));
      }
      break;
    }
    case 'side': {
      // Looks away, and back at you for a moment to see if you've noticed.
      const back = now(t, 3.4, 0.2);
      const shut = now(t + 1.2, 3.4, 0.05) > 0.3;
      face({ lid: 0.52, slant: 0, pupil: 0.5, lookX: 1 - back * 1.5, lookY: -0.1, tilt: -7 + back * 3, open: shut ? 0 : 1, pout: 1, earL: 3, earR: 20 }, 0, 1);
      break;
    }
    case 'sleep': {
      const breath = swing(t, 2.8);
      face({ open: 0, tilt: 15 + breath * 1.5, earL: 24, earR: 10 }, -7, 5 + breath * 0.9);
      // Her breath, going up in letters.
      for (const from of [0, 0.5]) {
        const k = loop(t, 2.8, from);
        const s = 5 + k * 6;
        const [x, y] = [21 + k * 11 + Math.sin(k * 6) * 1.4, -10 - k * 16];
        c.globalAlpha = Math.min(1, k * 6, (1 - k) * 4);
        pen.line([[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x - s / 2, y + s / 2], [x + s / 2, y + s / 2]], { w: 2.3, curve: false, shake: 0.4, over: 0 });
        c.globalAlpha = 1;
      }
      break;
    }
    case 'rage': {
      face({ lid: 0.42, slant: 1, mouth: 1.2, earL: 40, earR: 40, pupil: 0.3, tilt: swing(t, 0.21) * 1.6 }, swing(t, 0.16) * 0.8, 7);
      // Steam from both ears.
      for (const s of [-1, 1]) for (const from of [0, 0.5]) {
        const k = loop(t, 0.9, from + (s > 0 ? 0.25 : 0));
        c.globalAlpha = Math.min(1, k * 5, (1 - k) * 3);
        const [x, y] = [s * (13 + k * 6), -19 - k * 9];
        pen.line([[x, y + 5], [x + s * 3.4, y + 2], [x - s * 0.6, y - 1], [x + s * 3, y - 4.4]], { w: 2.3, shake: 0.5, over: 0, colour: RED });
        c.globalAlpha = 1;
      }
    }
  }
}

/** Draws one, `h` high, on a canvas that's as wide as `REACT_W` allows. */
export function drawReaction(c: Ctx, kind: Reaction, w: number, h: number, t: number) {
  const z = h / REACT_H;
  c.save();
  c.clearRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.scale(z, z);
  draw(c, kind, t, z);
  c.restore();
}
