import { bySize } from '../data/mood';
import type { Mood } from '../data/types';
import { buildAt, FITS, JUMPS, SEES, WALKS } from './ages';
import { Body, GRAVITY, chance, clamp, pick, rnd, type Act, type Ledge, type Prop } from './body';
import type { Cat } from './cat';
import { built, RED, type Pose } from './draw';
import { faceAt } from './mood';
import { arm, balloon, board, carton, catchOf, claws, fishing, flake, moth, umbrella, yarn } from './props';
import { Copy, Thing, all, east, glass, hop, press, sway } from './room';

// Everything it can do. A trick is a little film: each `yield` waits, and the cat tidies up after it, also when it's cut short.

export interface Trick {
  name: string;
  /** How often, next to the others. 0: only when it's called for. */
  w: number;
  /** Not until you've been still for this many seconds. */
  idle?: number;
  /** For while a popup is open. */
  popup?: boolean;
  rare?: boolean;
  /** What she must have been given first. */
  needs?: string;
  /** From which day of its life, and until when. With an end, it's something only a kitten does. */
  from?: number;
  to?: number;
  /** What it needs from the page, if it's there. */
  can?: (c: Cat) => unknown;
  run: (c: Cat, what: any) => Act;
}
export const TRICKS: Trick[] = [];
export const trick = (name: string, w: number, run: (c: Cat) => Act, more: Partial<Trick> = {}) => TRICKS.push({ name, w, run, ...more });
/** One that needs something from the page. */
const with_ = <T>(name: string, w: number, can: (c: Cat) => T | null | undefined | false, run: (c: Cat, what: T) => Act, more: Partial<Trick> = {}) => TRICKS.push({ name, w, can, run, ...more });

// ---------------------------------------------------------------------------
// What tricks are made of
// ---------------------------------------------------------------------------

const box = glass;
export const floorOf = (c: Cat) => c.ledges().at(-1)!;
/** Rows of covers, with at least this many. */
const rows = (c: Cat, n = 2, most = 210) => c.ledges().filter((L) => L.els.length >= n && L.els.every((e) => e.classList.contains('cover') && box(e).width <= most));
/** The part of an edge that's on the screen, in its own numbers. */
export function seen(c: Cat, L: Ledge, pad = 20): [number, number] {
  const o = box(L.host).left;
  // Far enough from the sides of the screen for all of it to be on it.
  const side = Math.max(pad, 38 * c.size);
  const l = Math.max(L.l + pad, (L.kind === 'corner' ? 0 : c.room.left()) + side - o);
  const r = Math.min(L.r - pad, east() - side - o);
  return l < r ? [l, r] : [(L.l + L.r) / 2, (L.l + L.r) / 2];
}
export const somewhere = (c: Cat, L: Ledge) => rnd(...seen(c, L));
/** The first edge under something. */
function under(c: Cat, r: DOMRect, most = 250): Ledge | null {
  const x = r.left + r.width / 2;
  return c.ledges().filter((L) => {
    const o = box(L.host);
    const y = o.top + L.y;
    return y >= r.bottom - 4 && y - r.bottom < most * c.size && x > o.left + L.l - 6 && x < o.left + L.r + 6;
  }).sort((a, b) => c.on(a).y - c.on(b).y)[0] ?? null;
}
/** Where a place on the screen is, along an edge. */
const along = (L: Ledge, x: number) => x - box(L.host).left;

export function* jump(c: Cat, dx: number, high: number, quick = true): Act {
  const L = c.ledge;
  if (!L || c.mode !== 'ground') return;
  if (c.blind) {
    // It would if it could.
    c.bump(-0.3);
    yield 0.24;
    return;
  }
  yield* c.leap({ x: clamp(c.x + dx, L.l + 8, L.r - 8), y: L.y, host: L.host, ledge: L }, high, quick);
}
/** Jumps at a point on the screen, and comes down where it may. A kitten doesn't always get there. */
function* fling(c: Cat, x: number, y: number, hit?: () => void): Act {
  if (c.mode !== 'ground') return;
  const p = c.screen();
  if (Math.abs(x - p.x) > 4) c.dir = x > p.x ? 1 : -1;
  c.look = { x, y };
  c.hold('crouch', { squash: 0.18 });
  yield 0.17;
  const far = Math.max(p.y - y - 34 * c.size, 14);
  const up = Math.min(far, c.spring || 44 * c.base);
  const vy = -Math.sqrt(2 * GRAVITY * up);
  c.hold('leap', { ax: 20, ay: -36, bx: 15, by: -33, squash: -0.12 });
  c.puff('dust', 3);
  const vx = ((x - p.x) * GRAVITY) / -vy;
  c.drop(c.spring === Infinity ? vx : clamp(vx, -500, 500), vy);
  let did = false;
  yield () => {
    if (!did && c.vy > -40) {
      did = true;
      if (up > far - 12) hit?.();
      c.look = null;
      c.hold('fall', { shock: 0 });
    }
    return c.mode !== 'air';
  };
  yield 0.18;
}
/** Eases a thing to a place. */
function* slide(t: Thing, x: number, y: number, secs: number, also?: (k: number) => void): Act {
  const x0 = t.x;
  const y0 = t.y;
  const t0 = performance.now();
  for (let k = 0; k < 1;) {
    k = Math.min(1, (performance.now() - t0) / 1000 / secs);
    const e = k * k * (3 - 2 * k);
    t.x = x0 + (x - x0) * e;
    t.y = y0 + (y - y0) * e;
    also?.(e);
    yield undefined;
  }
}
export const add = <T extends Thing>(c: Cat, t: T): T => {
  c.things.add(t);
  return t;
};
const lose = (c: Cat, t: Thing) => {
  t.remove();
  c.things.delete(t);
};
function* home(c: Cat, t: Copy, secs?: number): Act {
  yield* t.fly(secs);
  lose(c, t);
}
/** How far a thing is from its paw, and which way, in its own numbers. Under 0: it's touching it. */
function reachOf(c: Cat, t: Thing) {
  const s = c.size;
  const own = built(c.pose, c.build);
  const paw = c.screen(c.x + own.ax * c.dir * s, c.y + (own.ay - 2) * s);
  const o = box(t.host);
  const x = o.left + t.cx;
  const y = o.top + t.cy;
  const feet = c.screen();
  return { gap: Math.hypot(x - paw.x, y - paw.y) / s - Math.min(t.w, t.h) / 2 / s - 3.5, ahead: ((x - feet.x) * c.dir) / s, up: (y - feet.y) / s };
}
/** Goes for a thing with its paw. It gets hit when the paw is there, and not at all if it isn't. */
function* strike(c: Cat, t: Thing, hit: () => void): Generator<number | (() => boolean) | undefined, boolean, unknown> {
  const was = c.mods;
  // Shorter legs have to go further.
  const { len } = c.build;
  const own = built(c.pose, c.build);
  const low = own.sy / Math.min(-4, c.pose.sy);
  c.mods = { ...was, ax: clamp((reachOf(c, t).ahead / len) * 0.55, 6, 15), ay: -21 };
  yield 0.1;
  const until = c.now() + 0.3;
  let got = false;
  yield () => {
    const q = reachOf(c, t);
    c.mods = { ...was, ax: clamp(q.ahead / len + 2, 8, 27), ay: clamp(q.up / low + 2, -24, 1) };
    if (q.gap < 0) {
      got = true;
      hit();
    }
    return got || c.now() > until;
  };
  // The paw goes on for a bit.
  c.mods = { ...c.mods, ax: (c.mods.ax ?? 14) + 4, ay: (c.mods.ay ?? -4) - 3 };
  yield 0.09;
  c.mods = was;
  return got;
}
/** After something that rolls, until it's lying in front of its paws. */
function* fetch(c: Cat, t: Thing, L: Ledge, secs = 5): Act {
  const [l, r] = [L.l + 12, L.r - 12];
  const end = c.now() + secs;
  const at = () => c.x + (box(t.host).left - box(c.host).left + t.cx - c.x);
  while (c.mode === 'ground' && c.now() < end) {
    const x = at();
    const gap = Math.abs(x - c.x) / c.size;
    const low = t.y > t.floor - t.h - 6;
    if (low && Math.abs(t.vx) < 26 && gap > 12 * c.build.len && gap < 25 * c.build.len) break;
    // Where it's going to be, not where it is.
    const stop = clamp(x + (t.rolls ? t.vx / t.drag : t.vx * 0.12), l, r);
    const side = c.x < stop ? -1 : 1;
    const arm = 18 * c.size * c.build.len;
    let to = stop + side * arm;
    if (to < l || to > r) to = stop - side * arm;
    if (Math.abs(to - c.x) > 5) yield* c.walk(to, Math.abs(to - c.x) > 90 * c.size && chance(0.7) ? 'run' : 'trot');
    else {
      c.hold('crouch');
      yield 0.08;
    }
  }
  if (c.mode === 'ground') yield* c.turnTo(at());
}
/** Kicks something round about. */
function* play(c: Cat, t: Thing, L: Ledge, n = 4): Act {
  const [l, r] = seen(c, L, 8);
  Object.assign(t, { gravity: 1700, floor: L.y, l, r, drag: 2.1 });
  c.each = () => {
    const o = box(t.host);
    c.look = { x: o.left + t.cx, y: o.top + t.cy };
  };
  if (c.ledge !== L) yield* c.go(L, clamp(t.cx + rnd(-50, 50), l, r), 'trot');
  for (let i = 0; i < n && c.mode === 'ground'; i++) {
    yield* fetch(c, t, L);
    if (c.mode !== 'ground') break;
    if (chance(0.4)) yield* wiggle(c, 0.45);
    c.hold('crouch');
    yield* strike(c, t, () => {
      t.vx = c.dir * rnd(170, 430);
      t.vy = -rnd(90, 330);
      t.spin = c.dir * rnd(200, 600);
    });
    yield rnd(0.25, 0.6);
  }
  c.each = null;
  c.look = null;
}
function* wiggle(c: Cat, secs: number): Act {
  c.hold('crouch', { hy: -15.5, tail: 226, wag: 18, beat: 6 });
  for (let t = 0; t < secs; t += 0.09) {
    c.mods = { ...c.mods, hx: -13 + (Math.round(t / 0.09) % 2 ? 1.8 : -1.8) };
    yield 0.09;
  }
}
function* yawn(c: Cat): Act {
  c.mods = { ...c.mods, mouth: 1, smile: 1, tilt: -9, earL: 22, earR: 22 };
  yield 0.95;
  c.mods = { ...c.mods, mouth: 0, smile: 0, tilt: 0, earL: 0, earR: 0 };
  yield 0.2;
}
function* dizzy(c: Cat, secs = 1.5): Act {
  c.puff('star', 3);
  c.hold('sit', { lid: 0.42, lookX: 0 });
  for (let t = 0; t < secs; t += 0.3) {
    c.mods = { ...c.mods, tilt: Math.round(t / 0.3) % 2 ? 13 : -13, nx: Math.round(t / 0.3) % 2 ? 6 : 1 };
    yield 0.3;
  }
}
/** Nothing happened. */
function* innocent(c: Cat): Act {
  c.look = null;
  c.hold('sit', { lookX: -1, lookY: -0.5, tilt: -6 });
  yield 0.8;
  c.mods = { lookX: 1, lookY: -0.5, tilt: 6 };
  c.puff('note');
  yield 0.8;
}
function* giggle(c: Cat): Act {
  c.hold('sit', { smile: 1, ax: 11, ay: -21, mouth: 0.25 });
  for (let i = 0; i < 6; i++) {
    c.bump(0.12);
    yield 0.13;
  }
}
/** Which covers are close to where it stands, on whatever row. */
const near = (c: Cat, reach = 170) => {
  const p = c.screen();
  return c.room.covers(30, 260).map((e) => ({ e, r: box(e) })).map((q) => ({ ...q, dx: q.r.left + q.r.width / 2 - p.x, dy: q.r.top + q.r.height / 2 - p.y })).filter((q) => Math.hypot(q.dx, q.dy) < reach * c.size);
};

// ---------------------------------------------------------------------------
// Coming in, falling, and you
// ---------------------------------------------------------------------------

export function* arrive(c: Cat): Act {
  const ledges = c.ledges();
  const floor = ledges.at(-1)!;
  const others = ledges.filter((L) => L.r - L.l > 46 * c.size && L !== floor && L.kind !== 'corner');
  // With something to say about what you did she's there at once, where you're looking.
  const L = !c.owes && others.length && chance(0.6) ? pick(others) : floor;
  const x = somewhere(c, L);
  if (c.blind) {
    // Found asleep, next to her bowl where that is.
    c.extras = { ...c.extras, behind: true };
    const near = c.bowl.wanted ? c.bowl.x - rnd(70, 110) * c.base - c.on(floor).x : x;
    c.place(floor, clamp(near, c.room.left() + 60, east() - 60));
    c.snap('curl', { sink: 44 });
    c.root.style.removeProperty('visibility');
    c.hold('curl');
    yield 0.5;
    c.extras = { ...c.extras, behind: false };
    return;
  }
  const how = c.owes ? 1 : c.day >= 0 && c.day < 24 ? rnd(0.24, 1) : Math.random();
  if (how < 0.24) {
    c.into(c.sky);
    c.x = c.on(L, x).x;
    c.y = -30;
    c.snap('fall');
    yield* tumble(c, rnd(-40, 40));
    return;
  }
  // In from the side, if the floor goes on that far.
  if (how < 0.5 && floor.kind === 'floor') {
    const side = chance(0.5) && !c.room.left() ? -1 : 1;
    c.place(floor, side < 0 ? floor.l - 40 * c.size : floor.r + 40 * c.size);
    c.snap('stand');
    c.root.style.removeProperty('visibility');
    if (chance(0.4)) {
      // First just its head.
      c.dir = side < 0 ? 1 : -1;
      yield* c.walk(side < 0 ? floor.l + 2 : floor.r - 2, 'walk');
      yield rnd(0.4, 1);
    }
    // That's far, on legs like that.
    const far = c.day >= 0 && c.day < WALKS ? clamp(c.x - side * rnd(70, 150), ...seen(c, floor)) : somewhere(c, floor);
    yield* c.walk(far, pick(['walk', 'trot', 'run'] as const));
    return;
  }
  yield* c.popUp(L, x);
}

/** Over something she can't stand on: next to a popup, or in front of Messages. Off it with one leap, and back where she can. */
export function* off(c: Cat): Act {
  c.root.style.removeProperty('visibility');
  c.moveTo(c.room.over);
  const L = c.ledges().at(-1)!;
  const [l, r] = seen(c, L);
  const at = along(L, c.screen().x);
  const x = clamp(at > r ? r - rnd(30, 100) * c.size : at < l ? l + rnd(30, 100) * c.size : at, l, r);
  const to = c.on(L, x);
  const over = box(c.room.over);
  c.halt();
  c.vy = 0;
  c.ledge = null;
  c.mode = 'ground';
  yield* c.leap({ x: to.x - over.left, y: to.y - over.top, host: c.room.over, ledge: L }, rnd(26, 40) + Math.abs(x - at) * 0.14, true);
  c.moveTo(L.host);
  yield 0.12;
  c.hold('sit');
  yield rnd(0.3, 0.7);
}
/** Bounces off the sides until it lands. `false` if it never did. */
function* lands(c: Cat, vx: number, vy: number): Generator<number | (() => boolean) | undefined, boolean, unknown> {
  c.drop(vx, vy);
  let long = 0;
  yield () => {
    const p = c.screen();
    const side = 38 * c.size;
    if (p.x < side && c.vx < 40) c.vx = 40 + Math.abs(c.vx) * 0.5;
    if (p.x > east() - side && c.vx > -40) c.vx = -40 - Math.abs(c.vx) * 0.5;
    return c.mode !== 'air' || ++long > 300;
  };
  if (c.mode !== 'air') return true;
  c.root.style.visibility = 'hidden';
  c.mode = 'ground';
  return false;
}
/** What it was on is gone, or something new is there: one hop, and it stands on that. */
export function* aboard(c: Cat, vx = rnd(-55, 55), vy = -rnd(330, 450)): Act {
  c.root.style.removeProperty('visibility');
  vy *= Math.sqrt(c.build.size);
  // Not out of the top of the window.
  const over = Math.max(6, c.screen().y - 74 * c.size);
  vy = Math.max(vy, -Math.sqrt(2 * GRAVITY * over));
  // But high enough for the new floor, if that's above it.
  const rise = c.screen().y - c.room.foot();
  if (rise > -4) vy = Math.min(vy, -Math.sqrt(2 * GRAVITY * (rise + 44 * c.size)));
  c.hold('leap', { pupil: 1, squash: -0.1 });
  if (!(yield* lands(c, vx, vy)) || c.owes) return;
  yield 0.1;
  // And what have we here?
  const p = c.screen();
  c.notice(p.x < east() / 2 ? east() * 0.8 : east() * 0.2, p.y - 160, 1.1);
  c.hold(pick(['stand', 'sit'] as const), { ny: -16 });
  yield rnd(0.5, 1.1);
}
/** A popup comes up: onto its edge, or up with it. */
export function* climb(c: Cat): Act {
  const L = c.ledges().at(-1)!;
  const o = box(L.host);
  const y = o.top + c.room.rests(L);
  const p = c.screen();
  const x = clamp(p.x, o.left + L.l + 26 * c.size, o.left + L.r - 26 * c.size);
  if (c.day >= 0 && c.day < WALKS && c.mode === 'ground' && L.kind === 'sheet') {
    // It can't get up there. It gets taken along.
    const till = c.now() + 1.2;
    yield () => box(L.el!).top < c.screen().y + 2 || c.now() > till;
    if (!L.el!.isConnected) return;
    c.place(L, x - o.left);
    c.bump(0.2);
    c.hold('crouch', { earL: 30, earR: 30, lookY: 0.8, shock: 1 });
    yield 0.9;
    c.hold('loaf');
    yield 0.5;
    return;
  }
  if (c.mode === 'ground' && p.y > y - 6) yield* c.leap({ x: x - o.left, y: y - o.top, host: L.host, ledge: L }, clamp(y / c.size - 74, 5, 34), true);
  else {
    // It's above it: just let go.
    c.hold('leap', { pupil: 1 });
    if (!(yield* lands(c, (x - p.x) * 1.6, -Math.min(rnd(180, 300), Math.sqrt(2 * GRAVITY * Math.max(6, p.y - 74 * c.size)))))) return;
  }
  if (c.owes) return;
  c.hold('sit', { lookY: 1, lookX: 0.3 });
  yield rnd(0.8, 1.6);
}
/** At your finger, if that's close enough. */
export function* swat(c: Cat, x: number, y: number): Act {
  const p = c.screen();
  if (Math.abs(x - p.x) > 6) c.dir = x > p.x ? 1 : -1;
  c.look = { x, y };
  const ax = clamp((Math.abs(x - p.x) / c.size) * 0.9, 12, 30);
  const ay = clamp((y - p.y) / c.size + 4, -46, 6);
  c.hold(ay < -24 ? 'beg' : 'sit', { pupil: 1 });
  yield 0.09;
  yield* c.paw(ax, ay, pick([1, 2, 3]), () => c.bump(0.06), 0.15);
  if (chance(0.4)) {
    c.stare(0.36, 0.42);
    yield 0.7;
  } else {
    c.hold('sit', { tilt: pick([-12, 12]), pupil: 1 });
    yield 0.6;
  }
  c.look = null;
}
/** You tapped where there's nothing. There is now: a dot, and it has to have it. */
export function* chase(c: Cat, x: number, y: number): Act {
  const s = 11;
  const spot = document.createElement('i');
  const dot = document.createElement('i');
  dot.style.cssText = `display:block;height:100%;border-radius:50%;background:${RED}`;
  spot.append(dot);
  const t = add(c, new Thing(spot, c.room.air, x - s / 2, y - s / 2, s, s));
  dot.animate({ scale: [0, 1.5, 1] }, { duration: 180 });
  c.look = { x, y };
  const L = under(c, new DOMRect(x - 1, y - 1, 2, 2), 330) ?? floorOf(c);
  c.hold('crouch');
  yield 0.12;
  const from = clamp(along(L, x) + (c.screen().x < x ? -1 : 1) * rnd(20, 70) * c.size, ...seen(c, L));
  yield* c.go(L, from, 'run');
  if (c.mode !== 'ground') return;
  yield* c.turnTo(c.x + x - c.screen().x);
  yield* wiggle(c, 0.3);
  const p = c.screen();
  const gone = () => {
    dot.animate({ scale: [1, 0] }, { duration: 120, fill: 'forwards' });
    t.vy = 0;
  };
  if (y < p.y - 20) {
    let got = false;
    yield* fling(c, x, Math.max(y, p.y - 330 * c.size), () => { got = true; gone(); });
    if (!got && c.mode === 'ground') {
      // Too high. It could also just come down.
      c.look = { x, y };
      c.hold('sit', { ny: -16, mouth: 0.5 });
      yield 1.3;
      gone();
      yield 0.2;
    }
  } else {
    yield* c.paw(clamp(Math.abs(x - p.x) / c.size, 10, 26), clamp((y - p.y) / c.size, -20, 2), 1, gone);
    yield* jump(c, 0, 12);
  }
  if (c.mode !== 'ground') return;
  lose(c, t);
  c.look = null;
  // Under its paw? No.
  c.hold('crouch', { lookY: 1, lookX: 0.8, ny: -4 });
  yield 0.45;
  c.mods = { ...c.mods, ax: 21, ay: -7 };
  yield 0.4;
  c.hold('sit', { tilt: 13, lookX: 0, pupil: 1 });
  yield 0.6;
}
/** Never mind, then. */
export function* huh(c: Cat): Act {
  c.look = null;
  c.hold('sit', { tilt: 12, lookX: 0 });
  yield 0.7;
}
/** What it thinks of your stars. */
export function* judge(c: Cat, stars: number): Act {
  c.look = null;
  if (stars >= 4.5) {
    c.extras = { ...c.extras, hearts: true };
    c.hold('beg', { mouth: 0.4, lookX: 0 });
    c.puff('heart', 4);
    yield* jump(c, 0, 26);
    c.hold('beg', { smile: 0, lookX: 0 });
    yield 0.9;
  } else if (stars >= 3.5) {
    c.hold('sit', { smile: 1, tilt: 10, lookX: 0 });
    c.puff('note', 2);
    yield 1;
  } else if (stars >= 2.5) {
    c.hold('sit', { lid: 0.42, slant: 0, lookX: 0 });
    for (const t of [8, -8, 8, 0]) {
      c.mods = { ...c.mods, tilt: t };
      yield 0.22;
    }
  } else {
    c.hold('sit', { lid: 0.3, slant: -0.6, mouth: 0.7, blep: 1, earL: 32, earR: 32, tilt: -9, lookX: 0 });
    c.puff('sweat', 3);
    yield 0.9;
    if (stars < 1.5) {
      c.hold('flop', { lid: 0.5, blep: 1 });
      yield 1.1;
    }
  }
}

export function* tumble(c: Cat, vx = 0, vy = 0): Act {
  c.root.style.removeProperty('visibility');
  c.hold('fall');
  c.drop(vx, vy);
  let hard = 0;
  let long = 0;
  c.onLand = (v) => { hard = v; };
  try {
    yield () => {
      const p = c.screen();
      // It bounces off the sides.
      if ((p.x < 12 && c.vx < 0) || (p.x > east() - 12 && c.vx > 0)) {
        c.vx *= -0.55;
        c.bump(0.3);
      }
      return c.mode !== 'air' || ++long > 400;
    };
  } finally {
    c.onLand = null;
  }
  if (c.mode === 'air') {
    c.root.style.visibility = 'hidden';
    c.mode = 'ground';
    return;
  }
  if (hard > 1150 || Math.abs(vx) > 900) {
    c.hold('flop', { shock: 1 });
    yield 0.5;
    yield* dizzy(c, 1.2);
  } else yield 0.15;
  c.hold('sit');
  for (const a of [14, -14, 10, -10, 0]) {
    c.mods = { tilt: a, smile: 1 };
    yield 0.07;
  }
  c.mods = {};
  yield 0.3;
  if (chance(0.5)) yield* wash(c, 2);
}

/** In your hand. */
export function* caught(c: Cat): Act {
  c.hold('held', { shock: 1 });
  yield 0.45;
  while (c.mode === 'held') {
    c.hold('held', pick([{}, { smile: 1 }, { lid: 0.36, slant: 0.4 }, { mouth: 0.5 }, { blep: 1 }, { ax: 17, ay: 20, bx: -14, by: 21, shock: 1 }]));
    if (chance(0.35)) {
      for (let i = 0; i < 6 && c.mode === 'held'; i++) {
        const k = i % 2 ? 1 : -1;
        c.mods = { ...c.mods, cx: 4 + k * 7, dx: -8 - k * 6, ax: 10 + k * 6, bx: -5 + k * 5 };
        yield 0.1;
      }
    }
    yield rnd(0.4, 1.1);
  }
}

export function* petted(c: Cat, on: () => boolean): Act {
  if (c.mode !== 'ground') return;
  c.look = null;
  c.hold(pick(['sit', 'loaf'] as const), { smile: 1, earL: 16, earR: 16 });
  for (let i = 0; on(); i++) {
    if (i % 2 === 0) c.puff('heart');
    c.mods = { ...c.mods, tilt: i % 2 ? 11 : -11, turn: i % 2 ? 1 : -1 };
    if (i === 7) c.hold('flop', { smile: 1 });
    if (i === 16 && chance(0.55)) {
      // Enough is enough.
      c.hold('sit', { ...cross, earL: 30, earR: 30, wag: 26, beat: 6 });
      yield 0.8;
      c.mods = { ...c.mods, mouth: 1 };
      yield* c.paw(24, -14, 3, undefined, 0.12);
      yield* flee(c);
      return;
    }
    yield 0.4;
  }
  c.mods = { ...c.mods, tilt: 0, turn: 0 };
  c.puff('heart');
  yield 0.7;
}

/** Not amused. */
export const cross: Partial<Pose> = { lid: 0.4, slant: 0.7, pout: 1, earL: 24, earR: 24 };
export function* flee(c: Cat): Act {
  c.hold('stand', { shock: 1 });
  const L = c.ledge;
  if (L && c.mode === 'ground') {
    const p = c.screen().x;
    const [l, r] = seen(c, L);
    yield* c.walk(p < c.user.x ? l : r, 'run');
  }
  const other = c.ledges().filter((q) => Math.abs(c.on(q).y - c.screen().y) > 40);
  if (other.length && c.mode === 'ground') {
    yield* c.duck();
    yield 0.6;
    const q = pick(other);
    yield* c.popUp(q, somewhere(c, q), true);
  }
}

export function* hurt(c: Cat, x: number): Act {
  c.puff('bang');
  c.hold('fall');
  c.dir = x > c.screen().x ? 1 : -1;
  yield* jump(c, -c.dir * 26, 34);
  if (chance(0.45)) {
    c.hold('arch');
    yield 0.8;
  }
  if (chance(0.6)) yield* flee(c);
  else c.hold('sit', { ...cross, earL: 0, earR: 0 });
  yield 0.5;
}

/** You want what it was playing with. */
export function* oops(c: Cat): Act {
  if (c.mode !== 'ground') return;
  c.hold('stand', { shock: 1, earL: 24, earR: 24 });
  c.puff('sweat', 3);
  yield 0.5;
  yield* innocent(c);
}

export function* booped(c: Cat, n: number): Act {
  if (c.mode !== 'ground') return;
  c.look = null;
  c.bump(0.35);
  if (c.blind) {
    yield* hears(c, c.user.x);
    return;
  }
  if (n >= 9) {
    c.hold('flop', { lid: 0.5 });
    c.puff('star', 3);
    yield 2;
    return;
  }
  if (n >= 6) {
    c.hold('arch');
    yield 0.75;
    yield* flee(c);
    return;
  }
  if (n >= 4) {
    c.hold('sit', { ...cross, wag: 24, beat: 6 });
    yield 1.1;
    return;
  }
  const how = pick(['nose', 'hop', 'wave', 'blink', 'spin', 'bat', 'flop', 'blep'] as const);
  if (how === 'nose') {
    c.hold('sit', { smile: 1, ny: -11 });
    yield 0.22;
    c.hold('sit', { open: 1.2, blep: 1 });
    yield 0.7;
  } else if (how === 'hop') {
    c.puff('heart', 2);
    yield* jump(c, 0, 30);
    c.hold('sit', { smile: 1 });
    yield 0.5;
  } else if (how === 'wave') {
    c.hold('sit', { lookX: 0 });
    for (let i = 0; i < 4; i++) {
      c.mods = { lookX: 0, ax: i % 2 ? 27 : 20, ay: -33, smile: 1 };
      yield 0.17;
    }
  } else if (how === 'blink') {
    c.hold('sit', { lookX: 0, lid: 0.3 });
    yield 0.35;
    c.mods = { lookX: 0, smile: 1 };
    c.puff('heart');
    yield 0.8;
  } else if (how === 'spin') yield* round(c, 2);
  else if (how === 'bat') {
    c.hold('sit', { lookX: 0.6 });
    yield* c.paw(24, -24, 3, undefined, 0.13);
  } else if (how === 'flop') {
    c.hold('flop', { smile: 1 });
    c.puff('heart', 2);
    yield 1.5;
  } else {
    c.hold('sit', { blep: 1, tilt: 13, lookX: 0 });
    yield 1.1;
  }
  c.hold('sit');
  yield 0.3;
}

/** Pulls the face for how an album felt: one mood after the other, each for as long as it's much of the album. */
export function* feeling(c: Cat, mood: readonly Mood[]): Act {
  yield 0.15;
  for (const m of bySize(mood)) {
    const long = mood.length > 1 ? Math.max(1.2, m.share * 6) : 2.6;
    const loud = m.x > 0.62;
    for (let t = 0; t < long; t += loud ? 0.22 : 0.1) {
      const { mouth, lid, slant, lookX, lookY, open, pupil, pout, tilt, earL, earR, smile, blep } = faceAt(m.x, m.y, t);
      const p = { mouth, lid, slant, lookX, lookY, open, pupil, pout, tilt, earL, earR, smile, blep };
      // Loud is up and down with her head. Dark and loud is with her back up.
      if (loud) c.hold(m.y > 0.7 ? 'arch' : 'sit', { ...p, ny: Math.round(t / 0.22) % 2 ? -9 : -16 });
      else c.hold(m.x < 0.34 ? 'loaf' : 'sit', p);
      yield loud ? 0.22 : 0.1;
    }
  }
  c.hold('sit');
  yield 0.4;
}

/** Something happened in the app. */
export function feels(c: Cat, what: string, value = 0): Act | null {
  if (c.blind) return what === 'toast' ? null : warm(c, what === 'log' ? 4 : 2);
  if (what === 'log') return logged(c, value);
  if (what === 'play') return c.mood < 2 ? dance(c, () => c.playing) : null;
  if (what === 'like') return liked(c);
  if (what === 'toast') return (c.day < 0 || c.day >= WALKS) && chance(0.4) ? onToast(c) : null;
  if (what === 'new') return pricks(c);
  return null;
}
function* logged(c: Cat, rating: number): Act {
  yield 0.5;
  if (c.mode !== 'ground') return;
  if (rating >= 4.5) {
    c.extras = { ...c.extras, hearts: true };
    for (let i = 0; i < 4; i++) {
      c.puff('heart', 3);
      yield* jump(c, 0, 26 + i * 9);
    }
    c.hold('beg', { smile: 1 });
    c.puff('heart', 4);
    yield 1.2;
  } else if (rating >= 3) {
    yield* jump(c, 0, 30);
    c.hold('sit', { smile: 1, tilt: 9 });
    c.puff('note', 2);
    yield 1.1;
  } else if (rating > 0) {
    // As bad as that?
    c.hold('sit', { lid: 0.35, slant: -0.7, mouth: 0.7, blep: 1, earL: 30, earR: 30, tilt: -8 });
    yield 1.1;
    c.hold('sit', { smile: 1, ax: 9, ay: -30, bx: 1, by: -30, earL: 34, earR: 34 });
    yield 1;
    c.hold('flop', { lid: 0.5 });
    yield 1.2;
  }
}
function* liked(c: Cat): Act {
  c.hold('sit', { smile: 1, lookX: 0 });
  c.puff('heart', 3);
  yield 0.9;
}
function* pricks(c: Cat): Act {
  c.hold('stand', { ny: -17, open: 1.2 });
  c.puff('bang');
  yield 0.8;
}
/** Up onto the message, where it stays until that's gone. */
export function* onToast(c: Cat): Act {
  // From a cover behind it straight up: she can't be seen there.
  const behind = c.ledge?.kind === 'cover';
  yield behind ? 0.06 : 0.35;
  const e = all('.toast')[0];
  if (!e) return;
  const r = box(e);
  const x = behind ? clamp(c.screen().x + rnd(-20, 20), r.left + 40, r.right - 40) : rnd(r.left + 40, r.right - 40);
  yield* c.go(c.spot(e, r.top + 1, r.left, r.right, c.room.over), x, 'run');
  c.hold('sit', { lookY: 0.9 });
  yield 1.4;
  c.hold('loaf');
  yield 9;
}

// ---------------------------------------------------------------------------
// By itself
// ---------------------------------------------------------------------------

function* wash(c: Cat, n: number): Act {
  for (let i = 0; i < n; i++) {
    c.hold('sit', { ax: 10.5, ay: -21, tilt: 13, lid: 0.55, lookX: 0.7, lookY: 0.7, blep: 1 });
    yield 0.24;
    c.mods = { ...c.mods, blep: 0, ay: -25 };
    yield 0.2;
  }
}
// What you listened to is still going round in her head. Once a minute, see `choose`.
trick('feel', 0, (c) => feeling(c, c.album), { can: (c) => !c.blind && c.album.length > 0 });
trick('groom', 5, function* (c) {
  yield* wash(c, 4);
  for (let i = 0; i < 4; i++) {
    c.hold('sit', { ax: i % 2 ? 9 : 14, ay: i % 2 ? -34 : -24, smile: 1, tilt: 14, earR: i % 2 ? 40 : 0 });
    yield 0.24;
  }
  yield* wash(c, 2);
}, { popup: true });
trick('stretch', 4, function* (c) {
  c.hold('stretch');
  yield 1.2;
  c.hold('stand', { hx: -16, hy: -15, sy: -23, cx: -20, dx: -26, ny: -15, smile: 1 });
  yield 0.6;
  c.hold('stand');
  yield* yawn(c);
}, { popup: true });
trick('yawn', 3, function* (c) {
  c.hold(pick(['sit', 'loaf'] as const));
  yield* yawn(c);
  yield 0.6;
}, { popup: true });
trick('nap', 3, function* (c) {
  c.hold('loaf', { lid: 0.5 });
  yield 0.6;
  yield* yawn(c);
  for (let i = 0; i < 3; i++) {
    c.mods = { open: 0, ny: -7.5 };
    yield 0.7;
    c.mods = { open: 1 };
    yield 0.35;
  }
  c.hold('curl');
  yield 0.8;
  c.calm = true;
  const n = Math.round(rnd(9, 24));
  for (let i = 0; i < n; i++) {
    c.puff('z');
    if (chance(0.12)) for (let k = 0; k < 6; k++) {
      // Dreams of running.
      c.mods = { earL: k % 2 ? 14 : 0, tilt: k % 2 ? 9 : 6, slip: k % 2 ? 4 : 0 };
      yield 0.12;
    }
    c.mods = {};
    yield 1.35;
  }
  c.calm = false;
  c.hold('loaf', { lid: 0.4 });
  yield 0.5;
  c.hold('stretch');
  yield 1.1;
});
trick('blink', 4, function* (c) {
  c.hold('sit', { lookX: 0, lookY: 0.1 });
  yield 1;
  c.mods = { lookX: 0, lid: 0.55 };
  yield 0.35;
  c.mods = { lookX: 0, smile: 1 };
  yield 0.5;
  c.puff('heart');
  c.mods = { lookX: 0 };
  yield 0.7;
}, { popup: true });
trick('sly', 3, function* (c) {
  c.hold('loaf', { wag: 16, beat: 3 });
  c.stare();
  yield 2.6;
  yield* innocent(c);
}, { popup: true });
/** Round and round, on the spot. */
function* round(c: Cat, times: number): Act {
  c.hold('crouch', { nx: 7, ny: -8, tail: 300, curl: 10, wag: 5 });
  c.whirl(times);
  let i = 0;
  yield () => {
    if (++i % 14 === 0) {
      c.puff('dust');
      c.bump(0.05);
    }
    return !c.turning;
  };
}
trick('tail', 4, function* (c) {
  c.hold('stand', { lookX: -1, tail: 238, wag: 18, beat: 3 });
  yield 0.9;
  yield* wiggle(c, 0.4);
  yield* round(c, Math.round(rnd(4, 7)));
  yield* dizzy(c, 1.8);
  c.hold('flop', { lid: 0.4 });
  yield 0.8;
}, { popup: true });
trick('zoomies', 5, function* (c) {
  const L = floorOf(c);
  yield* wiggle(c, 0.6);
  c.puff('bang');
  yield* c.go(L, somewhere(c, L), 'run');
  const [l, r] = seen(c, L);
  let right = c.x < (l + r) / 2;
  for (let i = 0; i < Math.round(rnd(2, 4)); i++) {
    yield* c.walk(right ? r : l, 'run');
    if (chance(0.5)) yield* jump(c, right ? -40 : 40, 46);
    right = !right;
  }
  if (chance(0.5)) {
    // Straight into the edge of the screen.
    const wall = right ? L.r : L.l;
    c.roll(0);
    c.hold('stand', { ny: -8, nx: 12, tail: 190 });
    c.pace = 'run';
    yield* c.walk(right ? r + 12 : l - 12, 'run');
    c.x = wall + (right ? -16 : 16) * c.size;
    c.bump(0.6);
    all('.tabbar .tab, .tabbar a').forEach((e) => hop(e, 0, -3));
    yield* dizzy(c);
  } else {
    c.hold('loaf', { lid: 0.2, mouth: 0.4, blep: 1 });
    yield 1.6;
  }
});
trick('hiccups', 2.4, function* (c) {
  c.hold('sit');
  for (let i = 0; i < 5; i++) {
    yield rnd(0.5, 1);
    c.bump(-0.7);
    const e = c.ledge?.els.find((q) => { const r = box(q); const x = c.screen().x; return x > r.left && x < r.right; });
    if (e) hop(e, 0, -5, rnd(-2, 2));
    yield* jump(c, 0, 9);
    c.hold('sit', { open: 1.25, mouth: 0.3 });
  }
  yield 0.5;
  c.stare(0.3, 0.2);
  yield 0.8;
});
trick('sneeze', 3, function* (c) {
  c.hold('sit');
  for (let i = 0; i < 3; i++) {
    c.mods = { tilt: -7 - i * 4, ny: -15 - i, mouth: 0.25 + i * 0.2, lid: 0.3 + i * 0.12, slant: -0.4 };
    yield 0.4;
    c.mods = { tilt: -2, mouth: 0.1 };
    yield 0.2;
  }
  c.mods = { smile: 1, tilt: 22, nx: 9, ny: -9, mouth: 1 };
  c.flick('slip', 46);
  const head = c.headAt();
  c.puff('sweat', 7, { x: head.x + c.dir * 16 * c.size, y: head.y });
  for (const q of near(c)) {
    const d = Math.hypot(q.dx, q.dy);
    hop(q.e, (q.dx / d) * 9, (q.dy / d) * 9, rnd(-6, 6), d * 0.5);
  }
  yield 0.08;
  yield* jump(c, -c.dir * 46, 12);
  c.hold('sit', { shock: 1 });
  yield 0.8;
});
trick('apart', 4, function* (c) {
  // Half its face slides off, down to the floor.
  c.hold('sit', { lookX: 0.2 });
  yield 0.6;
  for (const slip of [1.7, 1.3, 2.4]) {
    c.mods = { slip, lookY: 0.4, pupil: 0.8 };
    yield 0.22;
  }
  c.mods = { slip: 5.4, pupil: 1, earL: 12 };
  yield 0.14;
  c.puff('dust', 5, { x: c.x + c.dir * 8 * c.size, y: c.y - 2 });
  for (const q of near(c, 90)) hop(q.e, 0, 3, 0, 60);
  yield 1;
  c.shutEyes(0.12);
  yield 0.5;
  // Gets it halfway up.
  c.mods = { slip: 3.4, tilt: -8, pupil: 1 };
  yield 0.4;
  c.mods = { slip: 5.4, pupil: 1 };
  yield 0.6;
  c.hold('crouch', { slip: 4 });
  yield 0.22;
  yield* jump(c, 0, 20);
  c.hold('sit', { slip: 0 });
  c.bump(0.2);
  yield 0.35;
  yield* innocent(c);
}, { popup: true });
trick('ghost', 2, function* (c) {
  c.hold('sit', { ny: -16.5 });
  const y = c.screen().y;
  const from = rnd(0.1, 0.3) * east();
  for (let i = 0; i < 9; i++) {
    c.look = { x: from + (i / 9) * east() * 0.7, y: y - 150 - Math.sin(i) * 40 };
    c.mods = { ny: -16.5, earL: rnd(0, 20), earR: rnd(0, 20) };
    yield 0.35;
  }
  const at = c.screen().x;
  c.look = { x: at + 40, y: y - 40 };
  c.hold('stand', { shock: 1, earL: 24, earR: 24 });
  yield 0.6;
  yield* c.walk(c.x - 40, 'walk', { shock: 1 }, true);
  c.hold('arch');
  yield 0.6;
  yield* flee(c);
});
trick('dig', 3, function* (c) {
  c.hold('crouch', { hy: -20, tail: 250, wag: 22, beat: 6 });
  c.extras = { ...c.extras, behind: true };
  for (let i = 0; i < 18; i++) {
    c.mods = { ...c.mods, ax: i % 2 ? 19 : 9, ay: i % 2 ? -5 : 2, bx: i % 2 ? 6 : 16, by: i % 2 ? 2 : -5, sink: i * 0.8 };
    c.puff('crumb', 2, { x: c.x + c.dir * 6 * c.size, y: c.y - 3 });
    yield 0.075;
  }
  c.hold('crouch', { sink: 66 });
  yield 0.9;
  const L = pick(c.ledges());
  yield* c.popUp(L, somewhere(c, L), true);
  for (const a of [16, -16, 12, -12]) {
    c.mods = { tilt: a, smile: 1 };
    c.puff('crumb', 2, { x: c.x, y: c.y - 40 * c.size });
    yield 0.08;
  }
});
trick('shades', 2, function* (c) {
  c.hold('sit', { lookX: 0 });
  yield 0.6;
  c.wears('shades');
  c.bump(0.2);
  c.mods = { lookX: 0, lookY: -0.3, tilt: -8, ny: -16 };
  yield 1.3;
  const L = c.ledge;
  if (L) yield* c.walk(somewhere(c, L), 'walk', { ny: -15, tail: 240 });
  c.hold('sit', { tilt: 8, ny: -16 });
  yield 1.6;
}, { popup: true, needs: 'shades' });
trick('cable', 5, function* (c) {
  // Somebody's headphones. It isn't sorry.
  c.hold('sit', { lid: 0.3, tilt: -7 });
  c.extras = { ...c.extras, cable: 1 };
  c.bump(0.1);
  yield 1.4;
  const chew = function* (n: number): Act {
    for (let i = 0; i < n; i++) {
      c.mods = { lid: 0.3, tilt: i % 2 ? -4 : -9, ny: i % 2 ? -13.6 : -14.8 };
      yield 0.17;
    }
  };
  yield* chew(6);
  c.mods = { lid: 0.34, tilt: -7, lookX: 0, lookY: 0 };
  yield 1.1;
  yield* chew(4);
  // All of it, like spaghetti.
  c.hold('sit', { open: 1.1, pupil: 1, ny: -16, lookX: 0 });
  let left = 1;
  c.each = (dt) => {
    left = Math.max(0, left - dt / 0.8);
    c.extras = { ...c.extras, cable: left };
  };
  yield () => left <= 0;
  c.each = null;
  c.extras = { ...c.extras, cable: undefined };
  c.mods = { open: 0, ny: -12 };
  c.bump(0.35);
  yield 0.7;
  c.mods = { lid: 0.3 };
  yield 0.9;
  // There was still something in it.
  for (let i = 0; i < 3; i++) {
    c.mods = { shock: i ? 0 : 1, mouth: 0.7, ny: -17, lookX: 0.2, pupil: 1 };
    c.bump(-0.2);
    c.puff('note', i ? 1 : 2);
    yield 0.16;
    c.mods = { lookX: 0, pupil: 0.9 };
    yield i ? 0.45 : 0.8;
  }
  yield* innocent(c);
}, { popup: true });
trick('beg', 2, function* (c) {
  c.hold('beg', { lookX: 0 });
  yield 0.9;
  for (let i = 0; i < 5; i++) {
    c.mods = { lookX: 0, ay: i % 2 ? -29 : -21, by: i % 2 ? -26 : -18, mouth: i % 2 ? 0.5 : 0 };
    yield 0.2;
  }
  yield 0.8;
}, { popup: true });
function* dance(c: Cat, on: () => boolean): Act {
  if (c.mode !== 'ground') return;
  if (c.has.has('phones')) c.wears('phones');
  if (c.has.has('shades') && chance(0.3)) c.wears('shades');
  c.hold('sit', { smile: 1 });
  c.bump(0.3);
  yield 0.4;
  for (let i = 0; on(); i++) {
    const k = i % 2 ? 1 : -1;
    const move = Math.floor(i / 8) % 5;
    if (move === 0) c.hold('sit', { smile: 1, tilt: 13 * k, ny: i % 2 ? -11 : -16 });
    else if (move === 1) c.hold('beg', { smile: 1, nx: 3 + 4 * k, tilt: 10 * k, ax: 13 + 5 * k, ay: -24 - 8 * k, bx: 11 - 3 * k, by: -24 + 8 * k, hx: -5 - 3 * k });
    else if (move === 2) {
      c.hold('stand', { smile: 1, hy: i % 2 ? -15 : -20, sy: i % 2 ? -21 : -16, tilt: 9 * k });
      if (i % 4 === 0) c.dir = -c.dir as 1 | -1;
    } else if (move === 3) c.hold('beg', { smile: 1, ax: 13, ay: i % 2 ? -44 : -30, bx: 3, by: i % 2 ? -30 : -44, squash: i % 2 ? 0.08 : -0.08, lookX: 0 });
    else {
      c.hold('crouch', { smile: 1, squash: 0.1 });
      if (i % 2) yield* jump(c, 0, 14);
    }
    c.bump(0.08);
    if (i % 3 === 0) c.puff('note');
    yield 0.24;
  }
  c.hold('sit', { smile: 1 });
  yield 0.5;
}
trick('dance', 2.5, function* (c) {
  let n = 0;
  yield* dance(c, () => n++ < 40);
});
trick('slowpoke', 3, function* (c) {
  // Somewhere else, for no reason at all.
  const all_ = c.ledges();
  const L = pick(all_);
  yield* c.go(L, somewhere(c, L), pick(['walk', 'walk', 'trot'] as const));
  if (chance(0.5)) {
    const M = pick(all_);
    yield 0.6;
    if (M.host.isConnected) yield* c.go(M, somewhere(c, M), 'trot');
  }
}, { name: 'wander', w: 16, popup: true });

// ---------------------------------------------------------------------------
// While it's little
// ---------------------------------------------------------------------------

/** Its legs went somewhere else. */
export function* spill(c: Cat): Act {
  if (c.mode !== 'ground') return;
  c.look = null;
  c.hold('flop', { shock: 1 });
  c.bump(0.2);
  c.puff('dust', 4);
  yield 0.7;
  c.hold('flop', { lid: 0.3 });
  yield 0.7;
  c.hold('crouch');
  yield 0.35;
}
/** Its eyes are still shut, but there's nothing wrong with its ears, or its voice. */
export function* hears(c: Cat, x: number): Act {
  if (c.mode !== 'ground') return;
  c.look = null;
  yield* c.turnTo(c.x + x - c.screen().x);
  c.hold('loaf', { ny: -13, tilt: -8 });
  yield 0.4;
  yield* squeal(c, Math.round(rnd(1, 3)));
}
function* squeal(c: Cat, n: number): Act {
  for (let i = 0; i < n; i++) {
    c.hold('loaf', { ny: -14, tilt: i % 2 ? 7 : -9, mouth: 1 });
    c.bump(-0.16);
    yield 0.42;
    c.mods = { ny: -12.5, tilt: i % 2 ? 4 : -5 };
    yield rnd(0.2, 0.4);
  }
  c.hold('loaf');
  yield 0.4;
}
/** Something nice happened. It doesn't know what, but it's warm. */
export function* warm(c: Cat, hearts: number): Act {
  if (c.mode !== 'ground') return;
  c.hold('loaf', { ny: -14, tilt: -8, mouth: 0.6 });
  c.puff('heart', hearts);
  yield 0.6;
  for (let i = 0; i < 6; i++) {
    c.mods = { ny: -12.5, tilt: i % 2 ? 8 : -8 };
    yield 0.24;
  }
  c.hold('curl');
  yield 1.2;
}
/** The year starts over, and so does it. */
export function* reborn(c: Cat, day: number): Act {
  try {
    if (c.mode === 'ground') {
      if (c.ledge?.kind !== 'floor') {
        // The page is new as well: what it stood on may already be gone.
        c.moveTo(c.sky);
        c.ledge = null;
        const f = floorOf(c);
        yield* c.leap({ x: clamp(along(f, c.screen().x), ...seen(c, f)), y: f.y, host: f.host, ledge: f }, 20, true);
      }
      yield* c.duck();
    }
    c.root.style.visibility = 'hidden';
    yield 1;
  } finally {
    c.age(day);
  }
  c.extras = { ...c.extras, behind: false };
  yield* arrive(c);
}
/** A short way from here, and not off the edge. */
const bit = (c: Cat, a: number, b: number) => {
  const [l, r] = seen(c, c.ledge ?? floorOf(c));
  const by = rnd(a, b) * c.base;
  const way = c.x + c.dir * by > r || c.x + c.dir * by < l || chance(0.25) ? -c.dir : c.dir;
  return clamp(c.x + way * by, l, r);
};
trick('crawl', 16, function* (c) {
  // On its belly, to wherever that is.
  for (let i = 0; i < Math.round(rnd(1, 3)); i++) {
    yield* c.walk(bit(c, 16, 44), 'walk', { ny: -7, tilt: 7 });
    for (const tilt of [-10, 9]) {
      c.hold('stand', { ny: -12, tilt });
      yield 0.5;
    }
  }
  c.hold('curl');
  yield 1.5;
}, { popup: true, to: SEES });
trick('squeal', 8, function* (c) {
  // Isn't anybody coming?
  yield* squeal(c, Math.round(rnd(2, 5)));
  c.hold('loaf', { ny: -12, tilt: 10 });
  yield 1.1;
}, { popup: true, to: 24 });
trick('toddle', 16, function* (c) {
  // Four legs is a lot.
  const to = bit(c, 60, 150);
  yield* c.walk((c.x + to) / 2, 'walk', { ny: -10, tilt: 6 });
  if (chance(0.6)) yield* spill(c);
  yield* c.walk(to, 'walk', { ny: -11, tilt: -6 });
  if (chance(0.3)) yield* spill(c);
  c.hold('sit', { tilt: 14, mouth: chance(0.5) ? 0.6 : 0 });
  yield 0.4;
  c.hold('sit', { tilt: 14, smile: 1 });
  yield 1.2;
}, { popup: true, from: SEES, to: WALKS });
trick('nod off', 7, function* (c) {
  // In the middle of what it was doing.
  yield* c.walk(bit(c, 20, 60), 'walk');
  c.hold('sit', { lid: 0.4 });
  yield 0.8;
  for (const ny of [-12, -10, -8]) {
    c.hold('sit', { open: 0, ny, tilt: (ny + 13) * 3 });
    yield 0.7;
    c.hold('sit', { lid: 0.3 });
    yield 0.35;
  }
  c.hold('sit', { open: 0, ny: -6, tilt: 18 });
  yield 0.5;
  c.hold('flop', { open: 0 });
  c.bump(0.25);
  c.calm = true;
  for (let i = 0; i < Math.round(rnd(3, 6)); i++) {
    c.puff('z');
    yield 1.35;
  }
  c.calm = false;
  c.hold('sit', { shock: 1 });
  c.puff('bang');
  yield 0.8;
  c.hold('sit', { tilt: -8 });
  yield 0.7;
}, { popup: true, from: SEES, to: 60 });
with_('too high', 7, (c) => c.room.ledges(c.size).some((L) => L.kind === 'cover' && c.on(L).y < c.screen().y - 70 * c.base), function* (c) {
  // Up there must be where everything is.
  const L = c.ledge ?? floorOf(c);
  const over = c.room.ledges(c.size).filter((q) => q.kind === 'cover' && c.on(q).y < c.screen().y - 70 * c.base).at(-1);
  if (!over) return;
  const x = c.screen().x;
  const at = c.on(over);
  c.look = { x: clamp(x + c.dir * 30, at.x + over.l, at.x + over.r), y: at.y };
  c.hold('sit', { ny: -16 });
  yield 1.2;
  for (let i = 0; i < Math.round(rnd(1, 3)) && c.mode === 'ground'; i++) {
    yield* wiggle(c, rnd(0.5, 1));
    yield* c.leap({ x: clamp(c.x + c.dir * 12 * c.base, L.l + 8, L.r - 8), y: L.y, host: L.host, ledge: L }, rnd(34, 52));
    yield* spill(c);
  }
  c.look = null;
  c.hold('sit', { lookX: 0, lid: 0.25, slant: -0.6 });
  yield 0.9;
  yield* squeal(c, 1);
}, { from: 10, to: WALKS, idle: 1 });
trick('practice', 6, function* (c) {
  // Jumping is mostly getting ready.
  for (let i = 0; i < Math.round(rnd(2, 4)); i++) {
    yield* wiggle(c, rnd(0.6, 1.2));
    yield* jump(c, bit(c, 40, 90) - c.x, 30, false);
    if (chance(0.35)) yield* spill(c);
    else {
      c.hold('sit', { smile: 1, ny: -16 });
      yield 0.7;
    }
  }
}, { from: 32, to: JUMPS, idle: 1 });
trick('skid', 7, function* (c) {
  // Too fast, too far.
  const L = floorOf(c);
  const [l, r] = seen(c, L);
  yield* c.go(L, c.screen().x < east() / 2 ? l : r, 'trot');
  yield* wiggle(c, 0.4);
  yield* c.walk(c.x < (l + r) / 2 ? r - 60 * c.size : l + 60 * c.size, 'run');
  c.hold('stretch', { shock: 1 });
  yield 0.12;
  yield* spill(c);
  if (chance(0.5)) yield* innocent(c);
  else {
    c.hold('sit', { lid: 0.42, slant: 0.5, tilt: -8 });
    yield 1.3;
  }
}, { from: JUMPS, to: FITS, idle: 1 });

// ---------------------------------------------------------------------------
// With what's on the page
// ---------------------------------------------------------------------------

with_('knock', 7, (c) => rows(c)[0] && pick(rows(c)), function* (c, L) {
  const i = Math.floor(Math.random() * (L.els.length - 1));
  const right = chance(0.5);
  const stand = L.els[right ? i : i + 1];
  const goes = L.els[right ? i + 1 : i] as HTMLElement;
  const r = box(stand);
  yield* c.go(L, along(L, right ? r.right - 9 * c.size : r.left + 9 * c.size));
  const g = box(goes);
  yield* c.turnTo(along(L, g.left + g.width / 2));
  c.hold('sit', { lookY: 0.6 });
  yield 0.7;
  c.stare();
  yield 0.9;
  const t = add(c, new Copy(goes, L.host));
  t.el.style.transformOrigin = right ? '100% 100%' : '0% 100%';
  const n = Math.round(rnd(2, 4));
  c.hold('sit', { lookY: 0.7, lid: 0.3, slant: 0.4 });
  for (let k = 0; k < n; k++) {
    yield* c.paw(21, 1, 1, () => {
      t.rot += (right ? 1 : -1) * rnd(3, 6);
      t.x += (right ? 1 : -1) * rnd(2, 5);
    });
    yield rnd(0.15, 0.6);
    if (k === n - 2) {
      c.stare();
      yield 0.6;
      c.hold('sit', { lookY: 0.7, lid: 0.3, slant: 0.4 });
    }
  }
  t.el.style.removeProperty('transform-origin');
  t.gravity = 1900;
  t.spin = (right ? 1 : -1) * rnd(50, 130);
  t.vx = (right ? 1 : -1) * rnd(20, 90);
  c.hold('crouch', { lookX: 1, lookY: 1, ny: -4 });
  yield 0.95;
  t.gravity = t.vy = t.vx = t.spin = 0;
  c.hold('sit');
  c.stare(0.2, 0.2);
  yield 1.1;
  yield* innocent(c);
  t.y = window.innerHeight + 30 - box(L.host).top;
  yield* home(c, t, 0.6);
  c.hold('stand', { shock: 1 });
  yield 0.5;
}, { idle: 2 });

with_('keys', 5, (c) => rows(c, 3)[0] && pick(rows(c, 3)), function* (c, L) {
  // Plays the row like a piano.
  const [l, r] = seen(c, L, 6);
  const right = Math.abs(c.x - l) < Math.abs(c.x - r) || c.ledge !== L;
  yield* c.go(L, right ? l : r);
  let on: Element | null = null;
  c.each = () => {
    const x = c.screen().x + c.dir * 8;
    const e = L.els.find((q) => { const b = box(q); return x > b.left && x < b.right; });
    if (e && e !== on && c.mode === 'ground') {
      on = e;
      hop(e, 0, 7);
      c.puff('note');
      c.bump(0.12);
    }
  };
  for (let i = 0; i < 2; i++) {
    yield* c.walk(i % 2 === (right ? 0 : 1) ? r : l, i ? 'run' : 'trot');
    yield 0.2;
  }
  c.each = null;
  c.hold('sit', { smile: 1 });
  yield 0.9;
}, { idle: 1 });

with_('stomp', 3, (c) => c.room.covers().length > 2, function* (c) {
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L), 'trot');
  c.hold('sit');
  c.stare();
  yield 0.8;
  yield* wiggle(c, 0.5);
  yield* jump(c, 0, 150, false);
  c.bump(0.8);
  c.puff('dust', 12);
  const p = c.screen();
  for (const e of [...all('.tabbar a'), ...c.room.covers(30, 400)]) {
    const r = box(e);
    const d = Math.hypot(r.left + r.width / 2 - p.x, r.top + r.height / 2 - p.y);
    hop(e, 0, -clamp(2600 / (d + 60), 4, 16), rnd(-5, 5), d * 0.55);
  }
  c.hold('crouch', { smile: 1 });
  yield 0.6;
  c.hold('sit', { smile: 1 });
  yield 1.1;
}, { idle: 3 });

with_('ride', 5, (c) => { const v = c.room.covers(54, 132); return v.length ? pick(v) : null; }, function* (c, e) {
  // A cover comes loose, turns out to be a record, and it rides it.
  const L = floorOf(c);
  const host = c.room.air;
  const t = add(c, new Copy(e, host));
  const spin = document.createElement('i');
  spin.style.cssText = 'position:absolute;left:42%;top:42%;width:16%;height:16%;border-radius:50%;background:#0b0b0c';
  t.el.append(spin);
  t.el.animate([{ borderRadius: '0' }, { borderRadius: '50%' }], { duration: 420, fill: 'forwards', easing: 'ease-in-out' });
  t.el.style.boxShadow = '0 0 0 2.5px #0b0b0c';
  const right = t.cx < east() / 2;
  c.look = { x: t.cx, y: t.cy };
  yield* slide(t, t.x, t.y - 12, 0.45, (k) => { t.rot = k * (right ? 90 : -90); });
  Object.assign(t, { gravity: 1900, floor: L.y, bounce: 0.35, rolls: true, l: c.room.left() + 4, r: east() - 4 });
  yield () => t.hits > 1 || t.y >= t.floor - t.h - 0.5;
  yield 0.35;
  if (c.ledge?.kind !== 'floor') yield* c.go(L, clamp(t.cx + (right ? -60 : 60), 20, east() - 20), 'run');
  yield* c.leap({ x: t.cx, y: t.y + 1, host, ledge: null }, 26);
  c.mode = 'ground';
  c.ledge = null;
  let way = right ? 1 : -1;
  let v = 0;
  c.dir = -way as 1 | -1;
  c.tread = 90;
  c.hold('stand', { tail: 250, wag: 16, beat: 5 });
  c.each = (dt) => {
    v = Math.min(210, v + 150 * dt);
    t.vx = way * v;
    c.x = t.cx;
    c.y = t.y + 1;
    c.dir = -way as 1 | -1;
    c.tread = 60 + v * 0.5;
  };
  let turns = 0;
  const t0 = c.now();
  yield () => {
    if ((way > 0 && t.x + t.w > t.r - 6) || (way < 0 && t.x < t.l + 6)) {
      way = -way;
      v = 20;
      turns++;
      c.bump(0.3);
    }
    return turns > 2 || c.now() - t0 > 9;
  };
  c.each = null;
  c.tread = 0;
  t.vx = 0;
  yield* jumpOff(c, L);
  c.hold('sit', { smile: 1 });
  yield* home(c, t, 0.7);
  yield 0.6;
}, { idle: 3 });
function* jumpOff(c: Cat, L: Ledge): Act {
  const [l, r] = seen(c, L);
  const x = clamp(along(L, c.screen().x) + (c.screen().x < east() / 2 ? 80 : -80), l, r);
  yield* c.leap({ x, y: L.y, host: L.host, ledge: L }, 24, true);
}

with_('juggle', 3, (c) => { const v = c.room.covers(40, 200); return v.length > 2 ? v : null; }, function* (c, all_) {
  const L = floorOf(c);
  yield* c.go(L, clamp(somewhere(c, L), 80, east() - 80), 'trot');
  const three = [...all_].sort(() => Math.random() - 0.5).slice(0, 3).map((e) => add(c, new Copy(e, c.room.air)));
  c.hold('beg', { lookY: -0.9, lookX: 0.2 });
  const size = 34 * c.base;
  const p = c.screen();
  const from = three.map((t) => ({ x: t.cx, y: t.cy }));
  let time = 0;
  c.each = (dt) => {
    time += dt;
    three.forEach((t, i) => {
      const k = clamp(time / 0.7 - i * 0.35, 0, 1);
      const e = k * k * (3 - 2 * k);
      const u = (time * 0.95 + i / 3) % 1;
      const up = u < 0.62;
      const w = up ? u / 0.62 : (u - 0.62) / 0.38;
      const x = p.x + (up ? 30 - 60 * w : -30 + 60 * w) * c.size;
      const y = p.y - (up ? 34 + Math.sin(w * Math.PI) * 88 : 34 - Math.sin(w * Math.PI) * 5) * c.size;
      t.x = from[i].x + (x - from[i].x) * e - t.w / 2;
      t.y = from[i].y + (y - from[i].y) * e - t.h / 2;
      t.scale = 1 + (size / t.w - 1) * e;
      t.rot = e * time * 160;
    });
    const beat = Math.sin(time * 18);
    c.mods = { lookY: -0.9, lookX: beat * 0.6, ax: 17, ay: -25 + beat * 6, bx: -9, by: -25 - beat * 6, smile: time > 3 ? 1 : 0 };
  };
  yield rnd(5, 7);
  c.each = null;
  c.hold('beg', { smile: 1, lookX: 0 });
  for (const t of three) yield* home(c, t, 0.4);
  c.hold('stand', { hy: -15, sy: -11, ny: -4, smile: 1 });
  yield 0.8;
}, { idle: 4, rare: true });

with_('moles', 4, (c) => rows(c, 2).length > 1, function* (c) {
  // Up here! No, here!
  yield* c.duck();
  let last: Element | null = null;
  for (let i = 0; i < Math.round(rnd(4, 7)); i++) {
    const L = pick(rows(c, 2));
    if (!L) break;
    const e = pick(L.els.filter((q) => q !== last && box(q).right < east() + 10 && box(q).left > c.room.left() - 10));
    if (!e) break;
    last = e;
    const r = box(e);
    c.place(L, along(L, r.left + r.width / 2));
    // Its tail to the inside, where there's something to hide it.
    c.dir = e === L.els[0] ? -1 : e === L.els.at(-1) ? 1 : pick([1, -1] as const);
    c.snap('sit', { sink: 66 });
    yield rnd(0.1, 0.4);
    const face = pick([{}, { blep: 1 }, { lid: 0.36, slant: 0.42 }, { shock: 1 }, { smile: 1 }]);
    c.hold('sit', { sink: pick([30, 30, 18]), lookX: 0, ...face });
    yield rnd(0.45, 0.95);
    c.hold('sit', { sink: 66 });
    yield 0.2;
  }
  const L = pick(c.ledges());
  yield* c.popUp(L, somewhere(c, L), false);
}, { idle: 1 });

with_('hang', 5, (c) => { const v = c.ledges().filter((L) => L.kind === 'cover' && c.on(L).y < c.room.foot() - 80 * c.size); return v.length ? pick(v) : null; }, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  c.hold('crouch', { lookY: 1, ny: -4 });
  yield 0.6;
  c.hold('hang', { shock: 1 });
  yield 0.5;
  for (let i = 0; i < 12; i++) {
    const k = i % 2 ? 1 : -1;
    c.hold('hang', { cx: 3 + 6 * k, dx: -8 - 6 * k, cy: 61 - 3 * k, turn: 4 * k, lookX: k, ...(i > 7 ? { slant: -0.6, lid: 0.2 } : {}) });
    yield 0.17;
  }
  if (chance(0.5)) {
    // One paw. None.
    c.hold('hang', { ax: 16, ay: 14, shock: 1, turn: 9 });
    yield 0.6;
    yield* tumble(c);
    return;
  }
  c.hold('hang', { sink: -14, smile: 1 });
  yield 0.25;
  c.hold('crouch');
  yield 0.2;
  c.hold('sit', { lid: 0.3 });
  yield 0.7;
});

with_('tail down', 4, (c) => { const v = c.ledges().filter((L) => L.kind === 'cover' && L.r - L.l > 90); return v.length ? pick(v) : null; }, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  c.hold('loaf', { tail: 118, curl: -4, wag: 17, beat: 1.5, cy: 1 });
  yield 1;
  c.stare(0.45, 0);
  yield 2.4;
  c.mods = { ...c.mods, open: 0 };
  yield 3;
});

with_('box', 9, (c) => { const v = all('.screen .day-plus, .screen .add-tile, .screen .ask-strip > i').filter((e) => { const r = box(e); return r.width > 40 && r.width < 200 && r.top > c.room.top() + 20 && r.bottom < c.room.foot() && c.screen().y - r.bottom < c.spring; }); return v.length ? pick(v) : null; }, function* (c, e) {
  // If it fits, it sits.
  const r = box(e);
  const L = c.spot(e, r.top, r.left, r.right);
  const bottom = { ...L, y: L.y + r.height - 2 } as Ledge;
  yield* c.go(bottom, (L.l + L.r) / 2, 'trot');
  c.hold('stand');
  yield* round(c, 2);
  c.hold('loaf', { squash: 0.12 });
  c.bump(0.3);
  yield 0.4;
  c.mods = { smile: 1 };
  yield 1.4;
  c.stare(0.4, 0);
  yield 1.6;
  c.calm = true;
  c.mods = { open: 0 };
  yield rnd(3, 7);
  c.calm = false;
}, { idle: 1 });

const STARS = '.screen .stars:not(.star-input) .ic';
with_('star', 6, (c) => {
  const v = all(STARS).filter((e) => { const r = box(e); return r.width > 11 && r.top > c.room.top() + 30 && r.bottom < c.room.foot() - 20 && under(c, r); });
  return v.length ? pick(v) : null;
}, function* (c, e) {
  const L = under(c, box(e))!;
  yield* c.go(L, along(L, box(e).left + rnd(-30, 30)));
  const r = box(e);
  c.look = { x: r.left, y: r.top };
  c.hold('sit');
  yield 0.9;
  yield* wiggle(c, 0.6);
  let t: Copy | null = null;
  yield* fling(c, r.left + r.width / 2, r.top + r.height, () => {
    t = add(c, new Copy(e, L.host));
    Object.assign(t, { gravity: 1500, floor: L.y, vx: rnd(-60, 60), vy: -160, spin: 300 });
    sway(e.parentElement!, 8, 0.8, '50% 50%');
  });
  const got = t as Copy | null;
  if (!got) return;
  yield* play(c, got, c.ledge ?? L, 4);
  // Balanced on its nose.
  c.hold('sit', { lookY: -0.9, lookX: 0.1, tilt: -10, smile: 1 });
  yield* carry(c, got, 1.8);
  c.hold('sit', { lookY: -0.6 });
  yield* home(c, got, 0.55);
  yield 0.4;
}, { idle: 2 });
/** Holds a thing on top of its head. */
function* carry(c: Cat, t: Thing, secs: number): Act {
  Object.assign(t, { gravity: 0, vx: 0, vy: 0, spin: 0 });
  const x = t.x;
  const y = t.y;
  let k = 0;
  c.each = (dt) => {
    k = Math.min(1, k + dt * 5);
    const h = c.headAt();
    const o = glass(c.host);
    const q = box(t.host);
    t.x = x + (h.x + o.left - q.left - t.w / 2 - x) * k;
    t.y = y + (h.y + o.top - q.top - 14 * c.size - t.h - y) * k;
    t.rot *= 1 - k * 0.3;
  };
  yield secs;
  c.each = null;
}

with_('letter', 5, (c) => {
  const v = all('.screen main :is(h2.h-24, .count, .wall-line b)').filter((e) => {
    const r = box(e);
    return r.width > 40 && !e.children.length && (e.textContent ?? '').trim().length > 2 && r.top > c.room.top() + 20 && r.bottom < c.room.foot() - 30;
  }).map((e) => ({ src: e, L: under(c, box(e), 320) })).filter((q) => q.L);
  return v.length ? pick(v) as { src: HTMLElement; L: Ledge } : null;
}, function* (c, { src, L }) {
  const word = add(c, new Copy(src, L.host));
  const text = src.textContent!;
  const at = chance(0.6) ? text.length - 1 : [...text].map((x, i) => (x.trim() ? i : -1)).filter((i) => i > 0).at(Math.floor(Math.random() * -2)) ?? text.length - 1;
  word.el.textContent = '';
  const letter = document.createElement('span');
  letter.textContent = text[at];
  word.el.append(text.slice(0, at), letter, text.slice(at + 1));
  const r = box(letter);
  yield* c.go(L, along(L, r.left + r.width / 2 + rnd(-26, 26)));
  c.look = { x: r.left, y: r.top };
  c.hold('sit', { lid: 0.3, slant: 0.4 });
  yield 0.9;
  yield* wiggle(c, 0.5);
  const o = box(L.host);
  const e = letter.cloneNode(true) as HTMLElement;
  e.style.cssText = `${word.el.style.cssText};transform:none`;
  const now = box(letter);
  letter.style.visibility = 'hidden';
  const t = add(c, new Thing(e, L.host, now.left - o.left, now.top - o.top, now.width, now.height));
  // The line it's written on has air above and below the letter itself.
  const air = now.height * 0.22;
  yield* fling(c, now.left + now.width / 2, now.bottom, () => {
    Object.assign(t, { gravity: 1700, floor: L.y + air, vx: 70 * c.dir, vy: -160, spin: 220 * c.dir, l: L.l, r: L.r });
  });
  if (!t.gravity || c.mode !== 'ground') return;
  c.hold('sit', { lookY: 0.4 });
  yield () => t.hits > 0;
  yield 0.4;
  for (let i = 0; i < 2 && c.ledge && c.mode === 'ground'; i++) {
    if (Math.abs(c.ledge.y - L.y) > 2 || c.ledge.host !== L.host) yield* c.go(L, clamp(t.cx - 30, L.l, L.r), 'trot');
    yield* fetch(c, t, L, 3);
    c.hold('crouch');
    yield* strike(c, t, () => { t.vx = 160 * c.dir; t.vy = -200; t.spin = 400 * c.dir; });
    yield 0.5;
  }
  yield 0.4;
  // Back up by itself, before anyone reads it.
  Object.assign(t, { gravity: 0, vx: 0, vy: 0, spin: 0 });
  const back = box(letter);
  const q = box(L.host);
  const rot = t.rot % 360;
  c.puff('bang');
  yield* slide(t, back.left - q.left, back.top - q.top, 0.4, (k) => { t.rot = rot * (1 - k); });
}, { idle: 2 });

with_('scratch', 4, (c) => rows(c, 1, 400).length + c.room.covers(60, 400).length > 0, function* (c) {
  const L = pick(c.ledges());
  yield* c.go(L, somewhere(c, L));
  if (c.mode !== 'ground') return;
  c.hold('beg', { smile: 1, ay: -40, by: -40, ax: 16, bx: 10 });
  yield 0.4;
  const s = c.size;
  const marks: Thing[] = [];
  for (let i = 0; i < 6; i++) {
    c.mods = { smile: 1, ax: 16, bx: 10, ay: i % 2 ? -44 : -22, by: i % 2 ? -22 : -44 };
    if (i % 2 === 0) {
      const t = add(c, new Thing(claws(), c.host, c.x + (c.dir > 0 ? 4 + i * 3 : -44 - i * 3) * s, c.y - (52 - i * 3) * s, 40 * s, 34 * s));
      marks.push(t);
      t.el.querySelectorAll('path').forEach((p) => p.animate({ strokeDashoffset: [1, 0] }, { duration: 130, fill: 'forwards' }));
    }
    c.puff('crumb', 1, { x: c.x + c.dir * 16 * s, y: c.y - 26 * s });
    yield 0.16;
  }
  c.hold('sit');
  yield 0.4;
  c.stare(0.3, 0.3);
  yield 1.6;
  marks.forEach((t) => t.el.animate({ opacity: [1, 0] }, { duration: 900, fill: 'forwards' }));
  yield 0.9;
}, { idle: 1 });

with_('knead', 3, (c) => { const v = c.ledges().filter((L) => L.els.length && L.kind !== 'step' && L.kind !== 'word'); return v.length ? pick(v) : null; }, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  const x = c.screen().x;
  const e = L.els.find((q) => { const r = box(q); return x > r.left - 6 && x < r.right + 6; });
  c.hold('stand', { smile: 1 });
  for (let i = 0; i < 12; i++) {
    c.mods = { smile: 1, sy: -16, ny: -11, ax: 14, bx: 8, ay: i % 2 ? -6 : 0, by: i % 2 ? 0 : -6, tilt: i % 2 ? 4 : -4 };
    if (e && box(e).height < 260) e.animate([{ transform: 'none' }, { transform: 'scale(1.012, .975)', transformOrigin: '50% 100%' }, { transform: 'none' }], { duration: 270 });
    if (i % 4 === 1) c.puff('heart');
    yield 0.27;
  }
  c.hold('loaf', { smile: 1 });
  yield 1.2;
}, { idle: 1 });

with_('peek at a rating', 6, (c) => { const v = all('.screen .show').filter((e) => under(c, box(e), 160)); return v.length ? pick(v) : null; }, function* (c, e) {
  const L = under(c, box(e), 160)!;
  const r = box(e);
  yield* c.go(L, along(L, r.left + r.width / 2 - 14));
  yield* c.turnTo(along(L, r.right));
  c.look = { x: r.left + r.width / 2, y: r.top };
  c.hold('beg');
  yield 0.5;
  // Lifts a corner and looks under it.
  const lift = e.animate([{ transform: 'none' }, { transform: 'rotate(-13deg) translateY(-3px)' }], { duration: 260, fill: 'forwards', easing: 'ease-out' });
  Object.assign(e.style, { transformOrigin: '0 100%' });
  try {
    c.mods = { ax: 19, ay: -42, bx: 14, by: -40, tilt: 16, ny: -11 };
    yield 0.9;
    c.mods = { ...c.mods, shock: 1 };
    c.puff('bang');
    yield 0.8;
  } finally {
    lift.cancel();
    e.style.removeProperty('transform-origin');
  }
  press(e, 0.96);
  c.look = null;
  yield* giggle(c);
  c.stare(0.36, 0.5);
  yield 1;
}, { idle: 1 });

const BELL = '.screen .bar [data-bell], nav [data-bell]';
with_('bell', 5, () => all(BELL)[0], function* (c, bell) {
  const r = box(bell);
  const icon = bell.querySelector('svg') ?? bell;
  const L = under(c, r, 5000) ?? floorOf(c);
  const at = box(icon);
  const x = at.left + at.width / 2;
  yield* c.go(L, clamp(along(L, x) + rnd(-60, 30), ...seen(c, L)), 'trot');
  c.look = { x, y: r.top };
  c.hold('sit');
  yield 0.9;
  yield* wiggle(c, 0.6);
  let dot: Copy | null = null;
  yield* fling(c, x, r.bottom - 8, () => {
    sway(icon, 24, 1.3, '50% 10%');
    const red = bell.querySelector<HTMLElement>('.dot, .new');
    if (!red) return;
    // The red dot falls out.
    dot = add(c, new Copy(red, c.room.air));
    Object.assign(dot, { gravity: 1700, floor: c.room.foot(), vx: rnd(-120, -40), vy: -80, rolls: true, bounce: 0.6 });
  });
  const got = dot as Copy | null;
  if (got) {
    yield* play(c, got, floorOf(c), 5);
    c.hold('sit', { lookY: -0.4 });
    yield* home(c, got, 0.6);
  } else {
    c.hold('sit', { smile: 1 });
    yield 0.6;
  }
}, { idle: 2 });

with_('tabs', 4, () => { const v = all('.tabbar a'); return v.length > 3 ? v : null; }, function* (c, tabs) {
  // Along the bottom, on every one of them.
  const L = floorOf(c);
  const right = chance(0.5);
  const [l, r] = seen(c, L);
  yield* c.go(L, right ? l : r, 'trot');
  let on: Element | null = null;
  c.each = () => {
    const x = c.screen().x;
    const e = tabs.find((q) => { const b = box(q); return x > b.left && x < b.right; });
    if (e && e !== on) {
      on = e;
      press(e.querySelector('svg') ?? e, 0.72);
    }
  };
  yield* c.walk(right ? r : l, 'trot');
  yield 0.2;
}, { idle: 1 });

const OPENS = '.screen .covers:not(.five) button'; // Not the reserve: those open the log popup.
with_('open', 5, (c) => {
  if (c.playing || !/^#\/(library|later)/.test(location.hash) || document.querySelector('.later .x-box:not(.on-hover)')) return null;
  const v = rows(c, 2).filter((L) => L.els.some((e) => e.closest(OPENS)));
  return v.length ? pick(v) : null;
}, function* (c, L) {
  // Opens an album, as a cat would.
  const e = pick(L.els.filter((q) => q.closest(OPENS) && box(q).left > c.room.left() && box(q).right < east())) as HTMLElement | undefined;
  if (!e) return;
  const r = box(e);
  yield* c.go(L, along(L, r.left + r.width / 2 - 14));
  yield* c.turnTo(along(L, r.right));
  c.hold('crouch', { lookX: 0.9, lookY: 1, ny: -5 });
  yield 0.8;
  c.stare();
  yield 0.8;
  c.hold('crouch', { lookX: 0.9, lookY: 1, ny: -5 });
  yield* c.paw(18, 9, 2, () => press(e, 0.95), 0.3);
  yield 0.3;
  const button = e.closest('button');
  if (!button || c.idle() < 8 || c.room.busy()) return;
  yield* c.paw(18, 9, 1, () => press(e, 0.9));
  c.opened = { from: location.hash, at: c.now() };
  button.click();
  yield 0.6;
}, { idle: 24 });

with_('back', 70, (c) => (c.opened && location.hash !== c.opened.from ? all('.screen button[aria-label="Back"]')[0] : null), function* (c, e) {
  const r = box(e);
  const L = floorOf(c);
  c.hold('sit');
  yield 1.2;
  yield* c.go(L, clamp(along(L, r.left + 40), ...seen(c, L)), 'trot');
  yield* wiggle(c, 0.6);
  let ok = true;
  yield* fling(c, r.left + r.width / 2, r.bottom - 6, () => {
    press(e, 0.7);
    ok = c.idle() > 4;
  });
  if (ok) e.click();
  c.opened = null;
}, { idle: 5 });

// ---------------------------------------------------------------------------
// With things of its own
// ---------------------------------------------------------------------------

with_('pounce', 7, (c) => { const u = c.user; const f = c.room.foot(); return (u.mouse ? c.now() - u.moved < 6 : c.now() - u.tapped < 9) && u.y > c.room.top() + 40 && u.y < f && u.x > c.room.left(); }, function* (c) {
  const u = c.user;
  const track = () => { c.look = { x: u.x, y: u.y }; };
  track();
  c.each = track;
  const p = c.screen();
  if (Math.abs(u.x - p.x) > 260 * c.size) {
    const f = under(c, new DOMRect(u.x - 1, u.y, 2, 2), 400) ?? floorOf(c);
    yield* c.go(f, clamp(along(f, u.x) + pick([-110, 110]) * c.size, ...seen(c, f)), 'trot');
  }
  yield* c.turnTo(c.x + u.x - c.screen().x);
  yield* wiggle(c, rnd(0.7, 1.3));
  c.each = null;
  const q = c.screen();
  yield* fling(c, q.x + clamp(u.x - q.x, -340, 340), Math.max(u.y, q.y - 300));
  if (c.mode !== 'ground') return;
  c.hold('crouch', { lookY: 1, lookX: 0.8, ny: -4 });
  yield 0.6;
  c.mods = { ...c.mods, ax: 21, ay: -7 };
  yield 0.6;
  c.hold('sit', { tilt: 14, lookX: 0 });
  yield 0.9;
});

trick('yarn', 5, function* (c) {
  const L = pick(c.ledges().filter((q) => q.r - q.l > 170 && q.kind !== 'corner')) ?? floorOf(c);
  const s = 19 * c.base;
  const [l, r] = seen(c, L);
  const t = add(c, new Thing(yarn(), L.host, clamp(rnd(l, r), l, r - s), L.y - 200 * c.size, s, s));
  Object.assign(t, { gravity: 1500, floor: L.y, rolls: true, bounce: 0.62, l, r, vx: rnd(-60, 60) });
  c.hold('stand', { open: 1.2 });
  yield 0.5;
  yield* play(c, t, L, Math.round(rnd(5, 8)));
  if (c.mode === 'ground') yield* c.walk(t.cx, 'trot');
  t.el.animate({ opacity: [1, 0] }, { duration: 250, fill: 'forwards' });
  c.hold('loaf', { smile: 1 });
  yield 1.6;
});

trick('moth', 5, function* (c) {
  // It comes in close to her and stays there, up and down, in no hurry. She doesn't chase it across the app either.
  const host = c.room.air;
  const s = 20 * c.base;
  const p = c.screen();
  const [l, r] = [c.room.left() + 24, east() - 24];
  // From the side where there's more room.
  const side = p.x - l > r - p.x ? -1 : 1;
  const air = box(host);
  const t = add(c, new Thing(moth(), host, clamp(p.x + side * 120 * c.base, l, r) - s / 2 - air.left, p.y - 112 * c.size - air.top, s, s * 0.75));
  t.el.animate({ opacity: [0, 1] }, 500);
  // A few beats, and then it glides. Only the wings: squeezing all of it would squeeze how far across the screen it is, too.
  const wings = t.el.firstElementChild as SVGElement;
  wings.style.transformBox = 'fill-box';
  wings.style.transformOrigin = '50% 50%';
  const shut = { transform: 'scaleX(.5)' };
  const open = { transform: 'scaleX(1)' };
  wings.animate([open, shut, open, shut, open, shut, { ...open, offset: 0.7 }, open], { duration: 1500, iterations: Infinity });
  let time = 0;
  /** Where it's headed, seen from her feet. */
  let to = { x: side * 44, y: -74 };
  let sat = false;
  let far = 999;
  c.each = (dt) => {
    time += dt;
    const o = box(host);
    const h = c.headAt();
    const own = box(c.host);
    const at = c.screen();
    const x = sat ? h.x + own.left + c.dir * 5 * c.size : clamp(at.x + to.x * c.size + Math.sin(time * 1.1) * 20 * c.size, l, r);
    const y = sat ? h.y + own.top - 2 * c.size : at.y + (to.y + Math.sin(time * 1.9 + 1) * 7) * c.size;
    // Never faster than you'd care to look at.
    const [dx, dy] = [x - o.left - t.cx, y - o.top - t.cy];
    far = Math.hypot(dx, dy) || 1;
    const go = Math.min(far * 1.8, 78 * c.base) * dt / far;
    t.x += dx * go;
    t.y += dy * go;
    t.rot += (clamp(dx * 0.4, -14, 14) - t.rot) * Math.min(1, dt * 3);
    c.look = { x: o.left + t.cx, y: o.top + t.cy };
  };
  c.hold('sit', { pupil: 1 });
  let late = c.now() + 3.4;
  yield () => far < 26 * c.size || c.now() > late;
  yield* c.turnTo(c.x + box(host).left + t.cx - c.screen().x);
  yield 1;
  if (chance(0.6)) {
    // It might as well try. The moth has seen it coming.
    yield* c.paw(15, -30, 2, () => { to = { x: -to.x * 0.7, y: -92 }; }, 0.24);
    c.hold('sit', { tilt: pick([-10, 10]), pupil: 1 });
    yield 1.9;
  }
  if (chance(0.7)) {
    // On her nose, then.
    sat = true;
    far = 999;
    c.hold('sit', { ny: -13 });
    late = c.now() + 3.5;
    yield () => far < 5 || c.now() > late;
  }
  if (sat && far < 5) {
    c.each = () => {
      const h = c.headAt();
      const [o, own] = [box(host), box(c.host)];
      t.x = h.x + own.left - o.left + c.dir * 5 * c.size - t.w / 2;
      t.y = h.y + own.top - o.top - 5 * c.size;
      t.rot = 0;
    };
    c.look = null;
    c.hold('sit', { lookX: 0.2, lookY: 0.5, pupil: 1 });
    yield 1.8;
    c.mods = { mouth: 0.6, smile: 1, tilt: -12 };
    yield 0.5;
    c.each = null;
    c.bump(0.35);
    c.mods = { tilt: 14, mouth: 0.9, smile: 1 };
    c.puff('sweat', 3);
  } else c.each = null;
  // And up it goes, and that's it.
  t.vx = side * 14 * c.base;
  t.vy = -46 * c.base;
  t.el.animate({ opacity: [1, 0] }, { duration: 1500, fill: 'forwards' });
  if (c.mode === 'ground') c.look = { x: c.screen().x + side * 60, y: c.screen().y - 200 };
  yield 0.7;
  c.hold('sit', { smile: 1 });
  yield 1;
});

trick('balloon', 3, (c) => floats(c, balloon), { idle: 2, needs: 'balloon' });
/** Up, up and away. */
export function* floats(c: Cat, on: Prop): Act {
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L), 'trot');
  c.hold('stand');
  yield 0.2;
  c.prop = on;
  c.hold('beg', { ax: 12, ay: -39, lookY: -0.7 });
  c.bump(-0.4);
  yield 0.8;
  c.moveTo(c.room.air);
  c.ledge = null;
  c.mode = 'float';
  const x0 = c.x;
  let time = 0;
  let v = 0;
  c.hold('beg', { ax: 13, ay: -40, bx: 9, by: -14, cx: 4, cy: 8, dx: -5, dy: 7, tail: 130, curl: 4, shock: 1 });
  c.each = (dt) => {
    time += dt;
    v = Math.min(74, v + 40 * dt);
    c.y -= v * dt;
    c.x = clamp(x0 + Math.sin(time * 0.9) * 46, c.room.left() + 30, east() - 30);
    c.over = { turn: Math.sin(time * 1.4) * 7 };
    if (time > 1.2 && time < 1.3) c.mods = { ...c.mods, shock: 0, smile: 1 };
  };
  const pops = chance(0.55) || !c.has.has('umbrella') ? rnd(0.25, 0.6) * window.innerHeight : -200;
  yield () => c.poked || c.y < pops || c.y < -70;
  c.each = null;
  c.prop = null;
  c.over = {};
  if (c.y < -60) {
    c.root.style.visibility = 'hidden';
    c.mode = 'ground';
    yield 2.2;
    yield* parasol(c);
    return;
  }
  const h = c.headAt();
  c.puff('crumb', 8, { x: h.x, y: h.y - 60 * c.base });
  c.hold('fall');
  c.mode = 'float';
  yield 0.45;
  yield* tumble(c);
}

export function* parasol(c: Cat): Act {
  c.into(c.room.air);
  c.x = rnd(c.room.left() + 60, east() - 60);
  c.y = -20;
  c.mode = 'float';
  c.ledge = null;
  c.prop = umbrella;
  c.snap('beg', { ax: 12, ay: -39, bx: 9, by: -16, cx: 4, cy: 7, dx: -5, dy: 6, tail: 200, smile: 1 });
  c.root.style.removeProperty('visibility');
  const x0 = c.x;
  let time = 0;
  c.each = (dt) => {
    time += dt;
    c.y += 92 * dt;
    c.x = clamp(x0 + Math.sin(time * 1.25) * 70, c.room.left() + 30, east() - 30);
    c.dir = Math.cos(time * 1.25) > 0 ? 1 : -1;
    c.over = { turn: Math.cos(time * 1.25) * 9 * c.dir };
  };
  const f = c.room.floor();
  yield () => c.y >= f.y - 2;
  c.each = null;
  c.over = {};
  c.place(floorOf(c), c.x);
  c.bump(0.3);
  c.hold('sit', { ax: 12, ay: -39, smile: 1 });
  yield 0.7;
  c.prop = null;
  c.hold('sit');
  yield 0.4;
}
trick('umbrella', 2, function* (c) {
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.5;
  yield* parasol(c);
}, { idle: 1, needs: 'umbrella' });

with_('fishing', 5, (c) => { const v = c.ledges().filter((L) => L.kind !== 'corner' && L.kind !== 'word' && L.r - L.l > 60); return v.length ? pick([...v, floorOf(c)]) : null; }, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  let deep = -20;
  let want = 46;
  let bend = 0;
  let pull = 0;
  c.prop = fishing(() => deep, () => bend);
  c.each = (dt) => {
    deep += clamp(want - deep, -70 * dt, 90 * dt);
    bend += (pull - bend) * Math.min(1, dt * 14);
  };
  c.hold('sit', { ax: 12, ay: -13, lookX: 1, lookY: 0.7, wag: 5 });
  yield rnd(2.2, 4);
  for (let i = 0; i < 3; i++) {
    pull = 0.7;
    c.puff('bang');
    c.mods = { ...c.mods, open: 1.25 };
    yield 0.16;
    pull = 0;
    yield rnd(0.2, 0.7);
  }
  // Something bites.
  pull = 1;
  c.hold('stand', { hx: -15, sx: 3, sy: -22, ax: 12, ay: -14, cx: -7, dx: -13, lid: 0.3, slant: 0.4, mouth: 0.3 });
  const s = 30 * c.base;
  const cover = c.room.covers(30, 400);
  const what = Math.random();
  const e = cover.length && what < 0.6 ? pick(cover).cloneNode(true) as HTMLElement : catchOf(what < 0.8);
  e.style.removeProperty('visibility');
  for (const a of ['data-album', 'data-slot']) e.removeAttribute(a);
  const t = add(c, new Thing(e, c.host, 0, 0, s, s));
  const hold = c.each;
  let swing = 0;
  c.each = (dt) => {
    hold(dt);
    swing += dt;
    const [hx, hy] = c.held(45, deep);
    t.x = c.x + c.dir * hx * c.size - s / 2;
    t.y = c.y + hy * c.size;
    t.rot = Math.sin(swing * 5) * 12;
  };
  t.el.animate({ opacity: [0, 1] }, 260);
  for (const at of [34, 38, 14, 18, -8, -16]) {
    want = at;
    c.bump(0.1);
    yield 0.3;
  }
  pull = 0.35;
  c.hold('sit', { ax: 12, ay: -13, smile: 1 });
  c.puff('note', 2);
  yield 1.5;
  c.prop = null;
  c.each = null;
  Object.assign(t, { vx: -c.dir * 160, vy: -420, gravity: 1500, spin: 260 });
  c.look = { x: c.screen().x, y: c.screen().y - 200 };
  yield 1.2;
}, { idle: 1, needs: 'fishing' });

trick('board', 4, function* (c) {
  const L = floorOf(c);
  const right = chance(0.5);
  const far = 70 * c.size;
  yield* c.go(L, right ? seen(c, L)[0] : seen(c, L)[1], 'run');
  // Off the screen, and back on wheels.
  c.roll(0);
  const W = east();
  c.x = right ? L.l - far : L.r + far;
  c.prop = board;
  if (c.has.has('shades')) c.wears('shades');
  c.snap('stand', { sink: -8.5 });
  const speed = rnd(300, 380) * c.size;
  c.roll((right ? 1 : -1) * speed);
  c.hold('crouch', { sink: -8.5, tail: 205, wag: 5, ax: 14, bx: 8, sy: -15, hy: -14, ny: -11 });
  let up = false;
  yield () => {
    const x = c.screen().x;
    if (!up && (right ? x > W * 0.35 : x < W * 0.65)) up = true;
    return up;
  };
  // And a jump.
  c.hold('crouch', { sink: -8.5, squash: 0.2 });
  yield 0.1;
  let v = -430;
  c.each = (dt) => {
    v += 1500 * dt;
    c.over = { turn: (c.over.turn ?? 0) + 380 * dt };
    c.y = Math.min(L.y, c.y + v * dt);
    if (c.y >= L.y && v > 0) {
      c.each = null;
      c.over = {};
      c.pose.turn -= 360 * Math.round(c.pose.turn / 360);
      c.bump(0.3);
      c.puff('dust', 5);
    }
  };
  c.hold('crouch', { sink: -8.5 });
  yield () => !c.each;
  c.hold('stand', { sink: -8.5, tilt: -8, tail: 240 });
  yield () => { const x = c.screen().x; return right ? x > W + far : x < c.room.left() - far; };
  c.roll(0);
  c.halt();
  c.prop = null;
  c.root.style.visibility = 'hidden';
  yield 1.4;
}, { idle: 1, needs: 'board' });

trick('carton', 4, function* (c) {
  // A box that wasn't there before. It only moves while you don't.
  const L = floorOf(c);
  yield* c.go(L, somewhere(c, L), 'trot');
  // From as high as there's room to draw it.
  const high = 330 * c.build.size - 60;
  let up = Math.min(170, high);
  let open = 1;
  let v = 0;
  c.hold('sit', { lookY: -0.9 });
  c.prop = carton(() => up, () => ({ open: up > 6 ? 0 : open, x: c.look ? clamp((c.look.x - c.screen().x) / 120, -1, 1) * c.dir : 0 }));
  c.each = (dt) => {
    v += 1500 * dt;
    up = Math.max(0, up - v * dt);
    if (up < 60) c.mods = { ...c.mods, sink: Math.min(26, 60 - up) };
  };
  c.extras = { ...c.extras, behind: true };
  yield () => up <= 0;
  c.each = null;
  c.bump(0.3);
  c.puff('dust', 6);
  c.hold('loaf', { sink: 22 });
  yield 0.9;
  for (let i = 0; i < 6; i++) {
    open = 0;
    yield 0.12;
    open = 1;
    c.look = { x: rnd(0, east()), y: c.screen().y };
    yield rnd(0.3, 0.9);
    const [l, r] = seen(c, L, 34);
    const to = clamp(c.x + pick([-1, 1]) * rnd(50, 130), l, r);
    const way = to > c.x ? 1 : -1;
    const from = c.now();
    let step = 0;
    yield () => {
      step += 1;
      // Caught in the act: just a box.
      if (c.now() - Math.max(c.user.moved, c.user.tapped, c.user.scrolled) < 0.9 && c.now() - from > 0.1) {
        up = 0;
        open = 0;
        return true;
      }
      up = 5 + Math.abs(Math.sin(step * 0.28)) * 2;
      c.x += way * 1.05 * c.size;
      return (to - c.x) * way < 2;
    };
    up = 0;
    yield open ? 0.3 : 1.6;
  }
  open = 1;
  yield 0.4;
  v = -760;
  c.extras = { ...c.extras, behind: false };
  c.hold('sit', { shock: 0, smile: 1 });
  c.each = (dt) => {
    v += 300 * dt;
    up -= v * dt;
    if (up > Math.min(260, high)) {
      c.prop = null;
      c.each = null;
    }
  };
  yield* jump(c, 0, 26);
  yield 0.8;
}, { idle: 1, needs: 'carton' });

with_('gift', 4, (c) => (/^#\/later/.test(location.hash) ? null : c.app.gift()), function* (c, album) {
  // Brings something you saved. Tap it and it opens.
  const L = floorOf(c);
  const s = 58 * c.size;
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.8;
  const right = chance(0.5) && !c.room.left();
  c.place(L, right ? L.l - 50 : L.r + 50);
  c.snap('stand');
  c.extras = { ...c.extras, behind: false };
  c.root.style.removeProperty('visibility');
  const e = document.createElement('button');
  e.tabIndex = -1;
  e.className = 'cat-gift';
  e.style.background = album.bg;
  if (album.src) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = album.src;
    e.append(img);
  }
  const t = add(c, new Thing(e, c.host, c.x, c.y - 120, s, s));
  let taken = false;
  e.addEventListener('click', () => {
    taken = true;
    c.app.open(album.id);
  });
  const walk = c.walk(rnd(0.35, 0.65) * east() + c.room.left() / 2, 'walk', { ny: -12, lookX: 0.2 });
  c.each = () => {
    const h = c.headAt();
    t.x = h.x - s / 2 - c.dir * 2;
    t.y = h.y - 13 * c.size - s;
    t.rot = Math.sin(c.t * 9) * 2.4;
  };
  yield* walk;
  c.hold('crouch');
  yield 0.2;
  c.each = null;
  const x = c.x + (c.dir > 0 ? 24 * c.size : -24 * c.size - s);
  yield* slide(t, x, c.y - s, 0.32, (k) => { t.rot = Math.sin(k * Math.PI) * 14 * c.dir; });
  c.bump(0.2);
  c.hold('sit', { lookX: 0 });
  yield 0.6;
  yield* c.paw(24, -20, 2, () => press(t.el, 0.94), 0.26);
  c.mods = { lookX: 0, open: 1.2, tilt: 9 };
  yield 6;
  if (taken) return;
  c.hold('sit', { lid: 0.4, slant: -0.5 });
  yield 0.8;
  t.el.animate({ opacity: [1, 0] }, { duration: 260, fill: 'forwards' });
  yield 0.3;
}, { idle: 2 });

function snowing() {
  const m = new Date().getMonth();
  return m === 11 || m < 2;
}
with_('snow', 3, snowing, function* (c) {
  const host = c.room.air;
  const flakes = Array.from({ length: Math.round(clamp(east() / 9, 36, 84)) }, () => {
    const s = rnd(4, 9);
    const t = add(c, new Thing(flake(), host, rnd(c.room.left(), east()), -rnd(4, window.innerHeight * 1.1), s, s));
    t.vy = rnd(70, 130) * (0.6 + s / 14);
    return t;
  });
  const low = c.room.foot();
  let time = 0;
  c.each = (dt) => {
    time += dt;
    flakes.forEach((t, i) => {
      t.vx = Math.sin(time * 1.3 + i) * 22;
      if (t.y > low - t.h && t.vy) {
        t.vy = 0;
        t.el.animate({ opacity: [1, 0] }, { duration: 900, fill: 'forwards' });
      }
      if (!t.vy) t.vx = 0;
    });
  };
  c.hold('sit', { lookY: -0.9 });
  yield 1.6;
  c.mods = { lookY: -0.9, tilt: -14, mouth: 0.6, blep: 1 };
  yield 2;
  for (let i = 0; i < 4 && c.mode === 'ground'; i++) {
    const p = c.screen();
    const t = flakes.filter((f) => f.vy && f.y > 0 && Math.abs(f.cx - p.x) < 150 && p.y - f.cy < 190 && p.y - f.cy > 40)[0];
    if (t) {
      yield* c.turnTo(c.x + t.cx - p.x);
      yield* fling(c, t.cx, t.cy + 20, () => { t.el.style.opacity = '0'; });
    }
    c.hold('sit', { lookY: -0.7, smile: 1 });
    yield 0.9;
  }
  yield () => !flakes.some((t) => t.vy) || time > 14;
  c.hold('sit');
  // Shakes it off.
  for (let i = 0; i < 6; i++) {
    c.mods = { tilt: i % 2 ? 16 : -16, smile: 1 };
    yield 0.07;
  }
}, { idle: 1 });

// ---------------------------------------------------------------------------
// Once in a while
// ---------------------------------------------------------------------------

trick('parade', 1.6, function* (c) {
  const L = floorOf(c);
  const right = !c.room.left() && chance(0.5);
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.5;
  const s = c.size;
  const start = right ? L.l - 40 * s : L.r + 40 * s;
  const end = right ? L.r + 330 * s : L.l - 330 * s;
  const way = right ? 1 : -1;
  c.place({ ...L, l: -9999, r: 99999 }, start);
  c.extras = { ...c.extras, behind: false };
  c.snap('stand');
  c.root.style.removeProperty('visibility');
  const small = Array.from({ length: 5 }, (_, i) => {
    // Every one of them a bit younger.
    const build = buildAt(32 - i * 4);
    const b = new Body(c.room.air, c.base * build.size, Math.min(2, window.devicePixelRatio || 1));
    b.build = build;
    b.place({ ...L, l: -9999, r: 99999 }, start - way * (52 + i * 36) * s);
    b.snap('stand');
    c.others.add(b);
    b.play((function* (): Act {
      // The last one keeps getting distracted, and has to run after the others.
      if (i < 4) {
        yield* b.walk(end - way * (52 + i * 36) * s, 'trot', { tail: 262, curl: 4 });
        return;
      }
      for (let k = 0; k < 3; k++) {
        const lead = [...c.others][3];
        yield* b.walk(lead.x - way * 24 * s, 'run');
        b.hold('sit', { lookX: 0, blep: 1 });
        yield 1;
        b.hold('stand', { shock: 1 });
        b.puff('bang');
        yield 0.3;
      }
      yield* b.walk(end, 'run');
    })());
    return b;
  });
  yield* c.walk(end, 'trot', { ny: -14, tail: 262, curl: 4 });
  yield () => small.every((b) => (right ? b.x > L.r + 20 : b.x < L.l - 20));
  c.root.style.visibility = 'hidden';
  yield 1;
}, { idle: 3, rare: true });

trick('giant', 2, function* (c) {
  const L = floorOf(c);
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.6;
  const wide = east() - c.room.left();
  const size = clamp(wide / 58, 5.5, 13);
  const g = new Body(c.room.air, size, Math.min(window.devicePixelRatio || 1, 1700 / (size * 90)), { w: 90, h: 84, x: 45, y: 82 });
  g.build = c.build;
  c.others.add(g);
  // Down behind the edge, where it can't be seen.
  const tail = { tail: 84, curl: 0, wag: 0 };
  g.root.classList.add('cat-giant');
  const y = L.y;
  g.place({ ...L, y, l: -9999, r: 99999 }, c.room.left() + wide / 2 - 7 * size);
  // The page stays in reach above it: only its eyes come up over the edge.
  g.snap('sit', { sink: 60, lookX: 0, ...tail });
  g.extras = { behind: true };
  g.hold('sit', { sink: 42, lookX: 0, ...tail });
  yield 1.1;
  g.hold('sit', { sink: 28, lookX: 0, ...tail });
  const t0 = c.now();
  let sat = false;
  yield () => {
    const u = c.user;
    const t = c.now() - t0;
    g.look = c.now() - u.moved < 3 ? { x: u.x, y: u.y } : { x: east() * (0.5 + Math.sin(t * 1.3) * 0.5), y: L.y - 260 };
    if (!sat && t > 3.2) {
      sat = true;
      g.mods = { ...g.mods, lid: 0.36, slant: 0.42 };
    }
    return c.poked || t > 6.5;
  };
  g.look = null;
  g.hold('sit', { sink: 28, lookX: 0, smile: 1, ...tail });
  yield 0.6;
  g.hold('sit', { sink: 76, ...tail });
  yield 0.5;
  g.remove();
  c.others.delete(g);
  yield 0.5;
  yield* c.popUp(L, somewhere(c, L), false);
  c.hold('sit', { smile: 1 });
  yield 0.6;
}, { idle: 3, rare: true });

with_('big paw', 3, (c) => { const v = c.room.covers(40, 210); return v.length > 1 ? v : null; }, function* (c, covers) {
  // An arm much too long for it, feeling around for an album.
  const L = floorOf(c);
  yield* c.duck();
  c.root.style.visibility = 'hidden';
  yield 0.4;
  const host = c.room.air;
  const w = clamp(76 * c.size, 76, 100);
  const h = window.innerHeight + 200;
  const list = [...covers].sort((a, b) => box(b).top - box(a).top || Math.random() - 0.5).slice(0, 6).sort(() => Math.random() - 0.5).slice(0, 3);
  const a = add(c, new Thing(arm((h / w) * 96), host, box(list[0]).left, L.y + 20, w, h));
  a.el.style.zIndex = '1';
  a.el.style.clipPath = 'none';
  // It comes up from behind the bottom bar.
  const clip = () => { a.el.style.clipPath = `inset(-20px -40px ${Math.max(0, a.y + h - L.y)}px -40px)`; };
  c.each = clip;
  const over = (e: Element) => { const r = box(e); return { x: r.left + r.width / 2 - w / 2, y: r.top + r.height * 0.45 }; };
  for (const [i, e] of list.entries()) {
    if (!e.isConnected) return;
    const p = over(e);
    yield* slide(a, p.x, p.y, i ? 0.7 : 0.9);
    for (let k = 0; k < 2; k++) {
      yield* slide(a, p.x, p.y - 14, 0.12);
      yield* slide(a, p.x, p.y, 0.09);
      hop(e, 0, 5, rnd(-3, 3));
      yield 0.12;
    }
    yield rnd(0.2, 0.5);
  }
  const e = list.at(-1)!;
  if (!e.isConnected) return;
  // In the page's own layer, so it goes down behind the bar as well.
  const t = add(c, new Copy(e, c.room.page() ?? host));
  const o = box(t.host);
  const dx = t.x + o.left - a.x;
  const dy = t.y + o.top - a.y;
  yield 0.2;
  yield* slide(a, a.x, L.y + 60, 0.5, () => {
    const q = box(t.host);
    t.x = a.x + dx - q.left;
    t.y = a.y + dy - q.top;
    t.rot = 6;
  });
  c.each = null;
  t.el.style.visibility = 'hidden';
  yield 1.5;
  // Not to its taste.
  t.el.style.removeProperty('visibility');
  t.y = L.y + 20 - box(t.host).top;
  yield* c.popUp(L, clamp(along(L, box(e).left), ...seen(c, L)), false);
  c.hold('sit', { lid: 0.35, slant: -0.4, blep: 1, mouth: 0.5 });
  yield* home(c, t, 0.7);
  yield 0.6;
}, { idle: 4, rare: true });

with_('double', 2, (c) => c.ledges().length > 2, function* (c) {
  // Another cat, exactly like it.
  const own = c.ledge;
  if (!own) return;
  const p = c.screen();
  const L = pick(c.ledges().filter((q) => q !== own && Math.abs(c.on(q).y - p.y) < 400 && (Math.abs(c.on(q).y - p.y) > 60 || q.l > own.r || q.r < own.l)));
  if (!L) return;
  const b = new Body(L.host, c.size, Math.min(2, window.devicePixelRatio || 1));
  b.build = c.build;
  c.others.add(b);
  const x = somewhere(c, L);
  b.place(L, x);
  b.extras = { behind: true };
  b.snap('sit', { sink: 66 });
  b.hold('sit', { sink: 30 });
  yield 0.8;
  const eye = (a: Body, d: Body) => { const h = d.headAt(); a.look = d.screen(h.x, h.y); a.face(a.x + a.look.x - a.screen().x); };
  eye(b, c);
  b.hold('sit');
  yield 0.4;
  b.extras = {};
  eye(c, b);
  c.hold('sit', { shock: 1 });
  c.puff('bang');
  yield 0.9;
  // Whatever one does, the other does.
  for (const [s, m] of [['sit', { tilt: 14 }], ['sit', { tilt: -14 }], ['beg', {}], ['stand', { ny: -17 }], ['arch', {}]] as const) {
    c.hold(s, m as Partial<Pose>);
    yield 0.28;
    b.hold(s, m as Partial<Pose>);
    yield 0.75;
  }
  c.hold('sit', { tilt: 12 });
  b.hold('sit', { smile: 1 });
  b.puff('heart', 2);
  yield 1;
  b.extras = { behind: true };
  b.hold('sit', { sink: 70 });
  yield 0.4;
  c.others.delete(b);
  b.remove();
  c.look = null;
  c.mods = { lookX: 0, tilt: 14, open: 1.2 };
  yield 1.3;
}, { idle: 1, rare: true });

// ---------------------------------------------------------------------------
// On a popup
// ---------------------------------------------------------------------------

const sheet = (c: Cat) => {
  if (c.room.popup()) return c.ledges().at(-1)!;
  const e = all('.menu').at(-1);
  if (!e || box(e).top < 62 * c.size || c.screen().y - box(e).top > c.spring) return null;
  const r = box(e);
  return c.spot(e, r.top, r.left + 18, r.right - 18, c.room.over);
};
with_('perch', 8, sheet, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  c.hold('loaf', { lookY: 1, wag: 14, tail: 118, curl: -4, cy: 1 });
  yield 3;
  c.mods = { ...c.mods, open: 0, lookY: 0 };
  yield 4;
}, { popup: true });
with_('over the edge', 6, (c) => { const L = sheet(c); return L && c.hides(L, (L.l + L.r) / 2) ? L : null; }, function* (c, L) {
  yield* c.duck();
  yield* c.popUp(L, somewhere(c, L), true);
  c.hold('crouch', { lookY: 1, lookX: 0.4, ny: -4 });
  yield 2;
}, { popup: true });
with_('hang on', 4, sheet, function* (c, L) {
  yield* c.go(L, somewhere(c, L));
  c.hold('sit');
  yield 0.6;
  c.hold('stretch');
  yield 1;
  c.hold('sit', { blep: 1, lookX: 0 });
  yield 1.4;
}, { popup: true, name: 'popup stretch' });

// ---------------------------------------------------------------------------
// Growing up
// ---------------------------------------------------------------------------

/** What it learns, and on which day of its life: small things first, then whatever needs long legs, strength, or a plan. */
const LEARNS: [number, string[]][] = [
  [0, ['nap', 'yawn']],
  [SEES, ['blink', 'sneeze', 'hiccups', 'snow', 'perch', 'popup stretch']],
  [10, ['groom', 'stretch', 'tail', 'carton']],
  [16, ['yarn', 'moth', 'pounce', 'apart']],
  [24, ['tabs', 'cable', 'balloon', 'sly', 'over the edge']],
  [32, ['beg', 'dance', 'shades']],
  [WALKS, ['wander', 'zoomies', 'keys', 'knead', 'box', 'dig']],
  [50, ['scratch', 'hang', 'ghost', 'tail down']],
  [60, ['knock', 'star', 'letter', 'umbrella']],
  [JUMPS, ['moles', 'peek at a rating', 'open', 'back', 'gift', 'fishing']],
  [105, ['bell', 'ride', 'board']],
  [FITS, ['juggle', 'stomp', 'parade', 'giant', 'double', 'big paw']]
];
for (const [from, names] of LEARNS) for (const t of TRICKS) if (names.includes(t.name)) t.from = from;
