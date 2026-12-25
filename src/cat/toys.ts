import { chance, clamp, rnd, Body, type Act } from './body';
import type { Cat } from './cat';
import { AMBER, RED } from './draw';
import { BLACK, CREAM, Pen, ring, type Ctx, type V } from './pen';
import { add, floats, floorOf, jump, parasol, seen, somewhere, trick, tumble, TRICKS } from './acts';
import { svg } from './props';
import { Thing } from './room';
import { GARMENTS } from './wear';
import { FITS, JUMPS } from './ages';

// What she's given in the course of the year: how she shows it off, the toys she hadn't got before, and what certain albums do
// to her for a day. Nobody is told about those.

const PINK = '#ef9aa8';
const PURPLE = '#8e63f2';
const hand = (c: Ctx, t: number, seed: number) => {
  const pen = new Pen(c, t, BLACK, 1.4);
  pen.seed = seed;
  return pen;
};
/** Her paw, on what she holds. */
const paw = (pen: Pen, x: number, y: number) => {
  pen.cut([[x - 4, y - 3.4], [x + 3.4, y - 3.8], [x + 4.6, y + 2.6], [x - 3.4, y + 3.2]], BLACK, { edge: 1 });
  pen.line([[x - 3.6, y - 2.6], [x + 2.8, y - 3], [x + 3.8, y + 1.8], [x - 2.6, y + 2.4]], { colour: AMBER, w: 1.4, shake: 0.2 });
  pen.tick(x + 0.8, y + 0.2, 2.4, 0.2, 1, AMBER);
};

// --- a guitar

export const guitar = Object.assign((c: Ctx, t: number, p: { ax: number; ay: number }) => {
  const pen = hand(c, t, 520);
  pen.cut([[13, -21.6], [39.6, -36.4], [41.4, -33.4], [15, -17.4]], CREAM);
  pen.cut([[38.4, -37.6], [46.6, -43.4], [49, -38.4], [41.6, -32.6]], RED);
  for (const [x, y] of [[41, -39.4], [44.4, -41.6]]) pen.tick(x, y, -1.4, -2.8, 1.8, CREAM);
  pen.cut([[13, -25.4], [6, -24], [3.6, -20.6], [-3, -21.4], [-10.4, -15], [-9.4, -5.4], [-1, -2.2], [6.8, -5.6], [9.4, -11.6], [16, -12.4], [18.6, -17]], RED, { curve: true });
  pen.cut([[-5, -13], [2.4, -16.6], [7.6, -12.4], [0.6, -7.4]], CREAM, { edge: 0, shake: 0.2 });
  for (const q of [-0.9, 0.9]) pen.line([[-3 + q * 0.4, -9.8 + q], [40, -35.4 + q]], { w: 0.7, shake: 0.12, curve: false });
  paw(pen, 27.6, -27);
  paw(pen, p.ax, p.ay);
}, { hers: true });

/** Plays it, for as long as this lasts. */
function* strums(c: Cat, on: () => boolean, soft = false): Act {
  for (let i = 0; on(); i++) {
    if (!soft && i % 9 === 8) {
      // Once all the way round.
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI * 2;
        c.mods = { ...c.mods, ax: 4 + Math.sin(a) * 9, ay: -28 + Math.cos(a) * 17, tilt: -12, ny: -16, smile: 1 };
        yield 0.036;
      }
      c.bump(0.35);
      c.puff('note', 3);
      yield 0.3;
      continue;
    }
    const k = i % 2 ? 1 : -1;
    c.mods = { ...c.mods, ax: 2 + k * 1.6, ay: -12 + k * 4, bx: 27, by: -27, tilt: soft ? 8 + k * 2 : 11 * k, ny: soft ? -14 : i % 2 ? -10 : -16, smile: 1, lookX: 0.2 };
    if (!soft) c.bump(0.07);
    if (i % (soft ? 5 : 3) === 0) c.puff('note');
    yield soft ? 0.34 : 0.2;
  }
}
trick('guitar', 4, function* (c) {
  const L = floorOf(c);
  if (chance(0.5)) yield* c.go(L, somewhere(c, L), 'trot');
  c.hold('beg', { ax: 3, ay: -12, bx: 27, by: -27 });
  c.prop = guitar;
  c.bump(0.3);
  yield 0.5;
  const till = c.now() + rnd(6, 9);
  yield* strums(c, () => c.now() < till);
  // The last chord.
  c.mods = { ...c.mods, ax: 6, ay: -40, tilt: -10, mouth: 0.6, smile: 1 };
  yield 0.35;
  yield* jump(c, 0, 30);
  c.hold('beg', { ax: 3, ay: -8, bx: 27, by: -27, tilt: 14, smile: 1 });
  c.bump(0.5);
  c.puff('note', 5);
  yield 1.3;
}, { needs: 'guitar', idle: 1, from: JUMPS });

// --- a rocket

const hull = 7;
export const rocket = (lit: () => number) => Object.assign((c: Ctx, t: number) => {
  const pen = hand(c, t, 560);
  const on = lit();
  if (on > 0) {
    const h = on * (26 + Math.sin(t * 60) * 5);
    pen.cut([[hull - 13, -9], [hull - 15, h * 0.5], [hull - 7, h * 0.34], [hull - 2, h], [hull + 4, h * 0.4], [hull + 12, h * 0.62], [hull + 13, -9]], RED, { shake: 0.6 });
    pen.cut([[hull - 7, -9], [hull - 6, h * 0.24], [hull, h * 0.55], [hull + 6, h * 0.2], [hull + 7, -9]], AMBER, { edge: 0, shake: 0.5 });
  }
  for (const s of [-1, 1]) pen.cut([[hull + s * 20, -40], [hull + s * 37, -15], [hull + s * 36, 0], [hull + s * 17, -13]], RED);
  pen.cut([[hull - 17, -10], [hull - 26, -34], [hull - 27, -62], [hull - 18, -88], [hull, -112], [hull + 18, -88], [hull + 27, -62], [hull + 26, -34], [hull + 17, -10]], CREAM, { shake: 0.5 });
  pen.cut([[hull - 17, -89], [hull, -112], [hull + 17, -89], [hull, -84.6]], RED, { shake: 0.3 });
  pen.cut([[hull - 13, -13], [hull + 13, -13], [hull + 10, -6], [hull - 10, -6]], '#77757c', { shake: 0.3 });
  pen.cut(ring(hull, -38, 23.6, 23.2, 16), '#77757c', { edge: 1.4, shake: 0.3 });
  pen.cut(ring(hull, -38, 20, 19.6, 16), BLACK, { edge: 0, shake: 0.3 });
  for (const [x, y] of [[-19, -66], [19, -66], [-20, -18], [20, -18]]) pen.spot(hull + x * 0.94, y, 1.2, 1.2, BLACK);
}, { low: true });
trick('rocket', 3, function* (c) {
  const L = floorOf(c);
  yield* c.go(L, clamp(somewhere(c, L), L.l + 50, L.r - 50), 'run');
  let lit = 0;
  c.dir = 1;
  c.prop = rocket(() => lit);
  c.propBehind = true;
  c.hold('sit', { lookX: 0 });
  c.extras = { ...c.extras, mug: true };
  c.puff('dust', 6);
  yield 1.4;
  for (let i = 0; i < 3; i++) {
    c.mods = { lookX: 0, tilt: i % 2 ? 9 : -9 };
    c.bump(0.1);
    yield 0.6;
  }
  c.mods = { lookX: 0, lid: 0.4, slant: 0.6 };
  yield 0.5;
  lit = 1;
  c.mods = { lookX: 0, shock: 1 };
  c.puff('dust', 9);
  for (let i = 0; i < 9; i++) {
    c.over = { turn: i % 2 ? 2.4 : -2.4 };
    c.puff('dust', 2, { x: c.x + rnd(-20, 20), y: c.y - 2 });
    yield 0.06;
  }
  c.over = {};
  c.moveTo(c.room.air);
  c.ledge = null;
  c.mode = 'float';
  let v = 0;
  c.each = (dt) => {
    v += 760 * dt;
    c.y -= v * dt;
    c.over = { turn: Math.sin(c.y / 34) * 2.4 };
    if (v > 420) c.mods = { lookX: 0, smile: 1 };
  };
  yield () => c.y < -60;
  c.each = null;
  c.over = {};
  c.prop = null;
  c.root.style.visibility = 'hidden';
  c.extras = { ...c.extras, mug: false };
  c.mode = 'ground';
  yield rnd(3, 6);
  if (c.has.has('umbrella')) yield* parasol(c);
}, { needs: 'rocket', idle: 2, from: FITS });

// --- for one day

const pig = (c: Ctx, t: number) => {
  const pen = hand(c, t, 600);
  const x = 15 + Math.sin(t * 1.7) * 4;
  c.save();
  pen.wire([[13, -38], [11, -52], [12.6, -66], [x, -82]], 1.3, CREAM);
  pen.done();
  c.translate(x, -98);
  c.rotate(Math.sin(t * 1.7) * 0.08);
  for (const q of [-15, -8, 9, 16]) pen.cut([[q - 3, 8], [q + 3, 8], [q + 2.4, 18], [q - 2.4, 18]], PINK);
  pen.wire([[-25, -4], [-30, -7], [-29, -2], [-33.6, -5]], 1.7, PINK, { shake: 0.3 });
  pen.cut([[-24, -8], [-10, -15.4], [10, -15.4], [21, -9.6], [25, 0], [20, 9.4], [6, 13], [-10, 13], [-22, 8.4], [-26.4, 0]], PINK, { curve: true, shake: 0.4 });
  pen.cut([[24, -5], [32.6, -4], [33, 4.4], [24.4, 5]], PINK);
  for (const q of [-1.6, 1.8]) pen.tick(29.6, q, 0.3, 1.8, 1.6);
  pen.cut([[8, -13], [13, -23], [18, -12]], PINK);
  pen.spot(17.6, -4.6, 1.5, 1.7, BLACK);
  c.restore();
};

const BOW = ['#e8341c', '#f58a1f', '#ffd23e', '#4fae4a', '#3d8bdc', '#7d55c7'];
/** `k`: how far the light has come. */
const prism = (k: () => number) => (c: Ctx, t: number) => {
  const pen = hand(c, t, 640);
  const [a, b] = [Math.min(1, k()), Math.min(1, Math.max(0, k() - 1))];
  const y = -70;
  if (a > 0) pen.cut([[-246, y + 30], [-246 + 236 * a, y + 30 - 24 * a], [-246 + 236 * a, y + 32.4 - 24 * a], [-246, y + 32.4]], CREAM, { edge: 0, shake: 0.1 });
  if (b > 0) BOW.forEach((q, i) => {
    const e = 34 + 212 * b;
    const out = (n: number) => y + 2 + n * 1.7 + (n * 3.1 + 3) * b;
    pen.cut([[30, y + 2 + i * 1.7], [e, out(i)], [e, out(i + 1)], [30, y + 2 + (i + 1) * 1.7]], q, { edge: 0, shake: 0.1 });
  });
  pen.cut([[12, y - 25], [40, y + 22], [-16, y + 22]], BLACK, { edge: 2.4, shake: 0.3 });
  pen.line([[12, y - 24], [39, y + 21], [-15, y + 21], [12, y - 24]], { colour: CREAM, w: 2, curve: false, shake: 0.3 });
  if (b > 0) pen.cut([[-1, y + 6], [26, y + 3], [31, y + 11]], '#d9d6d0', { edge: 0, shake: 0.1 });
};

/** A cloud of her own. */
const cloud = (at: () => number) => (c: Ctx, t: number) => {
  const pen = hand(c, t, 680);
  const x = at();
  for (let i = 0; i < 15; i++) {
    const k = (t * 1.5 + i * 0.37) % 1;
    const u = x - 27 + ((i * 17) % 55);
    pen.tick(u - k * 5, -104 + k * 98, -1.4, 7, 1.9, PURPLE);
  }
  pen.cut([[x - 36, -105], [x - 39, -114], [x - 30, -121], [x - 21, -120], [x - 13, -130], [x + 2, -131], [x + 11, -123], [x + 22, -126], [x + 32, -118], [x + 38, -113], [x + 35, -105]], '#77757c', { curve: true, shake: 0.5 });
  pen.line([[x - 20, -113], [x - 11, -117], [x - 3, -114]], { w: 1.4 });
};

/** Eighty lines of a dying star. Well, fourteen. */
const waves = (up: () => number) => Object.assign((c: Ctx, t: number) => {
  const pen = hand(c, t, 720);
  const k = up();
  const w = 52;
  pen.cut([[-w, 0], [-w, -132 * k], [w, -132 * k], [w, 0]], BLACK, { edge: 1, shake: 0.4 });
  for (let i = 0; i < 14; i++) {
    const y = (-118 + i * 8) * k;
    const line = Array.from({ length: 19 }, (_, q): V => {
      const x = -42 + q * 4.67;
      const mid = Math.exp(-((x / 19) ** 2));
      return [x, y - k * mid * (4 + 15 * Math.abs(Math.sin(q * 2.3 + i * 1.9 + t * 1.6) * Math.sin(q * 0.9 + i * 3.1 - t * 0.9)))];
    });
    pen.cut([...line, [42, y + 6], [-42, y + 6]], BLACK, { edge: 0, shake: 0 });
    pen.line(line, { colour: CREAM, w: 1.25, shake: 0.12, over: 0 });
  }
}, { low: true });

const note = (at: () => V, swing: () => number) => Object.assign((c: Ctx, t: number) => {
  const pen = hand(c, t, 760);
  const [x, y] = at();
  pen.wire([[x + 2, -330], [x, y - 12]], 1, CREAM, { shake: 0.2 });
  pen.wire([[x, y - 12], [x + 0.4, y - 3], [x + 4, y - 1], [x + 5, y - 5]], 1.5, CREAM, { shake: 0.1 });
  pen.done();
  c.save();
  c.translate(x + 2, y);
  c.rotate(swing());
  pen.cut([[-15, -1], [15, -2], [15.6, 13], [-14.6, 14]], '#5c9a5b', { shake: 0.4 });
  pen.line([[-12, 1.4], [12.4, 0.8], [12.8, 10.6], [-12, 11.4], [-12, 1.4]], { w: 1, curve: false, shake: 0.2 });
  pen.cut(ring(0.4, 6, 3.8, 4.2, 9), CREAM, { edge: 0, shake: 0.2 });
  pen.line([[1.6, 4.2], [-0.8, 4.6], [1.6, 7], [-0.8, 7.8]], { w: 1, curve: false, shake: 0.1 });
  c.restore();
}, { low: true });

const film = (id: string, run: (c: Cat) => Act) => trick(`joke ${id}`, 0, run, { idle: 0 });
film('london', function* (c) {
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.5;
  yield* parasol(c);
});
film('pig', (c) => floats(c, pig));
film('prism', function* (c) {
  const L = floorOf(c);
  yield* c.go(L, clamp((L.l + L.r) / 2, L.l + 40, L.r - 40), 'trot');
  c.dir = 1;
  let k = 0;
  c.prop = prism(() => k);
  c.hold('beg', { ax: 12, ay: -40, bx: 5, by: -40, lookX: 0, lookY: -0.8 });
  yield 0.8;
  c.each = (dt) => { k += dt * 1.6; };
  yield () => k > 1;
  c.mods = { ...c.mods, shock: 1 };
  yield 0.5;
  c.mods = { ...c.mods, shock: 0, smile: 1 };
  yield 4.2;
  c.each = (dt) => { k -= dt * 3; };
  yield () => k < 0;
  c.each = null;
});
film('rain', function* (c) {
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L));
  let x = -150;
  c.hold('sit');
  // Attached to the sky, not to her paw.
  c.prop = Object.assign(cloud(() => x), { low: true });
  c.each = (dt) => { x += (2 - x) * Math.min(1, dt * 1.7); };
  yield 1.5;
  c.mods = { lookY: -0.8, lookX: 0, slant: -0.5, lid: 0.2 };
  yield 1.4;
  for (const a of [14, -14, 12, -12, 8]) {
    c.mods = { tilt: a, smile: 1 };
    c.puff('sweat', 2);
    yield 0.08;
  }
  yield 0.4;
  // Well, in that case.
  const over = c.prop;
  c.hold('beg', { ax: 3, ay: -12, bx: 27, by: -27 });
  c.prop = Object.assign((q: Ctx, t: number, p: { ax: number; ay: number }) => {
    over!(q, t, p as never);
    guitar(q, t, p);
  }, { hers: true });
  yield 0.5;
  const till = c.now() + 6;
  yield* strums(c, () => c.now() < till, true);
  c.each = (dt) => { x += dt * 90; };
  c.hold('sit', { smile: 1 });
  c.prop = Object.assign(over!, { low: true });
  yield 2;
});
film('waves', function* (c) {
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L));
  let k = 0.02;
  c.prop = waves(() => k);
  c.propBehind = true;
  c.hold('sit', { lookX: 0, lid: 0.3 });
  c.each = (dt) => { k = Math.min(1, k + dt * 1.6); };
  yield 6.5;
  c.each = (dt) => { k = Math.max(0.02, k - dt * 2.4); };
  yield 0.4;
});
film('gaze', function* (c) {
  // Eyes on her feet, and there's more than one of everything.
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L));
  c.hold('beg', { ax: 3, ay: -12, bx: 27, by: -27, lid: 0.42, lookY: 1, lookX: 0.3 });
  c.prop = Object.assign((q: Ctx, t: number, p: { ax: number; ay: number }) => guitar(q, t, p), { hers: true });
  c.each = (dt) => { c.echo = Math.min(1, c.echo + dt * 0.7); };
  yield 0.5;
  for (let i = 0; i < 22; i++) {
    c.mods = { ax: 2 + (i % 2 ? 1.6 : -1.6), ay: i % 2 ? -8 : -15, bx: 27, by: -27, lid: 0.42, lookY: 1, lookX: 0.3, ny: -9 + Math.sin(i * 0.5) * 1.5, tilt: 13 + Math.sin(i * 0.5) * 4 };
    if (i % 4 === 0) c.puff('note');
    yield 0.34;
  }
  c.each = (dt) => { c.echo = Math.max(0.01, c.echo - dt * 1.6); };
  yield 0.7;
});
film('money', function* (c) {
  // Somebody up there is having fun.
  const L = floorOf(c);
  yield* c.go(L, seen(c, L)[0], 'walk');
  c.dir = 1;
  const y = -46;
  const at = { x: c.x + 70 * c.size, y: -330 };
  let to = { x: at.x, y };
  c.prop = note(() => [((at.x - c.x) / c.size) * c.dir, at.y], () => Math.sin(c.t * 4) * 0.16);
  c.each = (dt) => {
    at.x += (to.x - at.x) * Math.min(1, dt * 6);
    at.y += (to.y - at.y) * Math.min(1, dt * 5);
  };
  yield 0.9;
  c.look = null;
  for (let i = 0; i < 4; i++) {
    c.hold('crouch', { lookX: 1, lookY: -0.4 });
    yield 0.7;
    const [, r] = seen(c, L);
    c.hold('leap');
    yield 0.06;
    to = { x: Math.min(r - 20, at.x + rnd(60, 110) * c.size), y: y - 14 };
    yield* jump(c, Math.min(46 * c.size, Math.max(0, r - c.x)), 26);
    to = { ...to, y };
    if (to.x > r - 40) break;
    yield* c.walk(at.x - 48 * c.size, 'trot');
  }
  to = { x: at.x, y: -400 };
  c.hold('sit', { lookY: -1, lookX: 0.6 });
  yield 0.9;
  c.hold('sit', { lid: 0.4, slant: 0.6, lookX: 0, pout: 1 });
  yield 1.4;
});
film('banana', function* (c) {
  const L = floorOf(c);
  const [l, r] = seen(c, L);
  yield* c.go(L, c.x < (l + r) / 2 ? l : r, 'trot');
  yield* c.walk((l + r) / 2, 'trot');
  c.puff('bang');
  c.halt();
  c.moveTo(c.sky);
  yield* tumble(c, c.dir * 150, -430);
  c.hold('sit', { lid: 0.4, slant: 0.5, lookX: 0 });
  yield 1.4;
});
film('crossing', function* (c) {
  // In step, and one behind the other.
  const L = floorOf(c);
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.5;
  const s = c.size;
  const mid = (L.l + L.r) / 2;
  const w = Math.min(L.r - L.l - 30, 330 * s);
  const n = 8;
  const lines = Array.from({ length: n }, (_, i) => `<path d="M${i * 40 + 3} 1.6L${i * 40 + 27} 1.2 ${i * 40 + 28} 6.6 ${i * 40 + 2} 7Z"/>`).join('');
  const zebra = add(c, new Thing(svg(n * 40 - 10, 8, `<g fill="${CREAM}" stroke="${BLACK}" stroke-width="1.4" stroke-linejoin="round">${lines}</g>`), L.host, mid - w / 2, L.y - 7, w, (w / (n * 40 - 10)) * 8));
  zebra.el.animate({ opacity: [0, 1] }, 300);
  const from = L.l - 40 * s;
  const gap = 62 * s;
  c.place({ ...L, l: -9999, r: 99999 }, from);
  c.extras = { ...c.extras, behind: false, on: ['round'] };
  c.snap('stand');
  c.root.style.removeProperty('visibility');
  for (const [i, on] of [[], ['straw'], ['scarf']].entries()) {
    const b = new Body(c.room.air, c.size, Math.min(2, window.devicePixelRatio || 1));
    b.build = c.build;
    b.extras = { on };
    b.place({ ...L, l: -9999, r: 99999 }, from - gap * (i + 1));
    b.snap('stand');
    c.others.add(b);
    b.play(b.walk(L.r + 60 * s, 'walk'));
  }
  yield* c.walk(L.r + 60 * s, 'walk');
  c.root.style.visibility = 'hidden';
  yield () => [...c.others].every((b) => b.x > L.r + 30 * s);
  yield 0.6;
});
/** What she does because of an album, if it isn't something she has on. */
export const jokeOf = (id: string) => TRICKS.find((t) => t.name === `joke ${id}`);

// --- something new

/** It lands on her, or she gets to work with it straight away. `again`: she already has it on, but hasn't shown it off yet. */
export function* unwraps(c: Cat, id: string, wear: () => void, again = false): Act {
  if (again) {
    c.hold('sit');
    yield* poses(c);
    return;
  }
  const toy = TRICKS.find((t) => t.needs === id);
  c.hold('sit', { lookY: -0.9, lookX: 0.2, ny: -16 });
  yield 0.7;
  c.puff('bang');
  yield 0.25;
  wear();
  if (toy && !GARMENTS[id]) {
    yield* toy.run(c, true);
    return;
  }
  c.hold('sit', { squash: 0.2 });
  c.bump(0.8);
  c.puff('dust', 5, { x: c.headAt().x, y: c.headAt().y - 16 * c.size });
  c.mods = { shock: 1, lookY: -0.8 };
  yield 0.5;
  if (GARMENTS[id]?.at === 'neck') c.mods = { lookY: 1, tilt: 12, ny: -12 };
  else c.mods = { lookY: -1, lookX: 0, tilt: -6 };
  yield 0.9;
  yield* poses(c);
}
function* poses(c: Cat): Act {
  c.look = null;
  c.whirl(1);
  yield 0.5;
  c.hold('sit', { smile: 1, tilt: 10, lookX: 0, ny: -16 });
  c.puff('heart', 3);
  yield 1.8;
  c.mods = { tilt: -10, lookX: 0, ny: -16 };
  yield 1.4;
}
