import { buildAt } from './ages';
import { Body, chance, pick, rnd, type Act, type Area, type Prop } from './body';
import { drawBowl, REST, type Food } from './bowl';
import { built, drawCat, STAND, STANCES, type Build, type Pose, type StanceName } from './draw';
import { Pen } from './pen';
import { balloon, board, carton, fishing, umbrella } from './props';
import { guitar, rocket } from './toys';
import { GARMENTS } from './wear';

// Her own page: she has a room there, and everything on the wall is drawn by the same hand.

const DPR = () => Math.min(3, window.devicePixelRatio || 1);
const eyes = (t = performance.now()) => ({ open: Math.sin(t / 700) > -0.93 ? 1 : 0, x: Math.sin(t / 1300) * 0.9 });

/** How she holds each of her toys, where that is on a square of 100 by 100, and how far out in front of her it reaches. */
const TOYS: Record<string, { prop: () => Prop; stance: StanceName; mods: Partial<Pose>; at: [x: number, y: number, z: number]; reach?: number; behind?: boolean; mug?: boolean; hides?: boolean }> = {
  carton: { prop: () => carton(() => 0, eyes) as Prop, stance: 'loaf', mods: { sink: 400 }, at: [52, 92, 0.98], hides: true },
  balloon: { prop: () => balloon as Prop, stance: 'beg', mods: { ax: 12, ay: -39, lookY: -0.6, smile: 1 }, at: [46, 105, 0.74] },
  umbrella: { prop: () => umbrella as Prop, stance: 'beg', mods: { ax: 12, ay: -34, smile: 1 }, at: [46, 104, 0.86], reach: 42 },
  fishing: { prop: () => fishing(() => 40, () => 0.1) as Prop, stance: 'sit', mods: { ax: 12, ay: -13, lookX: 1, lookY: 0.6 }, at: [40, 92, 1], reach: 50 },
  guitar: { prop: () => guitar as Prop, stance: 'beg', mods: { ax: 3, ay: -12, bx: 27, by: -27, smile: 1, tilt: -9 }, at: [40, 94, 1.06], reach: 54 },
  board: { prop: () => board as Prop, stance: 'crouch', mods: { sink: -8.5, smile: 1 }, at: [50, 90, 1], behind: true },
  rocket: { prop: () => rocket(() => 0) as Prop, stance: 'sit', mods: { lookX: 0 }, at: [66, 95, 0.66], behind: true, mug: true }
};
export const isToy = (id: string) => id in TOYS;

const canvas = (v: HTMLCanvasElement, w: number, h: number) => {
  const k = DPR();
  v.width = Math.round(w * k);
  v.height = Math.round(h * k);
  const c = v.getContext('2d')!;
  c.scale(k, k);
  return c;
};

/** One of her things, on her: from the chest up, or all of her with a toy. */
export function drawThing(v: HTMLCanvasElement, id: string, day: number) {
  const w = v.clientWidth;
  if (!w) return;
  const c = canvas(v, w, w);
  c.scale(w / 100, w / 100);
  const build = buildAt(day);
  const toy = TOYS[id];
  if (toy) {
    const [x, y, z] = toy.at;
    const p = { ...STAND, ...STANCES[toy.stance], ...toy.mods } as Pose;
    c.translate(x, y);
    c.scale(z, z);
    const hold = () => toy.prop()(c, 0.4, p);
    if (toy.behind) hold();
    if (!toy.hides) drawCat(c, p, { t: 1.3, size: z * 2, mug: toy.mug });
    if (!toy.behind) hold();
    return;
  }
  // Her head is what grows least. Big on a small square, whatever her age.
  const z = 1.36 / build.head;
  c.translate(62, GARMENTS[id]?.at === 'neck' ? 79 : 96);
  c.scale(z, z);
  const p = { ...STAND, ...STANCES.sit, tail: 176, curl: 0, wag: 0, tilt: 4 } as Pose;
  const b = built(p, build);
  c.translate(-b.sx - b.nx, -b.sy - b.ny - 12);
  drawCat(c, p, { t: 1.3, size: z * 1.6, build, on: [id] });
}

const pictures = new Map<string, HTMLImageElement>();
function picture(src: string, then: () => void) {
  let img = pictures.get(src);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    pictures.set(src, img);
  }
  if (!img.complete) img.addEventListener('load', then, { once: true });
  return img;
}
/** A day's dinner. `src`: your album, and your friend's. */
export function drawDinner(v: HTMLCanvasElement, src: (string | null)[], n: number) {
  const w = v.clientWidth;
  if (!w) return;
  const c = canvas(v, w, w * 0.76);
  const eaten = src.every((s) => s !== null);
  c.scale(w / 116, w / 116);
  c.translate(58, 84);
  drawBowl(c, n, src.map((s): Food | null => (s !== null ? { id: s, img: s ? picture(s, () => v.isConnected && drawDinner(v, src, n)) : new Image(), left: eaten ? REST : 1, low: 0, there: true } : null)));
}

/** How tall she is, sitting. */
const tall = (b: Build) => {
  const p = built({ ...STAND, ...STANCES.sit } as Pose, b);
  return (-p.sy - p.ny + 11.5 * b.head) * b.size;
};
/** On the door frame, on the first of every month. */
export function drawMarks(v: HTMLCanvasElement, ink: string, base: number, marks: { day: number; name: string }[]) {
  const w = v.clientWidth;
  const h = v.clientHeight;
  if (!w || !marks.length) return void canvas(v, w || 1, h || 1);
  const c = canvas(v, w, h);
  const pen = new Pen(c, 0, ink, 1.8);
  const at = marks.map((m) => ({ ...m, y: h - tall(buildAt(m.day)) * base }));
  const top = Math.min(...at.map((m) => m.y));
  pen.seed = 950;
  pen.line([[17, h + 2], [16, h - (h - top) * 0.4], [18, h - (h - top) * 0.8], [17, top - 14]], { shake: 0.8 });
  c.font = '600 13px Inter, sans-serif';
  c.textBaseline = 'middle';
  let was = Infinity;
  // The latest matters most: one that's too close to the next is only a line.
  const named = new Set<number>();
  for (let i = at.length - 1; i >= 0; i--) if (Math.abs(at[i].y - was) >= 17) {
    named.add(i);
    was = at[i].y;
  }
  at.forEach((m, i) => {
    if (!named.has(i)) return;
    pen.tick(17, m.y, 18, -0.6, i === at.length - 1 ? 2.8 : 1.8, ink);
    pen.done();
    c.fillStyle = ink;
    c.fillText(m.name, 42, m.y);
  });
}

export interface Look { day: number; on: string[]; toy: string; joke: string | null; gone: boolean }

/** Her, in her room. */
export class Den {
  private body: Body;
  private look: Look = { day: -1, on: [], toy: '', joke: null, gone: false };
  private raf = 0;
  private last = 0;
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly host: HTMLElement, readonly base: number) {
    this.body = this.make();
    this.sized();
    if (this.still) return;
    const frame = (t: number) => {
      this.raf = requestAnimationFrame(frame);
      if (document.hidden || t - this.last < 12) return;
      const dt = Math.min(0.034, (t - this.last) / 1000);
      this.last = t;
      this.body.tick(dt);
      this.body.paint();
    };
    this.raf = requestAnimationFrame(frame);
  }
  private get mid() {
    const w = this.host.clientWidth;
    // A guitar takes more room than she does.
    const reach = (TOYS[this.look.toy]?.reach ?? 0) * this.base * buildAt(this.look.day).size;
    return Math.min(w * (w > 420 ? 0.62 : 0.66), w - reach - 8);
  }
  private make() {
    // As much as fits in the room above her.
    const h = Math.min(240, this.host.clientHeight / this.base + 14);
    const area: Area = { w: 230, h: h + 12, x: 115, y: h };
    const b = new Body(this.host, this.base, DPR(), area);
    b.root.classList.add('den-cat');
    return b;
  }
  sized() {
    const b = this.body;
    b.place({ el: null, els: [], host: this.host, kind: 'floor', l: -999, r: 9999, y: this.host.clientHeight - 2 }, this.mid);
    this.show();
  }
  /** What she looks like now. */
  set(next: Look) {
    const was = this.look;
    this.look = next;
    const b = this.body;
    if (was.day !== next.day) {
      b.build = buildAt(next.day);
      b.grow(this.base * b.build.size);
      if (TOYS[next.toy]?.reach) b.x = this.mid;
    }
    const j = next.joke;
    b.extras = { on: j && GARMENTS[j] ? [...next.on, j] : next.on, ink: j === 'brat' ? '#8ace00' : undefined, mug: !!TOYS[next.toy]?.mug };
    b.root.style.visibility = next.gone ? 'hidden' : '';
    if (was.toy !== next.toy) {
      const toy = TOYS[next.toy];
      b.prop = toy?.prop() ?? null;
      b.propBehind = !!toy?.behind;
      b.roll(0);
      b.halt();
      b.x = this.mid;
      if (!this.still) b.puff('dust', 5);
      b.play(this.live());
    } else if (was.on.join() !== next.on.join()) {
      b.bump(0.4);
      if (!next.toy) b.play(this.live(true));
    }
    this.show();
  }
  /** Without moving. */
  private show() {
    if (!this.still) return;
    const toy = TOYS[this.look.toy];
    this.body.snap(toy?.stance ?? 'sit', toy?.mods ?? { tilt: 5 });
    this.body.paint();
    this.body.paint();
  }
  private *live(dressed = false): Act {
    const b = this.body;
    const toy = TOYS[this.look.toy];
    if (dressed) {
      b.hold('sit', { shock: 0.7, lookY: -0.8 });
      yield 0.4;
      b.hold('sit', { smile: 1, tilt: 9 });
      yield 1.2;
    }
    if (this.look.toy === 'board') {
      const far = this.host.clientWidth + 90;
      b.hold('crouch', { sink: -8.5, smile: 1 });
      for (;;) {
        b.roll(105 * this.base);
        yield () => b.x >= far;
        b.x = -90;
        yield () => b.x >= this.mid;
        b.roll(0);
        b.halt();
        yield 1.6;
      }
    }
    if (this.look.toy === 'guitar') for (let i = 0; ; i++) {
      const k = i % 2 ? 1 : -1;
      b.hold('beg', { ...toy.mods, ax: 2 + k * 1.6, ay: -12 + k * 4, tilt: 10 * k, ny: i % 2 ? -11 : -16 });
      if (i % 3 === 0) b.puff('note');
      yield 0.22;
    }
    if (toy) for (;;) {
      b.hold(toy.stance, { ...toy.mods, tilt: toy.hides ? 0 : rnd(-9, 9), ...(toy.mug ? { lookX: rnd(-1, 1), smile: chance(0.3) ? 1 : 0 } : {}) });
      yield rnd(0.9, 1.8);
    }
    if (Math.abs(b.x - this.mid) > 4) b.x = this.mid;
    b.dir = 1;
    for (;;) {
      if (this.look.day >= 0 && this.look.day < 6) {
        // She can't sit up yet.
        b.hold(pick(['curl', 'loaf'] as const));
        yield rnd(3, 6);
        continue;
      }
      b.hold(pick(['sit', 'sit', 'sit', 'stand', 'loaf'] as const), { tilt: 5, lookX: 0.2 });
      yield rnd(1.4, 2.6);
      b.mods = { smile: chance(0.6) ? 1 : 0, tilt: -7 };
      yield rnd(0.7, 1.4);
      b.mods = { lookX: rnd(-0.8, 0.6), tilt: rnd(-5, 5), blep: chance(0.2) ? 1 : 0 };
      yield rnd(1, 2);
    }
  }
  /** You tapped her. */
  poke() {
    const b = this.body;
    if (this.still || this.look.gone || this.look.toy) return;
    b.bump(0.35);
    const live = () => this.live();
    b.play((function* (): Act {
      b.hold('sit', { smile: 1, tilt: 12 });
      b.puff('heart', 3);
      yield 1.3;
      yield* live();
    })());
  }
  leave() {
    cancelAnimationFrame(this.raf);
    this.body.play(null);
    this.body.remove();
  }
}


