import { chance, clamp, pick, rnd, type Act, type Ledge, type Prop } from './body';
import { glass } from './room';
import type { Side } from './bowl';
import { REST } from './dish';
import type { Cat } from './cat';
import { RED, type Pose } from './draw';
import { BLACK, CREAM, Pen, ring, type V } from './pen';
import { cross, flee } from './acts';

// Her dinner, what she does without it, and how she leaves. What's in the bowl, and how long it's been, comes from the logs.

/** Everything she owns, on a stick. */
const bindle: Prop = Object.assign((c: CanvasRenderingContext2D, t: number) => {
  const pen = new Pen(c, t, BLACK, 1.3);
  pen.seed = 800;
  const w = Math.sin(t * 5) * 1.6;
  pen.wire([[14, -24], [-8, -36], [-30, -46]], 2.2, '#c9a06a', { shake: 0.4 });
  pen.cut([[-33, -46], [-24, -46], [-19 + w, -33], [-24 + w, -25], [-33 + w, -25], [-38 + w, -33]], RED);
  pen.cut([[-30, -47], [-36, -53], [-28, -50], [-22, -54], [-26, -46]], RED, { edge: 1.6 });
  for (const [x, y] of [[-32, -39], [-25, -36], [-31, -31], [-26, -29.6]] as V[]) pen.cut(ring(x + w * 0.7, y, 1.2, 1.2, 6), CREAM, { edge: 0, shake: 0.1 });
}, { hers: true });

/** Please. */
const SORRY: Partial<Pose> = { lookX: 0, lookY: -0.1, pupil: 1, lid: 0.16, slant: -0.6, pout: 1 };
/** She fits in it, for as long as she's small. */
const small = (c: Cat) => c.build.size < 0.88;
/** A place on the screen, along the bottom. */
const at = (c: Cat, x: number) => x - glass(c.room.ground().host).left;

/** Next to her bowl, on this side of it, looking at it. */
function* beside(c: Cat, side: -1 | 1, gap = 58, pace: 'walk' | 'trot' = 'walk', keep: Partial<Pose> = {}): Act {
  const L = c.ledges().at(-1)!;
  yield* c.go(L, at(c, c.bowl.x + side * (gap * c.bowl.z / 0.76 - (1 - c.build.size) * 14)), pace, keep);
  if (c.mode === 'ground') yield* c.turnTo(at(c, c.bowl.x));
}
/** Into it. A newborn has to clamber. */
function* into(c: Cat, x: number): Act {
  const { bowl } = c;
  const L: Ledge = { el: null, els: [], host: c.room.air, kind: 'bowl', l: bowl.x - 26 * bowl.z, r: bowl.x + 26 * bowl.z, y: bowl.seat };
  const to = clamp(x, L.l, L.r);
  if (c.ledge?.kind === 'bowl') {
    c.dir = to < c.x ? -1 : 1;
    c.hold('sit');
    for (const x0 = c.x, n = 5, k = { i: 0 }; k.i < n; k.i++) { c.x = x0 + ((to - x0) * (k.i + 1)) / n; c.bump(0.03); yield 0.05; }
    return;
  }
  const side = c.screen().x < bowl.x ? -1 : 1;
  yield* beside(c, side, c.day < 40 ? 50 : 62, 'trot');
  if (c.mode !== 'ground' || !bowl.stands) return;
  if (c.day < 40) {
    // Paws on the rim, and then the rest of her.
    c.hold('beg', { ax: 15, ay: -20, bx: 12, by: -19, lookY: -0.4 });
    yield c.blind ? 0.5 : 0.35;
    bowl.taken = true;
    const from = { x: c.x, y: c.y };
    c.mode = 'float';
    const n = c.blind ? 11 : 9;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      c.x = from.x + (to - from.x) * k;
      c.y = from.y + (L.y - from.y) * k - Math.sin(k * Math.PI) * 24 * bowl.z;
      c.mods = { ...c.mods, ax: i % 2 ? 17 : 12, ay: i % 2 ? -14 : -20, turn: Math.sin(k * Math.PI) * -16 + (k > 0.6 ? 14 * (k - 0.6) : 0) };
      if (i % 3 === 0) bowl.rattle(0.35);
      yield 0.07;
    }
    c.place(L, to);
  } else {
    bowl.taken = true;
    yield* c.leap({ x: to, y: L.y, host: L.host, ledge: L }, 26);
  }
  bowl.rattle(0.8);
  c.hold('sit');
  yield 0.3;
}
/** And out of it again. */
export function* out(c: Cat): Act {
  if (c.ledge?.kind !== 'bowl') return;
  const L = c.ledges().at(-1)!;
  const [l, r] = [L.l + 40 * c.size, L.r - 40 * c.size];
  const way = c.x - 84 * c.base > l ? -1 : 1;
  yield* c.leap({ x: clamp(c.x + way * rnd(62, 84) * c.base, l, r), y: L.y, host: L.host, ledge: L }, 24);
  c.bowl.taken = false;
  c.bowl.rattle(0.5);
}

/** One bite out of it. */
function bite(c: Cat, side: Side, by: number) {
  const f = c.bowl.food[side];
  if (!f) return;
  f.left = Math.max(0, f.left - by);
  c.swallowed(f);
  c.bowl.draw();
  c.bowl.rattle(0.25);
  const { x, y, z } = { x: c.bowl.half(side), y: c.bowl.y, z: c.bowl.z };
  const o = glass(c.host);
  c.puff('crumb', 4, { x: x - o.left, y: y - o.top - (56 - f.low - (1 - f.left) * 34) * z });
}
/** Hers: both halves of it. `till`: how much she leaves. */
function* eats(c: Cat, till = REST): Act {
  const { bowl } = c;
  const sides = ([0, 1] as Side[]).filter((s) => (bowl.food[s]?.left ?? 0) > till + 0.01);
  if (!sides.length) return;
  c.eating = true;
  // On four legs that don't carry her yet it would take her half a minute.
  c.hurry = c.day < 0 || c.day >= 24 ? 1 : 2.2;
  c.notice(bowl.x, bowl.y - 30, 1);
  c.hold('sit', { open: 1.2, pupil: 1, pout: 0 });
  yield 0.4;
  if (small(c)) {
    // The covers are as big as she is. She gets in, and pulls them down to where she can reach.
    yield* into(c, bowl.x);
    for (const side of sides) {
      const f = bowl.food[side];
      if (c.ledge?.kind !== 'bowl' || !f) return;
      yield* into(c, bowl.x + (side ? -5 : 5) * bowl.z);
      c.dir = side ? 1 : -1;
      yield 0.25;
      const reach = (8 + 31 * c.build.size / 0.76 * (c.base / 1)) * (0.76 * c.base / bowl.z);
      const low = clamp(58 - reach, 0, 26);
      for (let i = 1; i <= 5; i++) {
        c.hold('sit', { ax: 14, ay: -24 + i * 2, nx: 7, ny: -12 + i * 0.5, lookX: 0.8, lookY: -0.3 + i * 0.12, mouth: 0.3 });
        f.low = (low * i) / 5;
        bowl.draw();
        yield 0.07;
      }
      yield* nibble(c, side, till, 'sit', { nx: 9, ny: -11 }, { nx: 12, ny: -7 });
    }
    if (c.ledge?.kind !== 'bowl') return;
    c.hold('sit', { smile: 1, blep: 0.8 });
    yield 0.9;
    // With something open in front of it she stays in there.
    if (c.room.popup()) yield () => !c.room.popup();
    yield* out(c);
    // What's left of them comes up again without her on top.
    while (bowl.food.some((f) => f && f.low > 0)) {
      for (const f of bowl.food) if (f) f.low = Math.max(0, f.low - 4);
      bowl.draw();
      yield 0.04;
    }
  } else {
    for (const side of sides) {
      const s = side ? 1 : -1;
      yield* beside(c, s, 54, 'trot');
      if (c.mode !== 'ground' || !bowl.stands) return;
      c.hold('beg', { ax: 14, ay: -22, bx: 10, by: -21, nx: 8, ny: -11, lookY: 0.7, open: 1.1, pupil: 1 });
      yield 0.35;
      yield* nibble(c, side, till, 'beg', { ax: 14, ay: -22, bx: 10, by: -21, nx: 9, ny: -10 }, { ax: 14, ay: -22, bx: 10, by: -21, nx: 14, ny: -4 });
    }
    // Licks the rim, and it slides along with her.
    for (let i = 0; i < 4; i++) {
      c.hold('crouch', { nx: 15, ny: -2, lookY: 0.6, blep: 1, lid: 0.5, wag: 6 });
      yield 0.16;
      bowl.push(c.dir * 2.5);
      c.x += c.dir * 2.5;
      c.hold('crouch', { nx: 15, ny: -6, lookY: 0.4, lid: 0.5, wag: 6 });
      yield 0.2;
    }
  }
}
function* nibble(c: Cat, side: Side, till: number, stance: 'sit' | 'beg', up: Partial<Pose>, down: Partial<Pose>): Act {
  const { bowl } = c;
  const f = bowl.food[side];
  if (!f) return;
  const n = till > 0.5 ? 4 : 7;
  const by = (f.left - till) / n;
  for (let i = 0; i < n && f.left > till + 0.01 && bowl.food[side] === f; i++) {
    c.hold(stance, { ...down, lookY: 1, mouth: 1, tilt: 12 });
    yield 0.12;
    bite(c, side, by);
    c.hold(stance, { ...up, smile: 1, mouth: i % 2 ? 0 : 0.3 });
    yield 0.28;
  }
}
function* dines(c: Cat): Act {
  yield* eats(c);
  // Someone may have taken it away while she was at it.
  if (!c.bowl.full || c.bowl.due || c.mode !== 'ground') return;
  c.hold('sit', { smile: 1, blep: 0.7, tilt: 8 });
  c.puff('heart', 2);
  yield 1.2;
  c.hold('loaf', { smile: 1 });
  yield 1.4;
}
/** It's midnight, and the other half isn't coming. */
function* finishes(c: Cat): Act {
  yield* eats(c, 0);
  if (c.mode === 'ground') {
    c.hold('sit', { blep: 0.6 });
    yield 0.6;
  }
}

/** One half isn't dinner. She looks at the empty one, and then at you. */
function* waits(c: Cat): Act {
  const { bowl } = c;
  const side = bowl.food[0] && !bowl.food[1] ? 1 : bowl.food[1] && !bowl.food[0] ? -1 : pick([-1, 1] as const);
  yield* beside(c, side);
  if (c.mode !== 'ground' || !bowl.stands) return;
  for (let i = 0; i < 2; i++) {
    c.hold('sit', { lookX: 0.8, lookY: 0.8, pupil: 1 });
    yield rnd(0.9, 1.5);
    c.hold('sit', { ...SORRY, tilt: i ? -8 : 9 });
    yield rnd(1.3, 2.2);
  }
  if (chance(0.6)) {
    // It's empty. Listen.
    c.hold('sit', { lookX: 0.8, lookY: 0.7 });
    yield* c.paw(22, -16, chance(0.5) ? 3 : 2, () => bowl.rattle(0.9), 0.3);
    c.hold('sit', { ...SORRY, tilt: 7 });
    yield 1.6;
  }
}
/** There's room in it, so there she is. */
function* sitsIn(c: Cat): Act {
  const { bowl } = c;
  const x = bowl.food[0] ? 1 : bowl.food[1] ? -1 : 0;
  yield* into(c, bowl.x + x * 21 * bowl.z);
  if (c.ledge?.kind !== 'bowl') return;
  if (c.blind) {
    c.hold('curl');
    yield rnd(4, 8);
  } else {
    c.hold('sit', { ...SORRY, tail: 200, curl: 12 });
    for (let i = 0; i < 4; i++) {
      c.mods = { ...SORRY, tilt: pick([-9, 0, 9]), ...(chance(0.4) ? { mouth: 0.75, pout: 0, ny: -16 } : {}) };
      yield c.mods.mouth ? 0.5 : rnd(1, 1.8);
    }
  }
  yield* out(c);
}
/** At you, with everything she has. */
export function* begs(c: Cat): Act {
  c.hold('sit', { ...SORRY });
  yield 0.5;
  for (let i = 0; i < Math.round(rnd(2, 3)); i++) {
    c.mods = { ...SORRY, pout: 0, mouth: 0.85, ny: -16.5, tilt: -6 };
    c.bump(-0.08);
    yield 0.42;
    c.mods = { ...SORRY, tilt: i % 2 ? 7 : -4 };
    yield rnd(0.6, 1);
  }
  yield 0.6;
}
/** Over here. */
function* shoves(c: Cat): Act {
  const { bowl } = c;
  const side = bowl.off < -20 ? -1 : 1;
  yield* beside(c, side, 52);
  if (c.mode !== 'ground' || !bowl.stands) return;
  for (let i = 0; i < 2; i++) {
    c.hold('crouch', { nx: 14, ny: -5, earL: 18, earR: 18, lid: 0.2, slant: 0.4, pout: 1 });
    yield 0.25;
    bowl.push(-side * 16 * c.base);
    c.roll(-side * 150);
    c.puff('dust', 2);
    yield 0.11 * c.base;
    c.roll(0);
    c.halt();
    yield 0.35;
  }
  c.hold('sit', { ...cross, lookX: 0 });
  yield 1.8;
}
/** Her back to you. */
export function* sulks(c: Cat, secs = rnd(4, 8)): Act {
  c.look = null;
  const loaf = chance(0.4);
  c.hold(loaf ? 'loaf' : 'sit', { tail: 180, curl: 9, wag: 20, beat: 4 });
  c.back = true;
  try {
    yield secs * 0.45;
    // Are you still there?
    c.over = { ...c.over, ...cross, earL: 26, earR: 26 };
    c.peeks = true;
    yield rnd(0.9, 1.4);
    c.peeks = false;
    c.bump(0.1);
    yield secs * 0.55;
  } finally {
    c.back = c.peeks = false;
    c.over = {};
  }
  yield 0.3;
}

/** Three days. She turns her back, and then she packs. */
export function* goes(c: Cat): Act {
  const f = c.ledges().at(-1)!;
  if (c.ledge?.kind === 'bowl') yield* out(c);
  else if (c.ledge && c.ledge.kind !== 'floor') yield* c.go(f, clamp(at(c, c.screen().x), f.l + 50, f.r - 50), 'walk');
  if (c.mode !== 'ground') return;
  if (!c.packed) yield* sulks(c, 3);
  const way = c.wayOut();
  c.dir = way;
  if (!c.packed) {
    c.hold('stand', { ...cross });
    yield 0.6;
    c.hold('crouch', { ...cross, nx: 12, ny: -4 });
    yield 0.4;
    c.packed = 1;
  }
  c.prop = bindle;
  c.propBehind = true;
  c.bump(-0.2);
  c.hold('stand', { ...cross });
  yield 0.7;
  const L = c.ledges().at(-1)!;
  c.ledge = { ...L, l: L.l - 400, r: L.r + 400 };
  const end = way < 0 ? L.l - 60 * c.size : L.r + 60 * c.size;
  // Halfway there she stops. Last chance.
  if (c.packed < 2) {
    yield* c.walk(c.x + (end - c.x) * 0.55, 'walk', { ...cross, ny: -11 });
    if (c.mode !== 'ground') return;
    c.packed = 2;
    c.hold('stand', { ...cross, ny: -13 });
    yield 0.9;
  }
  yield* c.walk(end, 'walk', { ...cross, ny: -9 });
  c.went();
}
/** With everything she owns, as if nothing happened. Nearly. */
export function* comes(c: Cat): Act {
  const way = c.wayOut();
  const L = c.ledges().at(-1)!;
  // Something came up when she was nearly there.
  const again = c.returning;
  if (again && c.ledge?.kind !== 'floor') yield* c.go(L, clamp(at(c, c.screen().x), L.l + 50, L.r - 50), 'walk');
  if (!again) {
    c.place({ ...L, l: L.l - 400, r: L.r + 400 }, way < 0 ? L.l - 50 * c.size : L.r + 50 * c.size);
    c.snap('stand');
    c.root.style.removeProperty('visibility');
  }
  c.returning = true;
  c.prop = bindle;
  c.propBehind = true;
  c.dir = way < 0 ? 1 : -1;
  const to = c.bowl.stands ? at(c, c.bowl.x) - 74 * c.base : (L.l + L.r) / 2;
  if (!again) {
    yield* c.walk(L.l + (way < 0 ? 30 : L.r - L.l - 30), 'walk', { ny: -9, lid: 0.25, slant: -0.5 });
    yield 0.6;
  }
  yield* c.walk(to, 'walk', { ny: -10, lid: 0.25, slant: -0.4 });
  if (c.mode !== 'ground') return;
  c.returning = false;
  c.ledge = c.ledges().at(-1)!;
  c.prop = null;
  c.puff('dust', 5);
  c.hold('sit', { shock: 0.6, lookX: 0 });
  yield 0.6;
  c.hold('sit', { smile: 1, tilt: 8, lookX: 0 });
  c.puff('heart', 3);
  yield 1.4;
}

export function* wakes(c: Cat): Act {
  c.calm = false;
  c.hold('loaf', { earL: -8, earR: -8, open: 1.15, pupil: 1 });
  c.bump(0.2);
  yield 0.5;
  c.hold('stretch');
  yield 0.7;
}

/** What she'd do about dinner now, if anything. */
export function meal(c: Cat): Act | null {
  const { supper, bowl, mood } = c;
  if (!supper || c.room.busy()) return null;
  if (supper.gone) return goes(c);
  c.packed = 0;
  if (c.returning) return comes(c);
  const here = bowl.stands;
  if (here && c.finishing) return finishes(c);
  if (here && bowl.due) return dines(c);
  if (bowl.expecting) return null;
  const one = !!bowl.food[0] !== !!bowl.food[1];
  if (here && bowl.full) return chance(0.12) ? naps(c) : null;
  if (c.blind) return here && chance(0.25) ? sitsIn(c) : null;
  if (mood === 3) return chance(0.62) || !here ? sulks(c) : pick([shoves, sitsIn, begs])(c);
  if (mood === 2) return !here ? (chance(0.5) ? begs(c) : null) : chance(0.75) ? pick([waits, sitsIn, begs, shoves])(c) : null;
  if (mood === 1) return !here ? (chance(0.15) ? begs(c) : null) : chance(0.45) ? pick([waits, waits, sitsIn, begs])(c) : null;
  if (!here) return null;
  return chance(one ? 0.3 : 0.06) ? (chance(small(c) ? 0.5 : 0.15) ? sitsIn(c) : waits(c)) : null;
}
/** Next to what's left of it. */
function* naps(c: Cat): Act {
  yield* beside(c, pick([-1, 1] as const), 66);
  if (c.mode !== 'ground') return;
  c.hold('curl');
  yield 0.8;
  c.calm = true;
  for (let i = 0; i < Math.round(rnd(4, 9)); i++) {
    c.puff('z');
    yield 1.4;
  }
  c.calm = false;
  c.hold('stretch');
  yield 1;
}
/** You, while she's in a mood. `null`: as always. */
export function snubs(c: Cat, n: number): Act | null {
  if (c.mood === 3) return n >= 3 ? flee(c) : (function* (): Act {
    c.bump(0.15);
    c.hold('sit', { ...cross, lookX: 0 });
    yield 0.7;
    yield* sulks(c, 3);
  })();
  return c.mood === 2 || (c.mood === 1 && chance(0.4)) ? begs(c) : null;
}

/** By name, for trying them out. */
export const TRYOUT = { waits, sitsIn, begs, shoves, sulks, dines, naps };
