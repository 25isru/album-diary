import { AMBER, drawCat, heart, RED, STAND, STANCES, type Extras, type Pose, type StanceName } from './draw';

// A cat's body: a pose that springs towards the one it wants, legs that walk without sliding, and the laws of physics.
// It knows nothing about the app or what to do next: that's cat.ts and acts.ts.

/** What a cat stands on: the top edge of something, in the layer `host`. */
export interface Ledge {
  el: Element | null;
  /** Everything in the row, when it's several things side by side. */
  els: Element[];
  host: HTMLElement;
  kind: string;
  l: number;
  r: number;
  y: number;
}

/** What an act gives back at each step: seconds to wait, or something to wait for. */
export type Act = Generator<number | (() => boolean) | undefined, void, unknown>;

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
export const chance = (p: number) => Math.random() < p;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The canvas: how big, and where on it the cat stands. */
const AREA = { w: 250, h: 250, x: 125, y: 178 };
export const GRAVITY = 2300;

type Key = keyof Pose;
const KEYS = Object.keys(STAND) as Key[];
/** How stiff and how damped each part is. The tail and the head are looser than the rest, which is what makes it soft. */
const SPRING: Partial<Record<Key, [number, number]>> = {
  tail: [80, 13], curl: [80, 13], wag: [60, 14], nx: [210, 19], ny: [210, 19], tilt: [150, 15], lookX: [190, 24], lookY: [190, 24],
  earL: [520, 24], earR: [520, 24], squash: [420, 19], turn: [260, 26], open: [1400, 74], mouth: [500, 40], blep: [300, 28], sink: [330, 30], shock: [2000, 90], smile: [2000, 90],
  ax: [760, 44], ay: [760, 44], bx: [760, 44], by: [760, 44], cx: [620, 42], cy: [620, 42], dx: [620, 42], dy: [620, 42]
};

interface Bit {
  kind: 'dust' | 'heart' | 'z' | 'note' | 'star' | 'sweat' | 'bang' | 'crumb';
  x: number; y: number; vx: number; vy: number; age: number; life: number; r: number;
}

export type Pace = 'walk' | 'trot' | 'run';
/** Speed, how far one round of steps goes, how long each paw is down, and when each paw's turn is (near front, far front, near back, far back). */
const GAITS: Record<Pace, { v: number; stride: number; down: number; at: [number, number, number, number]; lift: number }> = {
  walk: { v: 58, stride: 31, down: 0.62, at: [0.25, 0.75, 0, 0.5], lift: 4 },
  trot: { v: 130, stride: 47, down: 0.5, at: [0.5, 0, 0, 0.5], lift: 6 },
  run: { v: 400, stride: 96, down: 0.36, at: [0, 0.1, 0.52, 0.62], lift: 9 }
};

export type Bits = Bit['kind'];

export class Body {
  readonly root = document.createElement('div');
  readonly canvas = document.createElement('canvas');
  private readonly c = this.canvas.getContext('2d')!;
  host: HTMLElement;
  /** Its feet, in its layer. */
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  dir: 1 | -1 = 1;
  private face_ = 1;
  ledge: Ledge | null = null;
  mode: 'ground' | 'air' | 'held' | 'float' = 'ground';
  pace: Pace = 'walk';
  private want = 0;
  /** Runs on the spot at this speed, on something that turns under it. */
  tread = 0;
  /** Rolls along with its legs still. */
  glide = false;
  private phase = 0;
  private stepping = 0;
  t = rnd(0, 9);
  pose: Pose = { ...STAND };
  private v = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>;
  stance: StanceName = 'stand';
  /** On top of the stance: what an act does with a paw, its face or its tail. */
  mods: Partial<Pose> = {};
  /** On top of that again: what just happened to it. */
  over: Partial<Pose> = {};
  extras: Omit<Extras, 't'> = {};
  /** Drawn with it, in its own space: a balloon, a rod, a board. */
  prop: ((c: CanvasRenderingContext2D, t: number, p: Pose) => void) | null = null;
  propBehind = false;
  /** What it looks at, on the screen. */
  look: { x: number; y: number } | null = null;
  private bits: Bit[] = [];
  private blink = rnd(1, 4);
  private shut = 0;
  calm = false;
  private skipped = 0;
  onLand: ((speed: number) => void) | null = null;
  /** Finds what it lands on, falling. */
  below: ((x: number, y0: number, y1: number, host: HTMLElement) => Ledge | null) | null = null;

  constructor(host: HTMLElement, readonly size: number, readonly dpr = Math.min(3, window.devicePixelRatio || 1), private readonly area = AREA) {
    this.root.className = 'cat';
    this.canvas.width = Math.round(area.w * size * dpr);
    this.canvas.height = Math.round(area.h * size * dpr);
    this.canvas.style.width = `${area.w * size}px`;
    this.canvas.style.height = `${area.h * size}px`;
    this.root.append(this.canvas);
    this.host = host;
    host.append(this.root);
  }

  // --- what it's doing, a step at a time

  protected act: Act | null = null;
  private pause = 0;
  private until: (() => boolean) | null = null;

  play(act: Act | null) {
    const old = this.act;
    this.act = null;
    this.until = null;
    this.pause = 0;
    // Whatever it was busy with puts its things away first (`finally`).
    old?.return();
    this.act = act;
  }
  protected advance(dt: number) {
    if (this.until) {
      if (!this.until()) return;
      this.until = null;
    } else if ((this.pause -= dt) > 0) return;
    for (let i = 0; i < 30 && this.act; i++) {
      const act = this.act;
      const r = act.next();
      if (this.act !== act) return; // it started something else
      if (r.done) {
        this.act = null;
        return;
      }
      if (typeof r.value === 'number') {
        this.pause = r.value;
        return;
      }
      if (r.value === undefined) return;
      if (!r.value()) {
        this.until = r.value;
        return;
      }
    }
  }

  // --- how it holds itself

  hold(stance: StanceName, mods: Partial<Pose> = {}) {
    this.stance = stance;
    this.mods = mods;
  }
  /** At once, without getting there first. */
  snap(stance: StanceName, mods: Partial<Pose> = {}) {
    this.hold(stance, mods);
    this.pose = { ...STAND, ...STANCES[stance], ...mods };
    for (const k of KEYS) this.v[k] = 0;
  }
  face(x: number) {
    if (Math.abs(x - this.x) > 1) this.dir = x > this.x ? 1 : -1;
  }
  bump(squash: number) {
    this.v.squash += squash * 26;
  }
  flick(k: Key, by: number) {
    this.v[k] += by;
  }
  shutEyes(s: number) {
    this.shut = s;
  }

  /** Where its head is, in its layer. */
  headAt() {
    const p = this.pose;
    return { x: this.x + (p.sx + p.nx) * this.size * this.dir, y: this.y + (p.sy + p.ny + p.sink) * this.size };
  }
  screen(x = this.x, y = this.y) {
    const o = this.host.getBoundingClientRect();
    return { x: o.left + x, y: o.top + y };
  }
  /** To another layer, staying where it is on the screen. */
  moveTo(host: HTMLElement, was?: { left: number; top: number }) {
    if (host === this.host && this.root.isConnected) return;
    const a = was ?? this.host.getBoundingClientRect();
    const b = host.getBoundingClientRect();
    this.x += a.left - b.left;
    this.y += a.top - b.top;
    for (const q of this.bits) {
      q.x += a.left - b.left;
      q.y += a.top - b.top;
    }
    this.host = host;
    host.append(this.root);
  }
  place(ledge: Ledge, x: number) {
    if (ledge.host !== this.host) {
      this.host = ledge.host;
      this.host.append(this.root);
    }
    this.ledge = ledge;
    this.x = x;
    this.y = ledge.y;
    this.vx = this.vy = this.want = 0;
    this.mode = 'ground';
  }

  // --- bits that fly around it

  puff(kind: Bit['kind'], n = 1, at?: { x: number; y: number }) {
    const head = this.headAt();
    for (let i = 0; i < n; i++) {
      const s = this.size;
      const p = at ?? (kind === 'dust' || kind === 'crumb' ? { x: this.x - this.dir * 8 * s, y: this.y - 2 } : { x: head.x + this.dir * rnd(4, 14) * s, y: head.y - 16 * s });
      const b: Bit = { kind, x: p.x + rnd(-3, 3), y: p.y, vx: 0, vy: 0, age: 0, life: 1, r: 1 };
      if (kind === 'dust') Object.assign(b, { vx: rnd(-46, 46) - this.vx * 0.12, vy: rnd(-34, -8), life: rnd(0.3, 0.55), r: rnd(2.2, 4.4) });
      else if (kind === 'crumb') Object.assign(b, { vx: rnd(-90, 90), vy: rnd(-150, -60), life: 0.6, r: rnd(1.2, 2.4) });
      else if (kind === 'z') Object.assign(b, { vx: rnd(4, 10), vy: -15, life: 2.3, r: rnd(8, 11) });
      else if (kind === 'heart') Object.assign(b, { vx: rnd(-16, 16), vy: rnd(-44, -26), life: rnd(0.9, 1.3), r: rnd(3.4, 5.6) });
      else if (kind === 'note') Object.assign(b, { vx: rnd(-22, 22), vy: rnd(-40, -26), life: 1.3, r: rnd(9, 12) });
      else if (kind === 'sweat') Object.assign(b, { vx: rnd(-60, 60), vy: rnd(-90, -50), life: 0.5, r: 2 });
      else if (kind === 'bang') Object.assign(b, { x: head.x + this.dir * 2 * s, y: head.y - 30 * s, vy: -8, life: 0.7, r: 15 });
      else if (kind === 'star') Object.assign(b, { life: 1.5, r: i / n });
      this.bits.push(b);
    }
  }

  // --- getting around

  *turnTo(x: number): Act {
    const was = this.dir;
    this.face(x);
    if (was !== this.dir) yield 0.13;
  }

  *walk(x: number, pace: Pace = 'walk', keep: Partial<Pose> = {}, backwards = false): Act {
    const L = this.ledge;
    if (L) x = clamp(x, Math.min(L.l + 10, L.r - 4), Math.max(L.r - 10, L.l + 4));
    if (Math.abs(x - this.x) < 3) return;
    const way = x > this.x ? 1 : -1;
    this.dir = (backwards ? -way : way) as 1 | -1;
    if (this.stance !== 'stand') {
      this.hold('stand', keep);
      yield 0.1;
    }
    const run = pace === 'run';
    this.hold('stand', {
      ...(pace === 'trot' ? { ny: -11, nx: 10.5, tail: 236, wag: 8, beat: 4 } : run ? { hy: -16.5, sy: -17.5, nx: 11.5, ny: -8.5, tail: 188, curl: 7, wag: 7, beat: 8, earL: 26, earR: 26, open: 1.12 } : {}), ...keep
    });
    this.pace = pace;
    this.want = GAITS[pace].v * this.size * way;
    const brake = run ? 46 * this.size : pace === 'trot' ? 7 : 1.5;
    let stuck = 0;
    yield () => {
      stuck += 1;
      return (x - this.x) * way <= brake || this.mode !== 'ground' || stuck > 1200;
    };
    if (run && this.mode === 'ground') {
      // Skids to a stop, paws out in front.
      this.hold('crouch', { ax: 22, bx: 17, cx: -2, dx: -8, tail: 286, shock: chance(0.3) ? 1 : 0 });
      this.want = 0;
      for (let i = 0; i < 5; i++) {
        this.puff('dust', 2, { x: this.x + this.dir * 14 * this.size, y: this.y - 2 });
        yield 0.05;
      }
    }
    this.want = 0;
    if (!run) this.hold('stand', keep);
    yield 0.06;
  }

  /** Rolls along at this speed. */
  roll(v: number) {
    this.glide = !!v;
    this.pace = 'run';
    this.want = v;
    if (v) this.dir = v > 0 ? 1 : -1;
  }

  /** From here to there in an arc. `high` is how far over the higher end it goes. */
  *leap(to: { x: number; y: number; host: HTMLElement; ledge: Ledge | null }, high = rnd(16, 34), quick = false): Act {
    this.want = 0;
    const at = to.host.getBoundingClientRect();
    const here = this.screen();
    this.dir = at.left + to.x > here.x ? 1 : -1;
    this.look = { x: at.left + to.x, y: at.top + to.y - 20 };
    if (!quick) {
      this.hold('crouch', { squash: 0.1 });
      yield rnd(0.16, 0.3);
    } else {
      this.hold('crouch', { squash: 0.14 });
      yield 0.07;
    }
    this.moveTo(to.host);
    const up = Math.max(this.y - to.y, 0) + high * this.size;
    const vy = -Math.sqrt(2 * GRAVITY * up);
    const fall = to.y - this.y + up;
    const T = -vy / GRAVITY + Math.sqrt((2 * fall) / GRAVITY);
    this.vx = (to.x - this.x) / T;
    this.vy = vy;
    this.ledge = to.ledge;
    this.mode = 'air';
    this.hold('leap', { squash: -0.12 });
    this.puff('dust', 3);
    this.aim = { y: to.y, x: to.x };
    yield () => this.mode !== 'air';
    this.aim = null;
    this.look = null;
    yield quick ? 0.04 : 0.16;
  }
  private aim: { x: number; y: number } | null = null;

  /** Lets go of whatever it stood on. */
  drop(vx = 0, vy = 0) {
    this.ledge = null;
    this.aim = null;
    this.want = 0;
    this.vx = vx;
    this.vy = vy;
    this.mode = 'air';
  }
  halt() {
    this.want = 0;
    this.vx = 0;
  }

  private land(y: number) {
    const speed = this.vy;
    this.y = y;
    this.vy = 0;
    this.vx = 0;
    this.want = 0;
    this.mode = 'ground';
    this.pose.turn = 0;
    this.hold('crouch', { open: 1 });
    this.v.squash += clamp(speed / 170, 1.2, 7.5);
    this.puff('dust', speed > 700 ? 7 : 3);
    this.onLand?.(speed);
  }

  // --- every frame

  tick(dt: number) {
    this.advance(dt);
    this.t += dt;
    const s = this.size;
    if (this.mode === 'ground') {
      const rate = this.pace === 'run' ? 1500 : 620;
      const d = this.want - this.vx;
      this.vx += clamp(d, -rate * s * dt, rate * s * dt);
      this.x += this.vx * dt;
    } else if (this.mode === 'air') {
      const y0 = this.y;
      this.vy = Math.min(1500, this.vy + GRAVITY * dt);
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      if (this.aim) {
        if (this.vy > 0 && this.y >= this.aim.y) {
          this.x = this.aim.x;
          this.land(this.aim.y);
        } else if (this.vy > 0 && this.aim.y - this.y < 46) this.mods = { ...this.mods, ax: 17, ay: 0, bx: 12, by: 0, cx: -14, cy: 1, dx: -20, dy: 1, squash: -0.08 };
      } else if (this.vy > 0) {
        const L = this.below?.(this.x, y0 - 1, this.y, this.host);
        if (L) {
          this.moveTo(L.host);
          this.ledge = L;
          this.land(L.y);
        }
      }
    }
    this.pose_(dt);
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === 'crumb' || b.kind === 'sweat') b.vy += 700 * dt;
      if (b.kind === 'dust') b.vx *= 1 - 3 * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  private pose_(dt: number) {
    const want: Pose = { ...STAND, ...STANCES[this.stance], ...this.mods, ...this.over };
    const m = this.mode;
    if (m === 'air') want.turn += clamp(Math.atan2(this.vy, 420 + Math.abs(this.vx)) * 38, -34, 40);
    if (this.look) {
      const h = this.headAt();
      const q = this.screen(h.x, h.y);
      const dx = (this.look.x - q.x) * this.dir;
      const dy = this.look.y - q.y;
      want.lookX = clamp(dx / (70 * this.size), -1, 1);
      want.lookY = clamp(dy / (90 * this.size), -0.8, 1);
      want.tilt += clamp(dy / 26, -9, 12) * (want.lookX < 0 ? -0.5 : 1);
    }
    // It breathes.
    const breath = Math.sin(this.t * (this.calm ? 1.7 : 2.6)) * (this.calm ? 0.5 : 0.28);
    want.hr += breath * 0.7;
    want.sr += breath;
    want.ny -= breath * 0.5;

    // Its steps: a paw on the ground stays where it is while the body moves over it.
    const speed = this.tread || Math.abs(this.vx) / this.size;
    const moving = m === 'ground' && speed > 6 && !this.glide;
    this.stepping = clamp(this.stepping + (moving ? dt / 0.07 : -dt / 0.09), 0, 1);
    if (moving) {
      const g = GAITS[this.pace];
      const slow = clamp(speed / g.v, 0.45, 1);
      const stride = g.stride * slow;
      const way = this.tread ? 1 : Math.sign(this.vx) * this.dir;
      this.phase = (this.phase + (speed * dt * way) / stride + 1) % 1;
      const reach = stride * g.down;
      const feet = [['ax', 'ay', 13], ['bx', 'by', 7.5], ['cx', 'cy', -10], ['dx', 'dy', -15.5]] as const;
      feet.forEach(([kx, ky, home], i) => {
        const u = (this.phase + g.at[i]) % 1;
        let fx = home;
        let fy = 0;
        if (u < g.down) fx += reach / 2 - (reach * u) / g.down;
        else {
          const w = (u - g.down) / (1 - g.down);
          fx += -reach / 2 + reach * (w * w * (3 - 2 * w));
          fy = -Math.sin(w * Math.PI) * g.lift * slow;
        }
        const k = this.stepping;
        this.pose[kx] += (fx - this.pose[kx]) * k;
        this.pose[ky] += (fy - this.pose[ky]) * k;
        this.v[kx] = this.v[ky] = 0;
        want[kx] = fx;
        want[ky] = fy;
      });
      const beat = this.phase * Math.PI * 2;
      if (this.pace === 'run') {
        want.arch += Math.sin(beat + 0.6) * 6;
        want.turn += Math.sin(beat - 0.5) * 7;
        want.sink -= 3 + Math.sin(beat * 1 + 2) * 3;
      } else {
        want.hy += Math.sin(beat * 2) * 0.9;
        want.sy += Math.sin(beat * 2 + 1.7) * 0.9;
        want.ny += Math.sin(beat * 2 + 2.6) * 0.8;
        want.tilt += Math.sin(beat) * 1.6;
      }
    }

    const n = Math.max(1, Math.ceil(dt / 0.007));
    const h = dt / n;
    for (const k of KEYS) {
      if (moving && (k === 'ax' || k === 'ay' || k === 'bx' || k === 'by' || k === 'cx' || k === 'cy' || k === 'dx' || k === 'dy')) continue;
      const [stiff, damp] = SPRING[k] ?? [300, 28];
      let p = this.pose[k];
      let v = this.v[k];
      for (let i = 0; i < n; i++) {
        v += (stiff * (want[k] - p) - damp * v) * h;
        p += v * h;
      }
      this.pose[k] = p;
      this.v[k] = v;
    }
    this.pose.squash = clamp(this.pose.squash, -0.35, 0.5);

    // It blinks, and its ears twitch.
    this.blink -= dt;
    if (this.blink < 0) {
      this.blink = rnd(1.4, 5.5);
      this.shut = 0.1;
      if (chance(0.3)) this.v[chance(0.5) ? 'earL' : 'earR'] += rnd(260, 520);
      if (chance(0.3)) this.v.wag += 90;
    }
    this.shut -= dt;
    this.face_ += clamp(this.dir - this.face_, -dt * 17, dt * 17);
  }

  /** Is it only sitting there? */
  protected get still() {
    return false;
  }
  /** `true` if anything was drawn. While it's calm, every other frame will do, or fewer still asleep. */
  paint(): boolean {
    if (++this.skipped % (this.calm ? 4 : this.still ? 2 : 1)) return false;
    const { c, size: s, dpr } = this;
    const { x: OX, y: OY } = this.area;
    this.root.style.transform = `translate3d(${(this.x - OX * s).toFixed(2)}px, ${(this.y - OY * s).toFixed(2)}px, 0)`;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(dpr * s, 0, 0, dpr * s, OX * s * dpr, OY * s * dpr);
    const f = Math.abs(this.face_) < 0.22 ? 0.22 * Math.sign(this.face_ || 1) : this.face_;
    const p = this.shut > 0 && this.pose.shock < 0.4 && this.pose.smile < 0.5 ? { ...this.pose, open: 0 } : this.pose;
    c.save();
    c.scale(f, 1);
    if (this.prop && this.propBehind) this.prop(c, this.t, p);
    drawCat(c, p, { ...this.extras, t: this.t });
    if (this.prop && !this.propBehind) this.prop(c, this.t, p);
    c.restore();
    for (const b of this.bits) this.bit(b);
    return true;
  }

  private bit(b: Bit) {
    const { x: OX, y: OY } = this.area;
    const c = this.c;
    const s = this.size;
    const k = b.age / b.life;
    c.save();
    c.translate((b.x - this.x) / s, (b.y - this.y) / s);
    c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (b.kind === 'dust') {
      c.fillStyle = '#a9a8ad';
      c.beginPath();
      c.arc(0, 0, b.r * (1 - k * 0.7), 0, 7);
      c.fill();
    } else if (b.kind === 'crumb' || b.kind === 'sweat') {
      c.fillStyle = b.kind === 'crumb' ? AMBER : '#f4f3f1';
      c.beginPath();
      c.arc(0, 0, b.r, 0, 7);
      c.fill();
    } else if (b.kind === 'heart') {
      c.rotate(Math.sin(b.age * 5) * 0.2);
      c.scale(Math.min(1, k * 8), Math.min(1, k * 8));
      heart(c, 0, 0, b.r + 1.7, '#0b0b0c');
      heart(c, 0, 0, b.r, RED);
    } else if (b.kind === 'star') {
      // Around its head, once it's dizzy.
      const h = this.headAt();
      const a = b.age * 6 + b.r * Math.PI * 2;
      c.setTransform(this.dpr * s, 0, 0, this.dpr * s, OX * s * this.dpr, OY * s * this.dpr);
      c.translate((h.x - this.x) / s + Math.cos(a) * 19, (h.y - this.y) / s - 17 + Math.sin(a) * 5);
      star(c, 4.6);
    } else {
      c.font = `800 ${b.r}px 'Bricolage Grotesque', Inter, sans-serif`;
      c.textAlign = 'center';
      c.lineWidth = 3.4;
      c.strokeStyle = '#0b0b0c';
      c.fillStyle = b.kind === 'bang' ? RED : '#f4f3f1';
      if (b.kind === 'z') {
        c.translate(Math.sin(b.age * 2.6) * 4, 0);
        c.scale(0.6 + k * 0.7, 0.6 + k * 0.7);
      } else if (b.kind === 'bang') c.scale(Math.min(1, k * 9), Math.min(1, k * 9));
      const text = b.kind === 'z' ? 'z' : b.kind === 'bang' ? '!' : '♪';
      c.strokeText(text, 0, 0);
      c.fillText(text, 0, 0);
    }
    c.restore();
  }

  remove() {
    this.root.remove();
  }
}

export function star(c: CanvasRenderingContext2D, r: number, colour = AMBER) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.46 : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 2.6;
  c.strokeStyle = '#0b0b0c';
  c.stroke();
  c.fillStyle = colour;
  c.fill();
}
