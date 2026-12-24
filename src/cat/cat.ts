import { Body, chance, clamp, pick, rnd, type Act, type Ledge, type Pace } from './body';
import type { Pose } from './draw';
import { Copy, Room, type Thing } from './room';
import { TRICKS, arrive, booped, caught, feels, hurt, oops, petted, tumble, type Trick } from './acts';

/** How often each trick has been seen, and when, so there's always something new. */
type Diary = Record<string, { n: number; at: number }>;
const DIARY = 'rotation-cat-diary';

/** What it may know and do in the app. */
export interface AppSide {
  /** An album from Listen later, to bring you. */
  gift: () => { id: string; bg: string; src: string } | null;
  open: (albumId: string) => void;
}

export class Cat extends Body {
  readonly room: Room;
  readonly things = new Set<Thing>();
  /** Other cats, if there are any. */
  readonly others = new Set<Body>();
  readonly hit = document.createElement('div');
  /** What it's doing, by name. */
  doing = '';
  /** You: where your pointer was last, and when you did what. */
  readonly user = { x: -999, y: -999, mouse: false, moved: -99, tapped: -99, busy: -99, scrolled: -99 };
  /** Set when you tap it in the middle of a trick that wants to know. */
  poked = false;
  hat: 'santa' | 'party' | null = null;
  playing = false;
  /** Where it opened an album from, to go back there. */
  opened: { from: string; at: number } | null = null;
  private diary: Diary;
  private recent: string[] = [];
  private frames = 0;
  private lost = 0;
  private spots: { L: Ledge; l: number; r: number; y: number }[] = [];
  private grip: { x: number; y: number; vx: number; vy: number; at: number; id: number; x0: number; y0: number; t0: number; on: boolean; timer: number } | null = null;
  private strokes = 0;
  boops: number[] = [];

  /** Every frame, for as long as the trick lasts. */
  each: ((dt: number) => void) | null = null;

  constructor(room: Room, size: number, readonly app: AppSide) {
    super(room.air, size);
    this.room = room;
    this.root.classList.add('the-cat');
    this.hit.className = 'cat-hit';
    this.hit.style.cssText = `width: ${60 * size}px; height: ${54 * size}px`;
    // On a layer of its own that never changes: a finger lets go of what's moved to another place in the page.
    room.over.append(this.hit);
    try {
      this.diary = JSON.parse(localStorage.getItem(DIARY) ?? '{}');
    } catch {
      this.diary = {};
    }
    this.below = (x, y0, y1, host) => this.catches(x, y0, y1, host);
    this.touch();
    this.root.style.visibility = 'hidden';
  }

  now() {
    return performance.now() / 1000;
  }
  /** Seconds since you last did anything. */
  idle() {
    return this.now() - Math.max(this.user.moved, this.user.tapped, this.user.busy, this.user.scrolled);
  }
  /** It's where it can be seen, and not in your hand. */
  get free() {
    return this.mode !== 'held';
  }

  // --- its life

  start(act: Act, name: string) {
    this.doing = name;
    this.play(this.then(act));
  }
  private *then(act: Act): Act {
    this.tidy();
    yield* act;
    this.tidy();
    yield* this.live();
  }
  /** Stops pretending: no props, no hats that aren't today's. */
  tidy() {
    this.extras = this.hat ? { hat: this.hat } : {};
    this.prop = null;
    this.propBehind = false;
    this.calm = false;
    this.look = null;
    this.tread = 0;
    this.glide = false;
    this.over = {};
    this.poked = false;
    this.each = null;
    this.halt();
    this.root.style.removeProperty('visibility');
    for (const t of this.things) t.remove();
    this.things.clear();
    for (const o of this.others) o.remove();
    this.others.clear();
  }

  *live(): Act {
    for (;;) {
      this.doing = 'rest';
      if (!this.here()) yield* arrive(this);
      yield* this.rest();
      const next = this.choose();
      if (!next) continue;
      yield* this.show(next.t, next.what);
    }
  }
  private *show(t: Trick, what: unknown): Act {
    this.doing = t.name;
    const d = (this.diary[t.name] ??= { n: 0, at: 0 });
    d.n++;
    d.at = Date.now();
    this.recent = [t.name, ...this.recent].slice(0, 7);
    try {
      localStorage.setItem(DIARY, JSON.stringify(this.diary));
    } catch { /* it forgets */ }
    try {
      yield* t.run(this, what);
    } finally {
      this.tidy();
    }
    if (this.mode === 'ground' && this.stance !== 'curl') this.hold('stand');
  }

  /** One trick, now. Without a name: one you've seen least. */
  trick(name?: string): string {
    const all = name ? TRICKS.filter((t) => t.name === name) : [...TRICKS].filter((t) => t.w > 0).sort((a, b) => (this.diary[a.name]?.n ?? 0) - (this.diary[b.name]?.n ?? 0) || Math.random() - 0.5);
    for (const t of all) {
      const what = t.can ? t.can(this) : true;
      if (!what) continue;
      this.play(this.now_(t, what));
      return t.name;
    }
    return '';
  }
  private *now_(t: Trick, what: unknown): Act {
    this.tidy();
    if (!this.here() || this.mode === 'air') yield* arrive(this);
    yield* this.show(t, what);
    yield* this.live();
  }

  private choose(): { t: Trick; what: unknown } | null {
    // Nothing big while you're in the middle of something.
    const idle = this.idle();
    const popup = this.room.busy();
    const night = new Date().getHours();
    const score = (t: Trick) => {
      if (this.recent.includes(t.name) || (t.idle ?? 0) > idle || (popup && !t.popup)) return 0;
      const d = this.diary[t.name];
      const rested = d ? clamp((Date.now() - d.at) / 1000 / (t.rare ? 900 : 240), 0.05, 1) : 1;
      return t.w * (d ? 1 : 3.2) * rested * (t.name === 'nap' && (night >= 23 || night < 7) ? 4 : 1);
    };
    const list = TRICKS.map((t) => ({ t, s: score(t) })).filter((x) => x.s > 0);
    while (list.length) {
      let at = Math.random() * list.reduce((n, x) => n + x.s, 0);
      let i = list.findIndex((x) => (at -= x.s) <= 0);
      if (i < 0) i = list.length - 1;
      const [{ t }] = list.splice(i, 1);
      const what = t.can ? t.can(this) : true;
      if (what) return { t, what };
    }
    return null;
  }

  /** Between tricks it does what cats do: nothing much, but never quite still. */
  private *rest(): Act {
    // Some minutes it can't sit still, others it can't be bothered.
    const secs = rnd(1.1, 4.2) * (1.35 + Math.sin(this.now() / 47) * 0.95);
    if (this.stance === 'stand' || this.stance === 'crouch') this.hold(pick(['stand', 'sit', 'sit', 'loaf'] as const));
    for (let t = 0; t < secs;) {
      const u = this.user;
      if (this.now() - u.moved < 2 && u.mouse) this.look = { x: u.x, y: u.y };
      else this.look = chance(0.35) ? null : { x: rnd(0, window.innerWidth), y: this.screen().y - rnd(-60, 160) };
      if (this.look && this.stance !== 'loaf' && chance(0.6)) this.face(this.look.x - this.host.getBoundingClientRect().left);
      if (chance(0.2)) this.mods = { ...this.mods, tilt: pick([-13, 13]) };
      else if (chance(0.12)) this.mods = { ...this.mods, blep: 1 };
      const dt = rnd(0.5, 1.3);
      t += dt;
      yield dt;
    }
    this.look = null;
  }

  // --- getting to places

  /** Is it somewhere on the screen? */
  here() {
    if (this.root.style.visibility === 'hidden' || !this.root.isConnected || !this.host.getClientRects().length) return false;
    const p = this.screen();
    return p.x > -20 && p.x < window.innerWidth + 20 && p.y > this.room.top() + 14 && p.y - 40 < this.room.floor().y + 4;
  }
  ledges() {
    return this.room.ledges(this.size);
  }
  /** Where a point of a ledge is on the screen. */
  on(L: Ledge, x = 0) {
    const o = L.host.getBoundingClientRect();
    return { x: o.left + x, y: o.top + L.y };
  }
  /** The row an element is in, or its own top edge. */
  rowOf(e: HTMLElement): Ledge | null {
    return this.ledges().find((L) => L.els.includes(e)) ?? null;
  }
  /** Any edge made up for the occasion. */
  spot(e: Element, y: number, l: number, r: number, host = this.room.page() ?? this.room.air): Ledge {
    const o = host.getBoundingClientRect();
    return { el: e, els: [], host, kind: 'spot', l: l - o.left, r: r - o.left, y: y - o.top };
  }

  /** Walks and jumps to a place, or ducks behind an edge and comes up there if it's too far. */
  *go(L: Ledge, x: number, pace: Pace = 'walk', keep: Partial<Pose> = {}): Act {
    x = clamp(x, L.l + Math.min(8, (L.r - L.l) / 2), L.r - Math.min(8, (L.r - L.l) / 2));
    if (this.ledge && this.ledge.host === L.host && Math.abs(this.ledge.y - L.y) < 2 && x >= this.ledge.l - 4 && x <= this.ledge.r + 4) {
      yield* this.walk(x, pace, keep);
      return;
    }
    const s = this.size;
    const to = this.on(L, x);
    let here = this.screen();
    const up = here.y - to.y;
    if (up < 270 * s && up > -560 && this.mode === 'ground') {
      const near = clamp(here.x, to.x - rnd(70, 150) * s, to.x + rnd(70, 150) * s);
      if (Math.abs(near - here.x) > 6) yield* this.walk(this.x + near - here.x, pace, keep);
      here = this.screen();
      if (Math.abs(here.x - to.x) < 330 * s && this.mode === 'ground') {
        if (Math.abs(here.x - to.x) > 8) yield* this.turnTo(this.x + to.x - here.x);
        yield* this.leap({ x, y: L.y, host: L.host, ledge: L });
        return;
      }
    }
    yield* this.duck();
    yield* this.popUp(L, x);
  }
  /** Down behind the edge it stands on. */
  *duck(): Act {
    this.hold('crouch', { squash: 0.12 });
    yield 0.12;
    this.extras = { ...this.extras, behind: true };
    this.hold('crouch', { sink: 64 });
    yield 0.24;
  }
  *popUp(L: Ledge, x: number, peek = chance(0.6)): Act {
    this.extras = { ...this.extras, behind: true };
    this.place(L, x);
    this.snap('sit', { sink: 66 });
    this.root.style.removeProperty('visibility');
    this.dir = pick([1, -1] as const);
    if (peek) {
      yield rnd(0.1, 0.5);
      this.hold('sit', { sink: 28 });
      yield 0.4;
      for (const at of [1, -1]) {
        this.mods = { ...this.mods, lookX: at };
        yield rnd(0.25, 0.5);
      }
    }
    this.hold('stand', { sink: -7, squash: -0.14 });
    yield 0.16;
    this.hold('stand');
    this.extras = { ...this.extras, behind: false };
    yield 0.14;
  }

  /** Taps with its near front paw at a place in its own space, `n` times. */
  *paw(x: number, y: number, n = 1, hit?: (i: number) => void, each = 0.2): Act {
    for (let i = 0; i < n; i++) {
      const was = this.mods;
      this.mods = { ...was, ax: x * 0.72, ay: y - 13 };
      yield each * 0.45;
      this.mods = { ...was, ax: x, ay: y };
      yield 0.075;
      hit?.(i);
      yield each * 0.5;
      this.mods = was;
      yield each * 0.3;
    }
  }
  /** At you, with that face. */
  stare(lid = 0.36, slant = 0.42) {
    this.look = null;
    this.mods = { ...this.mods, lookX: 0, lookY: 0, lid, slant };
  }

  // --- falling

  override drop(vx = 0, vy = 0) {
    const host = this.host.isConnected ? this.host : this.room.air;
    if (host !== this.host) this.moveTo(host, this.was);
    this.spots = this.ledges().map((L) => {
      const o = L.host.getBoundingClientRect();
      return { L, l: o.left + L.l, r: o.left + L.r, y: o.top + L.y };
    });
    super.drop(vx, vy);
  }
  private catches(x: number, y0: number, y1: number, host: HTMLElement): Ledge | null {
    const o = host.getBoundingClientRect();
    const sx = o.left + x;
    const hit = this.spots.find((q) => o.top + y0 <= q.y && o.top + y1 >= q.y && sx >= q.l - 3 && sx <= q.r + 3);
    if (hit) return hit.L;
    const low = this.spots[this.spots.length - 1];
    if (!low || o.top + y1 < low.y) return null;
    this.x = clamp(sx, low.l + 12, low.r - 12) - o.left;
    return low.L;
  }
  private was = { left: 0, top: 0 };

  // --- every frame

  override tick(dt: number) {
    this.frames++;
    if (this.mode === 'held' && this.grip) this.dangle(dt);
    super.tick(dt);
    this.each?.(dt);
    for (const t of this.things) t.tick(dt);
    for (const o of this.others) o.tick(dt);
    if (this.host.isConnected && this.host.getClientRects().length) {
      const r = this.host.getBoundingClientRect();
      this.was = { left: r.left, top: r.top };
    } else if (this.mode !== 'held') {
      // The page under it closed.
      this.moveTo(this.room.air, this.was);
      if (this.here()) this.start(tumble(this), 'tumble');
      else this.start(arrive(this), 'arrive');
      return;
    }
    if (this.frames % 5 === 0 && this.mode === 'ground' && this.ledge) this.stay(this.ledge);
    if (this.over.shock && this.now() - this.user.scrolled > 0.5 && this.doing !== 'held') this.over = {};
    // Scrolled out of sight: it comes along after a while.
    if (this.frames % 20 === 0 && this.mode === 'ground' && (this.doing === 'rest' || this.doing === 'nap')) {
      this.lost = this.here() ? 0 : this.lost + 1;
      if (this.lost > 5 && this.now() - this.user.scrolled > 0.6) {
        this.lost = 0;
        this.start(arrive(this), 'arrive');
      }
    }
  }
  protected override get still() {
    return this.doing === 'rest' && this.mode === 'ground' && !this.vx;
  }
  override paint() {
    for (const o of this.others) o.paint();
    if (this.frames % 8 === 0 && this.mode !== 'held') {
      const off = this.root.style.visibility === 'hidden' || (this.host !== this.room.over && this.room.busy());
      this.hit.style.display = off ? 'none' : '';
    }
    const s = this.size;
    this.hit.style.transform = `translate3d(${(this.was.left + this.x - 28 * s).toFixed(1)}px, ${(this.was.top + this.y - 54 * s).toFixed(1)}px, 0)`;
    return super.paint();
  }

  /** What it stands on may move, or be gone. */
  private stay(L: Ledge) {
    if (L.kind === 'floor') {
      const now = this.room.floor();
      if (Math.abs(now.y - L.y) > 1) {
        L.y += (now.y - L.y) * 0.5;
        this.y = L.y;
      }
      Object.assign(L, { el: now.el });
      return;
    }
    if (!L.el) return;
    if (!L.el.isConnected || !L.el.getClientRects().length) {
      this.start(tumble(this), 'tumble');
      return;
    }
    const y = L.el.getBoundingClientRect().top - L.host.getBoundingClientRect().top;
    const known = L as Ledge & { at?: number };
    known.at ??= y;
    const d = y - known.at;
    if (!d) return;
    if (Math.abs(d) > 60) this.start(tumble(this), 'tumble');
    else {
      known.at = y;
      L.y += d;
      this.y += d;
    }
  }

  // --- you

  private touch() {
    const h = this.hit;
    const stop = (e: Event) => e.stopPropagation();
    for (const n of ['click', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'dblclick', 'contextmenu']) h.addEventListener(n, stop, { passive: true });
    h.addEventListener('contextmenu', (e) => e.preventDefault());
    h.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.stopPropagation();
      h.setPointerCapture(e.pointerId);
      const now = performance.now();
      this.grip = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, at: now, id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, on: false, timer: 0 };
      this.grip.timer = window.setTimeout(() => this.grip && !this.grip.on && this.start(petted(this, () => !!this.grip && !this.grip.on), 'petted'), 340);
    });
    h.addEventListener('pointermove', (e) => {
      const g = this.grip;
      if (!g || g.id !== e.pointerId) {
        // Stroked with the mouse.
        if (e.pointerType === 'mouse' && this.free) {
          this.strokes += Math.hypot(e.movementX, e.movementY);
          if (this.strokes > 260 && this.doing !== 'petted') {
            this.strokes = 0;
            const till = () => this.now() - this.user.moved < 0.5 && this.strokes >= 0;
            this.start(petted(this, till), 'petted');
          }
        }
        return;
      }
      const now = performance.now();
      const dt = Math.max(0.004, (now - g.at) / 1000);
      g.vx += ((e.clientX - g.x) / dt - g.vx) * 0.45;
      g.vy += ((e.clientY - g.y) / dt - g.vy) * 0.45;
      g.x = e.clientX;
      g.y = e.clientY;
      g.at = now;
      if (!g.on && Math.hypot(g.x - g.x0, g.y - g.y0) > 7) {
        g.on = true;
        window.clearTimeout(g.timer);
        this.start(caught(this), 'held');
        this.moveTo(this.room.over);
        this.ledge = null;
        this.mode = 'held';
      }
    });
    const up = (e: PointerEvent) => {
      const g = this.grip;
      if (!g || g.id !== e.pointerId) return;
      this.grip = null;
      window.clearTimeout(g.timer);
      if (!g.on) {
        if (performance.now() - g.t0 < 340) this.poke();
        return;
      }
      const still = performance.now() - g.at > 90;
      this.moveTo(this.room.air);
      // By the scruff, it hangs under your finger: its feet are further down.
      this.y += 34 * this.size;
      this.mode = 'air';
      this.start(tumble(this, still ? 0 : clamp(g.vx * 0.8, -1500, 1500), still ? 0 : clamp(g.vy * 0.8, -1500, 900)), 'thrown');
    };
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  }
  private dangle(dt: number) {
    const g = this.grip!;
    const o = this.host.getBoundingClientRect();
    const k = Math.min(1, dt * 26);
    this.x += (g.x - o.left - this.x) * k;
    this.y += (g.y - o.top - 6 - this.y) * k;
    if (performance.now() - g.at > 60) g.vx *= 1 - Math.min(1, dt * 9);
    this.over = { ...this.over, turn: clamp(-g.vx * 0.045, -62, 62) * this.dir };
  }
  /** Where your finger is while you hold it, if you do. */
  get gripped() {
    return this.grip;
  }

  poke() {
    this.user.tapped = this.now();
    if (this.doing === 'balloon' || this.doing === 'giant') {
      this.poked = true;
      return;
    }
    if (this.mode === 'air') return;
    const now = this.now();
    this.boops = [...this.boops.filter((t) => now - t < 4), now];
    this.start(booped(this, this.boops.length), 'booped');
  }

  /** You touched the page somewhere. */
  touched(x: number, y: number) {
    const u = this.user;
    u.x = x;
    u.y = y;
    u.tapped = this.now();
    // You want something it's playing with.
    for (const t of this.things) {
      if (!(t instanceof Copy)) continue;
      const near = [t.src, t.el].some((e) => {
        const r = e.getBoundingClientRect();
        return x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6;
      });
      if (near && this.free) {
        this.start(this.mode === 'ground' ? oops(this) : tumble(this), 'oops');
        return;
      }
    }
    if (!this.free || this.mode !== 'ground') return;
    const p = this.screen();
    const d = Math.hypot(p.x - x, p.y - 26 - y);
    if (d < 120 && (this.doing === 'nap' || (d < 70 && this.doing === 'rest' && chance(0.5)))) this.start(hurt(this, x), 'startled');
  }
  moved(x: number, y: number, mouse: boolean) {
    // The browser also says so when it's the page that moved under your mouse.
    if (x === this.user.x && y === this.user.y) return;
    Object.assign(this.user, { x, y, mouse, moved: this.now() });
  }
  scrolled(speed: number) {
    this.user.scrolled = this.now();
    if (speed > 1500 && this.mode === 'ground' && this.host !== this.room.air && this.free) this.over = { shock: 1, earL: 30, earR: 30, tail: 262, squash: 0.08 };
  }
  /** Another page opened. */
  paged() {
    if (this.free && (this.things.size || this.others.size)) this.start(this.mode === 'ground' && this.ledge ? oops(this) : tumble(this), 'paged');
  }
  /** Something happened in the app. */
  heard(what: string, value?: number) {
    if (!this.free || this.mode === 'air' || !this.here()) return;
    const act = feels(this, what, value);
    if (act) this.start(act, what);
  }

  override remove() {
    this.play(null);
    this.tidy();
    super.remove();
    this.room.remove();
  }
}
