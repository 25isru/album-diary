import type { Act, Body, Prop } from './body';
import { chance } from './body';
import { east } from './room';
import type { Cat } from './cat';
import type { Ctx } from './pen';
import type { Pose } from './draw';
import { layout, write } from './hand';
import { WALKS } from './ages';
import { BLACK, CREAM, Pen } from './pen';
import { out } from './meals';

// What one of you wrote on a piece of cardboard, on a stick. She holds it up on the other's phone: first whose it is, then what it says.

export const AMBER = '#ffb52e';
/** `up` is how far it's out from behind the edge she stands on, `x` where its stick is, `low` where the cardboard begins, all in the numbers of a grown cat. */
export interface Board {
  text: string;
  up: number;
  x: number;
  low: number;
  /** How big: this much, unless there's no room for it. */
  z: number;
  /** How far it may go to either side, and up. */
  room: number;
  tall: number;
  /** Where you're writing. */
  caret?: number;
  /** Nothing on it yet: what could be. */
  hint?: boolean;
}
export const board = (more: Partial<Board> = {}): Board => ({ text: '', up: 0, x: 8, low: 68, z: 1, room: 999, tall: 146, ...more });
/** How big it comes out: half its width, its height, and the scale of both. */
export function measure(s: Board) {
  const text = layout(s.text);
  const w = text.w + 9;
  const h = text.h + 15;
  return { text, w, h, z: Math.min(s.z, s.tall / h, s.room / (w + 2)) };
}
/** Torn off a box, with that on it. The middle of its top edge is at `(0, 0)`. */
export function cardboard(c: Ctx, t: number, text: ReturnType<typeof layout>, w: number, h: number, { seed, fill = CREAM, z = 1, hint, caret, edge = 2.1 }: { seed: number; fill?: string; z?: number; hint?: boolean; caret?: number; edge?: number }) {
  const pen = new Pen(c, t, BLACK, 1.5);
  pen.seed = seed;
  pen.cut([[-w, 1.6], [-w * 0.3, -0.6], [w * 0.4, 1], [w - 1.8, -1.4], [w + 0.4, h * 0.5], [w + 1.2, h - 1], [w * 0.2, h + 0.8], [-w + 2.2, h + 1.6], [-w + 0.6, h * 0.55]], fill, { shake: 0.7, edge: edge / Math.sqrt(z) });
  c.save();
  c.translate(0, 7.6);
  pen.gathers = true;
  write(pen, text, hint ? '#b5b2aa' : BLACK, caret);
  pen.done();
  c.restore();
}
/** In her paws, or planted behind her. */
export const holding = (s: Board): Prop => Object.assign((c: Ctx, t: number) => {
  if (s.up <= 0.01) return;
  const { text, w, h, z } = measure(s);
  c.save();
  // It comes up from behind the edge.
  c.beginPath();
  c.rect(-400, -400, 800, 400);
  c.clip();
  c.translate(s.x, (1 - s.up) * (s.low + h * z + 12));
  c.rotate(Math.sin(t * 2.1) * 0.022 - 0.02);
  const pen = new Pen(c, t, BLACK, 1.5);
  pen.seed = 859;
  pen.wire([[0, 0], [0.6, -s.low * 0.44], [0, -s.low - h * z * 0.6]], 3 * Math.min(1.4, z), '#c9a06a', { shake: 0.3 });
  c.translate(0, -s.low - h * z);
  c.scale(z, z);
  cardboard(c, t, text, w, h, { seed: 860, z, hint: s.hint, caret: s.caret });
  c.restore();
}, { low: true });

const smooth = (k: number) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };
/** Can she hold it up herself? If not it's only stuck in the ground behind her. */
const strong = (b: Body) => b.build.size > 0.71;
/** Where on her it goes, at her age. */
export const fit = (b: Body, s: Board) => {
  const k = b.build.size;
  s.x = 8 * k;
  s.low = strong(b) ? 68 * k : 62 * k + 6;
};
export function holds(b: Body, face: Partial<Pose> = {}) {
  if (strong(b)) b.hold('beg', { ax: 13, ay: -33, bx: 7, by: -36, nx: 1, ny: -13, ...face });
  else b.hold('sit', face);
}
export function* raise(b: Body, s: Board, face: Partial<Pose> = {}): Act {
  fit(b, s);
  b.hold('crouch', { sink: 0, lookY: 1, ax: 13, ay: 2, bx: 8, by: 3 });
  yield 0.26;
  const t0 = b.t;
  yield () => {
    const k = (b.t - t0) / 0.34;
    s.up = smooth(k) * (1 + 0.07 * Math.sin(Math.min(1, k) * Math.PI));
    if (k > 0.25) holds(b, face);
    return k >= 1;
  };
  s.up = 1;
  b.bump(0.16);
}
export function* lower(b: Body, s: Board): Act {
  if (s.up <= 0) return;
  b.hold('crouch', { lookY: 1, ax: 13, ay: 2, bx: 8, by: 3 });
  const t0 = b.t;
  const from = s.up;
  yield () => {
    s.up = from * (1 - smooth((b.t - t0) / 0.24));
    return s.up <= 0;
  };
}
/** What she has for you. */
export interface Mail { id: string; from: string; text: string }
/** How far she's got with it: she's fetched it, you've seen whose it is, it's been up, and for this many seconds. Whatever comes in between, she goes on from there. */
export interface Errand { mail: Mail; got: boolean; said: boolean; given: boolean; read: number; done: boolean }
export const errand = (mail: Mail): Errand => ({ mail, got: false, said: false, given: false, read: 0, done: false });
/** Long enough to read it, twice. */
export const readable = (text: string) => 5 + text.length * 0.08;
/** First whose it is, then what it says. `gave`: you've had time to see it. Until `till` says so, or long enough. */
export function* shows(b: Body, s: Board, e: Errand, gave: () => void, till: () => boolean = () => false): Act {
  const { from, text } = e.mail;
  if (!e.said) {
    s.text = `From ${from}`;
    yield* raise(b, s);
    yield 0.9;
    e.said = true;
    yield 0.6;
    yield* lower(b, s);
  }
  s.text = text;
  yield* raise(b, s, { smile: 1 });
  if (!e.given) {
    yield 1.2;
    e.given = true;
    gave();
  }
  const [t0, was] = [b.t, e.read];
  // Up for the second time you first have to find where you were.
  const secs = Math.max(readable(text) - was, 3);
  for (let i = 0; b.t - t0 < secs && !till(); i++) {
    holds(b, { smile: i % 3 ? 1 : 0, tilt: i % 2 ? 6 : -6 });
    const at = b.t;
    yield () => {
      e.read = was + b.t - t0;
      // Nobody needs to see the last second of it again.
      e.done ||= e.read > readable(text) - 1;
      return b.t - at > 0.75 || till();
    };
  }
  e.done = true;
  yield* lower(b, s);
}

/** Before that she only gets as far as the next thing to lie down on. */
export const walks = (c: Cat) => c.day < 0 || c.day >= WALKS;
/** Whatever you're doing: in she comes with it. */
export function* brings(c: Cat, e: Errand, gave: () => void): Act {
  const floor = c.ledges().at(-1)!;
  const here = c.here();
  if (here) {
    if (c.ledge?.kind === 'bowl') yield* out(c);
    else if (c.ledge && c.ledge.kind !== 'floor') yield* c.go(floor, Math.min(floor.r - 50, Math.max(floor.l + 50, c.x)), 'trot');
    if (c.mode !== 'ground') return;
  }
  const s = board({ z: 1.7 });
  const left = c.room.left();
  const wide = east() - left;
  // All of it on the screen, and on a big one not in the middle of everything.
  const half = 124 * c.base;
  s.room = Math.min(150, wide / 2 / c.base - 6);
  const L = c.ledges().at(-1)!;
  const to = wide > 700 ? L.r - Math.max(half + 20, wide * 0.24) : L.l + wide / 2 - 8 * c.size;
  if (walks(c) && !(e.got && here)) {
    // Off she goes, and back she comes with something.
    const way = c.wayOut();
    const far = { ...L, l: L.l - 400, r: L.r + 400 };
    const end = way < 0 ? L.l - 60 * c.size : L.r + 60 * c.size;
    if (here) {
      c.notice(way < 0 ? 0 : east(), window.innerHeight, 0.5);
      c.bump(0.15);
      yield 0.35;
      c.ledge = far;
      yield* c.walk(end, Math.abs(end - c.x) > 260 ? 'run' : 'trot');
      if (c.mode !== 'ground') return;
      yield 0.5;
    }
    e.got = true;
    c.place(far, end);
    c.snap('stand');
    c.root.style.removeProperty('visibility');
  }
  yield* c.walk(to, 'trot');
  if (c.mode !== 'ground') return;
  c.ledge = c.ledges().at(-1)!;
  c.dir = 1;
  c.hold('sit', { lookX: 0 });
  yield () => !c.turning;
  yield 0.25;
  c.prop = holding(s);
  c.propBehind = true;
  c.poked = false;
  yield* shows(c, s, e, gave, () => c.poked);
  if (c.poked) c.app.answer();
  c.prop = null;
  c.hold('sit', { smile: 1 });
  if (chance(0.5)) c.puff('heart', 2);
  yield 1.4;
}
