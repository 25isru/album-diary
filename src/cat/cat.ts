import { demo } from '../data/demo';
import type { Mood } from '../data/types';
import { Body, chance, clamp, pick, rnd, type Act, type Ledge, type Pace } from './body';
import { Bowl, type Eaten, type Supper } from './bowl';
import { REST, type Food } from './dish';
import { GROWN, INKS, type Build, type Pose } from './draw';
import { BORN, buildAt, FITS, JUMPS, SEES, WALKS } from './ages';
import { Copy, east, glass, Room, west, type Thing } from './room';
import { comes, meal, out, snubs, wakes } from './meals';
import { brings, errand, walks, type Errand, type Mail } from './sign';
import { jokeOf, unwraps } from './toys';
import { GARMENTS, worn } from './wear';
import { TRICKS, aboard, arrive, booped, caught, chase, climb, feeling, feels, hears, huh, hurt, judge, off, onToast, oops, petted, reborn, spill, swat, tumble, warm, type Trick } from './acts';

/** What she could always do, until the year begins and she has to be given it. */
export const EVERYTHING = ['carton', 'balloon', 'umbrella', 'fishing', 'board', 'shades', 'phones'];

/** How often each trick has been seen, and when, so there's always something new. */
type Diary = Record<string, { n: number; at: number }>;
const DIARY = 'rotation-cat-diary';
/** What this device has seen of her dinner: what she's eaten and how much is left of what she's at, whether she was gone, and which way. */
interface Seen { date: string; ate: string[]; begun: { id: string; left: number } | null; gone: boolean; way: -1 | 1 }
const SEEN = demo ? 'rotation-cat-dinner-demo' : 'rotation-cat-dinner';
/** How often the album you heard comes back to her, in seconds. */
const HUMS = 60;
const HUM = TRICKS.find((t) => t.name === 'feel')!;
/** What she still feels like on an empty stomach. */
const QUIET = new Set(['nap', 'yawn', 'groom', 'stretch', 'sly', 'crawl', 'squeal']);

const FIRST = new Date(`${BORN}T00:00`).getTime();

/** What it may know and do in the app. */
export interface AppSide {
  /** An album from Listen later, to bring you. */
  gift: () => { id: string; bg: string; src: string } | null;
  open: (albumId: string) => void;
  /** You've seen her get this. */
  showed: (id: string) => void;
  /** You've had this sign. */
  gave: (id: string) => void;
  /** You tapped her while she held it up: where you write one back. */
  answer: () => void;
}

/** What she's been given. */
export interface Dress {
  /** What she has on. */
  on: string[];
  /** All she has. */
  has: string[];
  /** What you haven't seen yet, the oldest first. */
  fresh: string[];
  /** What today's album does to her. */
  joke: string | null;
}
/** Brat green. */

export class Cat extends Body {
  readonly room: Room;
  readonly bowl: Bowl;
  readonly things = new Set<Thing>();
  /** Other cats, if there are any. */
  readonly others = new Set<Body>();
  readonly hit = document.createElement('div');
  /** What it's doing, by name. */
  doing = '';
  /** You: where your pointer was last, and when you did what. */
  readonly user = { x: -999, y: -999, mouse: false, moved: -99, tapped: -99, busy: -99, scrolled: -99, down: false };
  /** Set when you tap it in the middle of a trick that wants to know. */
  poked = false;
  /** What she has on (see wear.ts), and everything she has: her clothes, and the toys she can play with. */
  clothes: readonly string[] = [];
  has: ReadonlySet<string> = new Set(EVERYTHING);
  playing = false;
  /** Where it opened an album from, to go back there. */
  opened: { from: string; at: number } | null = null;
  private diary: Diary;
  private recent: string[] = [];
  private frames = 0;
  private lost = 0;
  private spots: { L: Ledge; y?: number }[] = [];
  /** The popup it knows about. */
  private popup: HTMLElement | null = null;
  /** How fast the page goes by. */
  private wind = 0;
  private turned = 0;
  /** Holds its breath: for trying things out. */
  paused = false;
  private grip: { x: number; y: number; vx: number; vy: number; at: number; id: number; x0: number; y0: number; t0: number; on: boolean; timer: number } | null = null;
  private strokes = 0;
  boops: number[] = [];

  /** Every frame, for as long as the trick lasts. */
  each: ((dt: number) => void) | null = null;

  /** How big it is here once it's grown, and so how big things are. */
  base: number;
  /** How many days old it is. Below 0 it hasn't been born yet, and it's as it always was. */
  day: number;

  constructor(room: Room, size: number, readonly app: AppSide, day: number) {
    super(room.air, size);
    this.room = room;
    this.bowl = new Bowl(room);
    this.base = size;
    this.day = day;
    this.build = buildAt(day);
    this.root.classList.add('the-cat');
    this.hit.className = 'cat-hit';
    this.grow(size);
    // On a layer of its own that never changes: a finger lets go of what's moved to another place in the page.
    room.over.append(this.hit);
    try {
      this.diary = JSON.parse(localStorage.getItem(DIARY) ?? '{}');
    } catch {
      this.diary = {};
    }
    try {
      this.seen = { ...this.seen, ...JSON.parse(localStorage.getItem(SEEN) ?? '{}') };
    } catch { /* as if it's the first time */ }
    this.below = (x, y0, y1, host) => this.catches(x, y0, y1, host);
    this.touch();
    this.root.style.visibility = 'hidden';
  }

  now() {
    return performance.now() / 1000;
  }
  /** `base`: how big it is here once it's grown. */
  override grow(base: number) {
    this.base = base;
    super.grow(base * this.build.size);
    this.bowl.sized(base);
    this.room.size = this.size;
    // However small it is, a finger isn't.
    this.reachable = { w: Math.max(46, 62 * this.size), h: Math.max(46, 58 * this.size) };
    this.hit.style.width = `${this.reachable.w}px`;
    this.hit.style.height = `${this.reachable.h}px`;
  }
  private reachable = { w: 62, h: 58 };
  /** This old, from now on. */
  age(day: number) {
    this.day = day;
    this.build = this.shaped(day);
    this.grow(this.base);
    this.feel();
  }
  /** Another day in the app. */
  aged(day: number) {
    if (day === this.day) return;
    // From one day to the next you don't see it. But once a cat turns into a kitten.
    if (this.free && this.here() && Math.abs(buildAt(day).size - this.build.size) > 0.1) this.start(reborn(this, day), 'born');
    else this.age(day);
  }
  // --- her things (see toys.ts and wear.ts)

  joke: string | null = null;
  /** How far the others like her drift away from her, 0 to 1. */
  echo = 0;
  private joked = -99;
  private fresh: string[] = [];
  private dress: Dress | null = null;
  /** What she has now. Something new she only puts on when you're looking. */
  dressed(d: Dress) {
    this.dress = d;
    this.fresh = d.fresh;
    this.has = new Set(d.has);
    if (d.joke !== this.joke) this.joked = d.joke ? this.now() - 70 : -99;
    this.joke = d.joke;
    this.wearsNow();
  }
  private wearsNow() {
    const d = this.dress!;
    const on = d.on.filter((id) => !this.fresh.includes(id));
    // Until then she has on what was there before.
    const same = on.join() === this.clothes.join() && this.extras.ink === this.herself.ink;
    this.clothes = on;
    if (!same || !this.prop) this.extras = { ...this.extras, ...this.herself };
  }
  /** Is there something to show you, and are you looking? */
  private get proud() {
    if (this.trying && !this.clothes.includes(this.trying)) this.trying = '';
    return (this.fresh.length > 0 || !!this.trying) && !this.indoors && !this.blind && !this.mood && !this.moving(0.9) && !this.room.busy() && this.idle() > 0.8 && !document.querySelector('.toast');
  }
  /** On, but something came up before she could show it off. */
  private trying = '';
  private *shows(): Act {
    const again = this.trying;
    const id = again || this.fresh[0];
    let on = false;
    try {
      yield* unwraps(this, id, () => {
        on = true;
        this.fresh = this.fresh.filter((x) => x !== id);
        this.wearsNow();
        this.trying = this.clothes.includes(id) ? id : '';
      }, !!again);
      this.trying = '';
    } finally {
      if (on) this.app.showed(id);
    }
  }
  /** A sign she has for you (see sign.ts), and how far she's got with it. */
  mail: Mail | null = null;
  private errand: Errand | null = null;
  private get job(): Errand | null {
    const e = this.errand;
    // One you've started to read she finishes, even if the next is there. One that was taken back before that is gone.
    if (e && (e.done || (!e.given && this.mail?.id !== e.mail.id))) this.errand = null;
    if (!this.errand && this.mail) this.errand = errand(this.mail);
    return this.errand;
  }
  /** May she bring it now? */
  private get posts() {
    return !!this.job && !this.supper?.gone && !this.indoors && !this.blind && !this.moving(0.9) && !this.room.busy() && this.idle() > 0.5 && !document.querySelector('.toast');
  }
  private *delivers(): Act {
    const e = this.job;
    if (!e) return;
    yield* brings(this, e, () => {
      if (this.mail?.id === e.mail.id) this.mail = null;
      this.app.gave(e.mail.id);
    });
  }
  /** She's on her own page, where she has a room to herself. */
  indoors = false;
  inside(yes: boolean) {
    if (yes === this.indoors) return;
    this.indoors = yes;
    if (yes) {
      this.play(null);
      this.tidy();
      this.root.style.visibility = 'hidden';
      this.hit.style.display = 'none';
    } else if (!this.gone) {
      this.lift();
      this.mode = 'ground';
      this.start(arrive(this), 'arrive');
    }
  }
  /** She isn't in the app now, for one reason or another. */
  get absent() {
    return this.gone || this.indoors;
  }

  // --- dinner (see meals.ts)

  /** What the app says about it. `null`: there isn't any, or not known yet. */
  supper: Supper | null = null;
  private seen: Seen = { date: '', ate: [], begun: null, gone: false, way: -1 };
  /** How far she is with leaving: packed (1), and stopped halfway for a last look (2). */
  packed: 0 | 1 | 2 = 0;
  /** She's on her way back in, with her things. */
  returning = false;
  /** She left. */
  gone = false;
  /** It's another day, and what's in the bowl is still yesterday's. */
  finishing = false;
  private changing = false;
  /** On a page where it doesn't belong the bowl stays until then. */
  private visit = 0;
  /** 0: she's fine. 1: hungry, though one of you does feed her. 2: nobody did yesterday. 3: nor the day before, and she's had it. */
  get mood(): 0 | 1 | 2 | 3 {
    const s = this.supper;
    if (s?.gone) return 3;
    if (!s || this.bowl.full) return 0;
    if (s.bowl[0] || s.bowl[1] || !s.nobody) return s.hungry ? 1 : 0;
    return s.nobody > 1 ? 3 : 2;
  }
  private shaped(day: number): Build {
    const b = buildAt(day);
    if (b === GROWN || !this.supper) return b;
    return { ...b, belly: this.bowl.full && !this.bowl.due ? 1.08 : this.mood ? 0.95 : 1 };
  }
  /** Looks like it feels. */
  private feel() {
    const m = this.mood;
    this.temper = m === 3 ? { lid: 0.3, slant: 0.5, pout: 1, earL: 12, earR: 12 } : m === 2 ? { lid: 0.2, slant: -0.4, pout: 1 } : m === 1 ? { pout: 1 } : {};
    this.build = this.shaped(this.day);
  }
  private remember(x: Partial<Seen>) {
    this.seen = { ...this.seen, ...x };
    try {
      localStorage.setItem(SEEN, JSON.stringify(this.seen));
    } catch { /* it forgets */ }
  }
  /**
   * What the app knows about her dinner now. `undefined`: it can't tell, and then it's as it was here last time.
   * On another day the bowl has that day's food at once, unless it's midnight and she's here for it (`midnight`): then she
   * finishes what's left first. `had`: you only went to look at that day, and by now she's eaten it.
   */
  dined(next: Supper | null | undefined, { midnight = false, had = false } = {}) {
    const was = this.supper;
    if (!next) {
      if (next === null) {
        this.supper = null;
        if (this.gone) this.home();
      } else if (!was && this.seen.gone) this.vanish();
      this.feel();
      return;
    }
    this.supper = next;
    if (!was || was.gone) {
      // As it was when you got here, or something for her to come back to.
      this.bowl.fill(next.bowl, was && had ? this.whole(next) : this.had(next), !was || was.date !== next.date);
      if (next.gone) this.vanish();
      else if (this.gone || this.seen.gone) this.home();
    } else if (was.date !== next.date && !midnight) {
      this.finishing = this.changing = false;
      // Whatever she was at, that's gone.
      if (this.ledge?.kind === 'bowl') this.start(out(this), 'rest');
      else if (this.doing === 'dinner') this.start(this.breather(), 'rest');
      this.bowl.empty();
      this.bowl.fill(next.bowl, had ? this.whole(next) : this.had(next), true);
      if (next.gone) this.vanish();
    } else if (was.date !== next.date) {
      const half = this.bowl.food.filter((f) => f && f.left > REST).length === 1;
      if (half && this.bowl.stands && this.here() && !next.gone) this.finishing = true;
      else this.changing = true;
    } else if (!this.finishing && !this.changing) {
      const before = this.bowl.food.map((f) => f?.id);
      this.bowl.fill(next.bowl, this.had(next), false);
      if (this.bowl.food.some((f, i) => f && f.id !== before[i])) {
        this.visit = this.now() + 7;
        if (this.free) this.notice(this.bowl.x, this.bowl.y - 200, 1.6);
      }
    }
    this.feel();
  }
  /** All of a dinner, if there was one: half of it she leaves until the other half is there. */
  private whole(s: Supper): Eaten {
    return { ate: s.bowl.every(Boolean) ? s.bowl.map((p) => p!.id) : [], begun: null };
  }
  /** What she's had of it here already. */
  private had(s: Supper): Eaten {
    return this.seen.date === s.date ? this.seen : { ate: [], begun: null };
  }
  /** Every bite counts, also when you close the app in the middle of one. */
  swallowed({ id, left }: Food) {
    // What's left at midnight is yesterday's.
    if (!this.supper || this.finishing) return;
    const { ate } = this.had(this.supper);
    const done = left <= REST + 0.01;
    this.remember({ date: this.supper.date, ate: done ? [...ate, id] : ate, begun: done ? null : { id, left } });
    if (this.bowl.full && !this.bowl.due) {
      this.visit = this.now() + 3;
      this.feel();
    }
  }
  /** At her bowl, or on her way there. Then nothing but your hand takes her away from it: it's what you gave her. */
  eating = false;
  private get atBowl() {
    return this.eating && this.ledge?.kind === 'bowl';
  }
  /** There's something it won't put off: dinner, or leaving. */
  private get called() {
    const { bowl } = this;
    return (!!this.supper?.gone || (bowl.stands && (bowl.due || this.finishing))) && !this.room.busy() && !this.moving(0.9);
  }
  /** Off the screen, on the side where the app ends. */
  wayOut(): -1 | 1 {
    return this.room.left() ? 1 : -1;
  }
  /** Out of sight, and out of the app. */
  went() {
    this.remember({ gone: true, way: this.wayOut() });
    this.gone = true;
    this.packed = 0;
    this.returning = false;
    this.root.style.visibility = 'hidden';
    this.hit.style.display = 'none';
    this.bowl.left(this.seen.way);
  }
  private vanish() {
    this.play(null);
    this.tidy();
    this.went();
  }
  private home() {
    this.gone = this.returning = false;
    this.remember({ gone: false });
    this.bowl.left(0);
    this.start(comes(this), 'comes');
  }
  private dinnerTime(dt: number) {
    const { bowl, supper } = this;
    if (bowl.expecting || this.eating || (bowl.due && this.visit > this.now())) this.visit = Math.max(this.visit, this.now() + 4);
    bowl.wanted = !!supper && !this.changing && !this.indoors && (bowl.home || this.visit > this.now());
    if (this.finishing && !bowl.up) {
      this.finishing = false;
      this.changing = true;
    }
    if (this.changing && !bowl.up) {
      this.changing = false;
      bowl.empty();
      if (supper) bowl.fill(supper.bowl, this.had(supper), true);
      this.feel();
    }
    // It can smell that in its sleep.
    if (this.calm && (this.called || this.posts) && this.easy) this.start(wakes(this), 'wakes');
    if (bowl.taken && this.ledge?.kind !== 'bowl' && this.doing !== 'dinner') bowl.taken = false;
    bowl.tick(dt, this.base);
  }

  /** It can't see yet. */
  get blind() {
    return this.day >= 0 && this.day < SEES;
  }
  /** How far up it can jump. */
  get spring() {
    return this.day < 0 || this.day >= JUMPS ? Infinity : this.day < WALKS ? 0 : 230 * this.base;
  }
  /** Can it do this at its age? */
  knows(t: Trick) {
    if (t.needs && !this.has.has(t.needs)) return false;
    return this.day < 0 ? t.to === undefined : this.day >= (t.from ?? 0) && this.day < (t.to ?? Infinity);
  }
  /** The layer over everything that's open now. */
  get sky() {
    return this.room.popup() ? this.room.over : this.room.air;
  }
  /** Out of the page and on top of it, where nothing that opens or closes can hide it. */
  private lift() {
    this.moveTo(this.sky, this.was);
  }
  private get inPage() {
    return this.host.classList.contains('cat-floor');
  }
  /** A finger moves the page before any script hears of it. So in a page it stands on something the browser itself keeps between the bars. */
  protected override postIn(host: HTMLElement) {
    this.postAt = NaN;
    return host.classList.contains('cat-floor') ? this.room.post(host) : null;
  }
  protected override setPost(y: number) {
    super.setPost(y);
    this.room.keep(this.post!, y, this.host);
  }
  /** Seconds since you last did anything. */
  idle() {
    return this.now() - Math.max(this.user.moved, this.user.tapped, this.user.busy, this.user.scrolled);
  }
  /** Is the page going by, or about to? Then nothing in it can be stood on, or played with. */
  moving(secs = 0.3) {
    return this.user.down || this.now() - this.user.scrolled < secs;
  }
  /** It's where it can be seen, and not in your hand. */
  get free() {
    return this.mode !== 'held' && !this.absent;
  }

  // --- its life

  start(act: Act, name: string) {
    if (this.absent) return;
    this.doing = name;
    this.play(this.then(act));
  }
  private *then(act: Act): Act {
    this.tidy();
    yield* act;
    this.tidy();
    yield* this.live();
  }
  /** With this on as well, for as long as it takes. */
  wears(id: string) {
    this.extras = { ...this.extras, on: [...(this.extras.on ?? []), id] };
  }
  /** How she looks when there's nothing going on. */
  private get herself() {
    const j = this.joke;
    return { on: worn(j && GARMENTS[j] ? [...this.clothes, j] : this.clothes), ink: j ? INKS[j] : undefined };
  }
  /** Stops pretending: no props, and only her own clothes. */
  tidy() {
    this.extras = this.herself;
    this.prop = null;
    this.propBehind = false;
    this.calm = false;
    this.look = null;
    this.tread = 0;
    this.glide = false;
    this.eating = false;
    this.hurry = 1;
    this.over = {};
    if (this.echo) this.canvas.style.filter = '';
    this.echo = 0;
    this.poked = false;
    this.each = null;
    this.halt();
    this.back = this.peeks = false;
    if (this.absent) this.root.style.visibility = 'hidden';
    else this.root.style.removeProperty('visibility');
    for (const t of this.things) t.remove();
    this.things.clear();
    for (const o of this.others) o.remove();
    this.others.clear();
  }

  *live(): Act {
    while (!this.absent) {
      this.doing = 'rest';
      // With a sign for you she comes in from the side, whatever she'd have done.
      const straight = this.posts && walks(this);
      if (!this.here() && !straight) yield* arrive(this);
      if (this.owes && this.mode === 'ground') {
        yield* this.pays();
        continue;
      }
      if (!straight) yield* this.rest();
      if (this.posts) {
        this.doing = 'sign';
        try {
          yield* this.delivers();
        } finally {
          this.tidy();
        }
        yield 0.3;
        continue;
      }
      const dinner = this.moving(0.9) ? null : meal(this);
      if (dinner) {
        this.doing = 'dinner';
        try {
          yield* dinner;
        } finally {
          this.tidy();
        }
        if (this.finishing && !this.bowl.food.some((f) => f && f.left > 0.02)) {
          this.finishing = false;
          this.changing = true;
        }
        // It may have come to nothing. Then not again at once.
        yield 0.3;
        continue;
      }
      if (this.proud) {
        this.doing = 'new';
        try {
          yield* this.shows();
        } finally {
          this.tidy();
        }
        continue;
      }
      const next = this.choose();
      if (!next) {
        yield 0.2;
        continue;
      }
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
    if (this.absent) return '';
    const all = name ? TRICKS.filter((t) => t.name === name) : TRICKS.filter((t) => t.w > 0 && this.knows(t) && (t.popup || !this.room.busy())).sort((a, b) => (this.diary[a.name]?.n ?? 0) - (this.diary[b.name]?.n ?? 0) || Math.random() - 0.5);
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
    else if (this.mode === 'float') yield* tumble(this);
    yield* this.show(t, what);
    yield* this.live();
  }

  private choose(): { t: Trick; what: unknown } | null {
    if (this.moving(0.9)) return null;
    // Nothing big while you're in the middle of something.
    const idle = this.idle();
    const popup = this.room.busy();
    if (this.album.length && !popup && !this.blind && this.mood < 2 && this.now() - this.hummed > HUMS) {
      this.hummed = this.now();
      return { t: HUM, what: true };
    }
    const joke = this.joke ? jokeOf(this.joke) : undefined;
    if (joke && !popup && !this.blind && !this.mood && this.now() - this.joked > 75) {
      this.joked = this.now();
      return { t: joke, what: true };
    }
    const night = new Date().getHours();
    const score = (t: Trick) => {
      if (!this.knows(t) || this.recent.includes(t.name) || (t.idle ?? 0) > idle || (popup && !t.popup)) return 0;
      // What it did before it was born, it has yet to learn.
      const last = this.diary[t.name];
      const d = last && last.at < FIRST && Date.now() > FIRST ? undefined : last;
      const rested = d ? clamp((Date.now() - d.at) / 1000 / (t.rare ? 900 : 240), 0.05, 1) : 1;
      // Kittens sleep most of the day.
      const wants = QUIET.has(t.name) || !this.mood ? 1 : this.mood === 1 ? 0.5 : 0;
      const sleepy = t.name !== 'nap' ? 1 : (night >= 23 || night < 7 ? 4 : 1) * (this.day < 0 || this.day >= WALKS ? 1 : this.blind ? 5 : 2.5);
      return t.w * (d ? 1 : 3.2) * rested * sleepy * wants;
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
    // Not with half of it off the screen.
    const p = this.screen();
    const side = 36 * this.size;
    // Nor off the end of what's hers of the floor.
    const o = this.ledge?.kind === 'floor' ? this.on(this.ledge) : null;
    const [l, r] = o ? [Math.max(side, o.x + this.ledge!.l), Math.min(east() - side, o.x + this.ledge!.r)] : [side, east() - side];
    const inside = l < r ? clamp(p.x, l, r) : p.x;
    if (Math.abs(inside - p.x) > 4 && this.ledge && this.mode === 'ground') yield* this.walk(this.x + inside - p.x);
    if (this.blind) {
      if (this.stance !== 'loaf' && this.stance !== 'curl') this.hold(pick(['loaf', 'curl'] as const));
      yield rnd(1.2, 3.2);
      return;
    }
    // Some minutes it can't sit still, others it can't be bothered.
    const secs = rnd(1.1, 4.2) * (1.35 + Math.sin(this.now() / 47) * 0.95);
    if (this.stance === 'stand' || this.stance === 'crouch') this.hold(pick(['stand', 'sit', 'sit', 'loaf'] as const));
    for (let t = 0; t < secs;) {
      // Dinner, or something to show, or it has had enough.
      if (this.called || this.proud || this.posts) return;
      const u = this.user;
      // Not where you were, but where you are.
      if (this.now() - u.moved < 2 && u.mouse) this.look = u;
      else this.look = chance(0.35) ? null : { x: rnd(0, east()), y: this.screen().y - rnd(-60, 160) };
      // Its eyes and head do most of the looking. It only turns around for something behind it, and not all the time.
      if (this.look && this.now() - this.turned > 2.4) {
        const dx = this.look.x - this.screen().x;
        if (dx * this.dir < -50 && chance(0.7)) {
          this.turned = this.now();
          this.dir = dx > 0 ? 1 : -1;
        }
      }
      if (chance(0.2)) this.mods = { ...this.mods, tilt: pick([-13, 13]) };
      else if (!this.mood && chance(0.12)) this.mods = { ...this.mods, blep: 1 };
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
    // What she stands on can be further down than the floor is somewhere else.
    const low = this.ledge?.kind === 'spot' || this.ledge?.kind === 'corner' ? window.innerHeight : this.on(this.room.floor()).y;
    return p.x > -20 && p.x < east() + 20 && p.y > this.room.top() + 14 && p.y - 40 < low + 4;
  }
  /** Is any of it on the screen, whatever there is to stand on now? */
  private get shown() {
    const p = this.screen();
    return this.root.style.visibility !== 'hidden' && this.pose.sink < 40 && p.x > -20 && p.x < east() + 20 && p.y > 4 && p.y - 30 * this.size < window.innerHeight;
  }
  /** Every edge it could get to. */
  ledges() {
    const all = this.room.ledges(this.size);
    const up = this.spring;
    if (up === Infinity) return all;
    const floor = all[all.length - 1];
    const y = (up && this.here() ? this.screen() : this.on(floor)).y;
    return all.filter((L) => L === floor || (up > 0 && L.kind !== 'corner' && this.on(L).y > y - up));
  }
  /** Where a point of a ledge is on the screen. */
  on(L: Ledge, x = 0) {
    const o = glass(L.host);
    return { x: o.left + x, y: o.top + L.y };
  }
  /** The row an element is in, or its own top edge. */
  rowOf(e: HTMLElement): Ledge | null {
    return this.ledges().find((L) => L.els.includes(e)) ?? null;
  }
  /** Any edge made up for the occasion. */
  spot(e: Element, y: number, l: number, r: number, host = this.room.page() ?? this.room.air): Ledge {
    const o = glass(host);
    return { el: e, els: [], host, kind: 'spot', l: l - o.left, r: r - o.left, y: y - o.top };
  }

  /** It doesn't run before it can walk. */
  override *walk(x: number, pace: Pace = 'walk', keep: Partial<Pose> = {}, backwards = false): Act {
    const slow = this.day < 0 || this.day >= 24 ? pace : this.blind || pace === 'walk' ? 'walk' : 'trot';
    yield* super.walk(x, slow, keep, backwards);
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
    // It jumps, however far, as long as you can follow it.
    if (up < 430 * s && this.mode === 'ground') {
      const near = clamp(here.x, to.x - rnd(70, 150) * s, to.x + rnd(70, 150) * s);
      if (Math.abs(near - here.x) > 6) yield* this.walk(this.x + near - here.x, pace, keep);
      here = this.screen();
      const far = Math.abs(here.x - to.x);
      if (far < 620 * s && this.mode === 'ground') {
        if (far > 8) yield* this.turnTo(this.x + to.x - here.x);
        yield* this.leap({ x, y: L.y, host: L.host, ledge: L }, rnd(16, 34) + far * 0.1);
        // Its legs are new, or a size too big.
        if (this.doing === 'wander' && this.day >= 0 && this.day < FITS && chance(0.35)) yield* spill(this);
        return;
      }
    }
    yield* this.duck();
    yield* this.popUp(L, x);
  }
  /** Can it be behind this? Not where some of it would stick out into nowhere. */
  hides(L: Ledge, x: number) {
    if (L.kind === 'floor' || L.kind === 'corner') return true;
    if (L.kind === 'spot' || !L.el) return false;
    const w = 46 * this.size;
    return x - w > L.l && x + w < L.r && L.el.getBoundingClientRect().height > 62 * this.size;
  }
  protected override edge() {
    const L = this.ledge;
    if (!L?.el || L.kind === 'floor' || L.kind === 'corner') return undefined;
    const s = this.size;
    return { l: (L.l - this.x) / s, r: (L.r - this.x) / s, h: L.el.getBoundingClientRect().height / s };
  }
  /** Down behind the edge it stands on. */
  *duck(): Act {
    if (this.ledge && !this.hides(this.ledge, this.x)) {
      const f = this.room.floor();
      const o = glass(f.host).left;
      yield* this.leap({ x: clamp(this.screen().x + rnd(-60, 60), f.l + 30, f.r - 30) - o, y: f.y, host: f.host, ledge: f }, 20);
    }
    this.hold('crouch', { squash: 0.12 });
    yield 0.12;
    this.extras = { ...this.extras, behind: true };
    this.hold('crouch', { sink: 64 });
    yield 0.24;
  }
  *popUp(L: Ledge, x: number, peek = chance(0.6)): Act {
    if (!this.hides(L, x)) {
      // Nothing to come up from behind, so it drops in.
      const to = this.on(L, x);
      this.into(this.sky);
      this.ledge = null;
      this.mode = 'ground';
      this.x = to.x + pick([-1, 1]) * rnd(30, 110) * this.size;
      this.y = -24;
      this.extras = { ...this.extras, behind: false };
      this.snap('leap');
      this.root.style.removeProperty('visibility');
      yield* this.leap({ x, y: L.y, host: L.host, ledge: L }, 3, true);
      return;
    }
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
    // Not in the page: that may be going somewhere.
    if (!this.host.isConnected) this.moveTo(this.sky, this.was);
    else if (this.inPage) this.moveTo(this.sky);
    // Where it can't get up to, it can still be put.
    this.spots = this.room.ledges(this.size).map((L) => ({ L }));
    super.drop(vx, vy);
  }
  /** What it comes down on. The page may well be moving meanwhile, so everything is where it is now, not where it was. */
  private catches(x: number, y0: number, y1: number, host: HTMLElement): Ledge | null {
    const o = glass(host);
    const sx = o.left + x;
    const rects = new Map<HTMLElement, DOMRect>();
    let hit: { L: Ledge; y: number } | null = null;
    const low = this.spots.at(-1);
    for (const q of this.spots) {
      const { L } = q;
      if (!L.host.isConnected) continue;
      let r = rects.get(L.host);
      if (!r) rects.set(L.host, (r = glass(L.host)));
      if (L.kind === 'sheet') L.y = glass(L.el!).top;
      const y = r.top + L.y;
      const was = Math.max(q.y ?? y, y);
      q.y = y;
      // Not on a page that's going by: that would only carry it off.
      if (q !== low && this.moving()) continue;
      const over = sx >= r.left + L.l - 3 && sx <= r.left + L.r + 3;
      if ((over || q === low) && o.top + y0 <= was + 1 && o.top + y1 >= y && (!hit || y < hit.y)) hit = { L, y };
    }
    if (!hit && low && o.top + y1 > this.on(low.L).y) hit = { L: low.L, y: 0 };
    if (!hit) return null;
    if (hit.L === low?.L) {
      // Past its end there's nothing under her. A button is as wide as it looks, also where its words are: she walks on from there.
      const at = this.on(low.L).x;
      const e = low.L.el?.getBoundingClientRect();
      if (Math.max(at + low.L.l - sx, sx - at - low.L.r) > 40 * this.size && !(e && sx > e.left && sx < e.right)) {
        // Or there's something further down.
        const under = this.spots.some(({ L }) => L !== low.L && L.host.isConnected && this.on(L).y > o.top + y0 && sx >= this.on(L).x + L.l && sx <= this.on(L).x + L.r);
        if (!under || this.moving()) this.start(off(this), 'off');
        return null;
      }
    }
    return hit.L;
  }
  private was = { left: 0, top: 0 };

  // --- every frame

  override tick(dt: number) {
    this.frames++;
    const p = this.room.popup();
    if (p !== this.popup) {
      this.popup = p;
      this.popped(p);
    }
    this.dinnerTime(dt);
    if (this.absent) return;
    const [begin, end] = [west(), east()];
    if (end < this.end || begin > this.begin) this.squeezed();
    [this.begin, this.end] = [begin, end];
    if (this.mode === 'held' && this.grip) this.dangle(dt);
    super.tick(dt);
    this.each?.(dt);
    for (const t of this.things) t.tick(dt);
    for (const o of this.others) o.tick(dt);
    if (this.host.isConnected && this.host.getClientRects().length) {
      const r = glass(this.host);
      this.was = { left: r.left, top: r.top };
    } else if (this.mode !== 'held') {
      // The page under it closed.
      this.moveTo(this.sky, this.was);
      if (this.here()) this.start(tumble(this), 'tumble');
      else this.start(arrive(this), 'arrive');
      return;
    }
    if (this.mode === 'ground' && this.ledge && (this.ledge.kind === 'sheet' || this.ledge.kind === 'floor' || this.frames % 4 === 0)) this.stay(this.ledge, dt);
    if (this.frames % 6 === 0 && this.mode === 'ground' && this.ledge?.kind === 'cover' && this.doing !== 'toast' && this.covered()) this.start(onToast(this), 'toast');
    this.blow();
    // Scrolled out of sight: it comes along after a while.
    if (this.frames % 20 === 0 && this.mode === 'ground' && (this.doing === 'rest' || this.doing === 'nap')) {
      this.lost = this.here() ? 0 : this.lost + 1;
      if (this.lost > 1 && this.now() - this.user.scrolled > 0.2) {
        this.lost = 0;
        this.start(arrive(this), 'arrive');
      }
    }
  }
  override paint() {
    if (this.absent) return false;
    if (this.echo) {
      // There's more than one of her, and they aren't quite in time.
      const far = (k: number, x: number) => `${(Math.sin(this.t * k) * x * this.echo * this.size).toFixed(1)}px`;
      this.canvas.style.filter = `drop-shadow(${far(1.3, 7)} ${far(0.9, 2)} 0 #a3195f) drop-shadow(${far(-0.8, 9)} ${far(1.1, 2)} 0 #4d1a6e)`;
    }
    for (const o of this.others) o.paint();
    if (this.frames % 8 === 0 && this.mode !== 'held') {
      const off = this.root.style.visibility === 'hidden' || (this.host !== this.room.over && !this.popup?.contains(this.host) && this.room.busy());
      this.hit.style.display = off ? 'none' : '';
    }
    const s = this.size;
    this.hit.style.transform = `translate3d(${(this.was.left + this.x - this.reachable.w / 2 + this.dir * 3 * s).toFixed(1)}px, ${(this.was.top + this.y + s - this.reachable.h).toFixed(1)}px, 0)`;
    return super.paint();
  }

  /** Where the page began and ended a moment ago. */
  private begin = 0;
  private end = 0;
  /** Messages opened over her, or you pull its edge or the menu's her way: that pushes her along. */
  private squeezed() {
    const floor = this.mode === 'ground' && this.ledge?.kind === 'floor';
    const [x, room] = [this.screen().x, 30 * this.size];
    // A cover that moves over takes her along. On the floor the menu can come toward her.
    const far = Math.max(0, x - (east() - room)) || (floor ? Math.min(0, x - (west() + room)) : 0);
    if (!this.free || !far || this.doing === 'off' || this.root.style.visibility === 'hidden') return;
    if (floor && Math.abs(far) < 60) this.x -= far;
    else this.start(off(this), 'off');
  }
  /** How far it still has to go sideways, to stand on a message or next to it. */
  private beside = 0;
  /** On a cover with a message in front of it: then it can't be seen. */
  private covered(): boolean {
    const n = !this.blind && this.host !== this.room.over ? this.room.note() : null;
    if (!n) return false;
    const p = this.screen();
    const s = this.size;
    return p.x > n.left - 8 * s && p.x < n.right + 8 * s && p.y > n.top + 5 * s && p.y - 40 * s < n.bottom;
  }
  /** What it stands on may move, or be gone. */
  private stay(L: Ledge, dt: number) {
    if (L.kind === 'bowl') {
      const by = this.bowl.x - (L.l + L.r) / 2;
      L.l += by;
      L.r += by;
      this.x += by;
      this.y = L.y = this.bowl.seat;
      if (this.bowl.up < 0.9) this.start(tumble(this), 'tumble');
      return;
    }
    if (L.kind === 'sheet') {
      // Rides along, up as it opens and down in your hand.
      const y = glass(L.el!).top;
      if (Math.abs(y - L.y) > 0.3) {
        this.jolt((L.y - y) * 30);
        this.y = L.y = y;
      }
      return;
    }
    if (L.kind === 'floor') {
      const s = this.size;
      const at = this.screen().x;
      const on = !!L.el?.matches('.toast');
      const now = this.room.floor(at, on);
      // Up onto a message that's in front of it, and off again past its end: with its feet on it, or well beside it.
      if (now.el !== L.el && now.host === L.host) {
        if (now.el?.matches('.toast')) this.beside = clamp(at, now.l + 20 * s, now.r - 20 * s) - at;
        else if (on && L.el!.isConnected && !L.el!.matches('.leaving')) {
          const n = glass(L.el!);
          this.beside = (at > (n.left + n.right) / 2 ? n.right + 28 * s : n.left - 28 * s) - at;
        }
      }
      if (this.beside) {
        const by = Math.abs(this.beside) < 0.5 ? this.beside : this.beside * (1 - Math.exp(-dt * 14));
        this.beside -= by;
        this.x += by;
      }
      // The page it came up with has arrived, or you started writing: from here on it moves when that does.
      if (now.host !== L.host && this.host === L.host) {
        this.moveTo(now.host);
        Object.assign(L, { host: now.host, l: now.l, r: now.r, y: this.y });
        this.was = glass(this.host);
      }
      const d = now.y - L.y;
      if (d) L.y = Math.abs(d) < 0.5 ? now.y : L.y + d * (1 - Math.exp(-dt * 20));
      this.y = L.y;
      Object.assign(L, { el: now.el });
      return;
    }
    if (!L.el) return;
    if (!L.el.isConnected || !L.el.getClientRects().length) {
      this.start(tumble(this), 'tumble');
      return;
    }
    const y = L.el.getBoundingClientRect().top - glass(L.host).top;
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

  /** The page goes by: its fur blows, and it doesn't let itself be carried out of sight. */
  private blow() {
    if (this.wind && this.now() - this.user.scrolled > 0.09) {
      if (this.inPage) this.jolt(-this.wind);
      this.wind = 0;
      this.gust = {};
    }
    if (!this.post || this.mode !== 'ground' || !this.ledge || !this.free) return;
    // How far the page has gone on without it.
    const off = this.post.getBoundingClientRect().top - this.was.top - this.postAt;
    if (!(Math.abs(off) >= 1)) {
      // The bars may have changed.
      if (this.frames % 30 === 0) this.setPost(this.postAt);
      return;
    }
    this.y += off;
    if (off < 0) {
      // The bar along the bottom picks it up.
      const f = this.room.floor();
      this.moveTo(f.host, this.was);
      this.ledge = f;
      this.y = f.y;
      this.bump(0.12);
      if (this.doing !== 'rest' && this.doing !== 'nap') this.start(this.breather(), 'rest');
    } else {
      // And at the top it hops off.
      this.lift();
      this.start(aboard(this, rnd(-60, 60), -rnd(150, 260)), 'hop');
    }
  }
  private *breather(): Act {
    this.hold('sit');
    yield 0.4;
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
      // It feels it straight away, whatever comes of it.
      this.bump(0.32);
      this.notice(e.clientX, e.clientY, 0.6);
      this.grip = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, at: now, id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, on: false, timer: 0 };
      this.grip.timer = window.setTimeout(() => this.grip && !this.grip.on && this.start((this.mood === 3 && snubs(this, 3)) || petted(this, () => !!this.grip && !this.grip.on), 'petted'), 280);
    });
    h.addEventListener('pointermove', (e) => {
      const g = this.grip;
      if (!g || g.id !== e.pointerId) {
        // Stroked with the mouse.
        if (e.pointerType === 'mouse' && this.free) {
          this.strokes += Math.hypot(e.movementX, e.movementY);
          if (this.strokes > 260 && this.doing !== 'petted' && !this.eating) {
            this.strokes = 0;
            const till = () => this.now() - this.user.moved < 0.5 && this.strokes >= 0;
            if (this.mood < 3) this.start(petted(this, till), 'petted');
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
        if (performance.now() - g.t0 < 280 && !this.through(g.x, g.y)) this.poke();
        return;
      }
      const still = performance.now() - g.at > 90;
      // By the scruff, it hangs under your finger: its feet are further down.
      this.y += 34 * this.size;
      if (this.screen().x > east() - 14 * this.size) {
        this.start(off(this), 'off');
        return;
      }
      this.moveTo(this.sky);
      this.mode = 'air';
      this.start(tumble(this, still ? 0 : clamp(g.vx * 0.8, -1500, 1500), still ? 0 : clamp(g.vy * 0.8, -1500, 900)), 'thrown');
    };
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  }
  /** It sat on a button you wanted. The button gets your tap, and the cat gets out of the way. */
  private through(x: number, y: number) {
    const on = document.elementsFromPoint(x, y).find((e) => e !== this.hit && !this.root.contains(e));
    const b = on?.closest<HTMLElement>('button, a, input, textarea, label, [role="button"]');
    // In the page only the ones so small that it hides them.
    if (!b?.closest('.sheet, .menu, .toast, .strip, .mainbar, .tabbar, .nav, .side, .rail, .text-btn, .ib')) return false;
    if (this.mode === 'ground' && !this.atBowl) this.start(aboard(this, (x < east() / 2 ? 1 : -1) * rnd(190, 300), -rnd(360, 430)), 'hop');
    if (b.matches('input, textarea')) b.focus();
    else b.click();
    return true;
  }
  private dangle(dt: number) {
    const g = this.grip!;
    const o = glass(this.host);
    // At your finger, not on its way there.
    const k = Math.min(1, dt * 60);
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
    if (this.doing === 'balloon' || this.doing === 'giant' || (this.doing === 'sign' && this.prop)) {
      this.poked = true;
      return;
    }
    if (this.eating) {
      // She heard you. She's eating.
      this.bump(0.2);
      this.flick(this.left ? 'earL' : 'earR', 260);
      this.left = !this.left;
      return;
    }
    if (this.mode === 'air') {
      // Up again.
      this.vy = -rnd(520, 700);
      this.vx += rnd(-90, 90);
      this.whirl(1);
      this.puff('star', 3);
      return;
    }
    const now = this.now();
    this.boops = [...this.boops.filter((t) => now - t < 4), now];
    this.start((!this.blind && snubs(this, this.boops.length)) || booped(this, this.boops.length), 'booped');
  }

  /** Nothing in its paws, and nobody else around. */
  private get easy() {
    return this.free && this.mode === 'ground' && !this.things.size && !this.others.size && !this.prop && this.here();
  }
  /** Your finger came down somewhere. It looks, but whether that's a tap or the start of a scroll it can't know yet. */
  pressed(x: number, y: number) {
    const u = this.user;
    u.x = x;
    u.y = y;
    u.tapped = this.now();
    if (this.free) this.notice(x, y, 1);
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
  }
  /** You tapped the page. `blank`: where there's nothing to press. */
  touched(x: number, y: number, blank = false) {
    if (!this.easy || this.moving() || this.eating) return;
    if (this.blind) {
      if (this.doing !== 'nap' || Math.hypot(this.screen().x - x, this.screen().y - y) < 150) this.start(hears(this, x), 'hears');
      return;
    }
    // She's not talking to you.
    if (this.mood === 3) return;
    const p = this.screen();
    const d = Math.hypot(p.x - x, p.y - 26 - y);
    if (this.doing === 'nap') {
      if (d < 150) this.start(hurt(this, x), 'startled');
    } else if (blank && !this.room.busy()) this.start(chase(this, x, y), 'chase');
    else if (d < 125 * this.size) this.start(chance(0.75) ? swat(this, x, y) : hurt(this, x), 'swat');
  }
  moved(x: number, y: number, mouse: boolean) {
    // The browser also says so when it's the page that moved under your mouse.
    if (x === this.user.x && y === this.user.y) return;
    Object.assign(this.user, { x, y, mouse, moved: this.now() });
    // It follows a finger with its eyes, wherever that goes.
    if (!mouse && this.free) this.notice(x, y, 0.7);
  }
  /** `speed`: how fast, and which way. */
  scrolled(speed: number) {
    this.user.scrolled = this.now();
    const was = this.wind;
    this.wind = speed;
    if (!this.free || this.mode !== 'ground' || this.calm) return;
    const k = clamp(Math.abs(speed) / 1800, 0, 1);
    if (k < 0.04) return;
    // What it was playing with goes back where it belongs: that's on its way out of the screen.
    if ([...this.things].some((t) => t instanceof Copy)) {
      this.start(this.ledge ? this.breather() : tumble(this), 'rest');
      return;
    }
    if (this.inPage) {
      // Carried along: ears back, holding on.
      this.jolt(speed - was);
      this.gust = { earL: 38 * k, earR: 38 * k, lookY: speed > 0 ? -0.8 : 0.9, pupil: 1, tail: speed > 0 ? 222 - 44 * k : 222 + 50 * k, ...(k > 0.9 ? { shock: 1 } : {}) };
    } else this.gust = { lookY: speed > 0 ? -0.7 : 0.6, pupil: 0.8 };
  }
  /** You're typing. So is it. */
  typed(e: Element) {
    if (!this.easy || this.calm) return;
    const r = e.getBoundingClientRect();
    this.notice(r.left + r.width / 2, r.top + r.height / 2, 1.2);
    this.left = !this.left;
    this.flick(this.left ? 'ay' : 'by', -330);
    this.flick(this.left ? 'earL' : 'earR', 200);
  }
  private left = false;
  /** You put your finger on some stars, or took them away (0): then it never said anything. */
  rated(stars: number) {
    if (stars) {
      if (this.easy && !this.eating) this.start(!this.blind ? judge(this, stars) : stars >= 3 ? warm(this, 2) : hears(this, this.user.x), 'judge');
    } else if (this.doing === 'judge') this.start(huh(this), 'huh');
  }
  /** Another page opened, just now: the old one isn't there any more, and the new one hasn't been seen yet. */
  paged(home = false) {
    this.bowl.home = home;
    this.wind = 0;
    this.gust = {};
    if (!this.free) return;
    // The bowl goes with you until she's done.
    if (this.eating) this.visit = this.now() + 7;
    if (this.atBowl) return;
    const { vx, vy } = this;
    const up = this.mode === 'air';
    this.lift();
    if (!this.shown) this.start(arrive(this), 'arrive');
    else this.start(up ? aboard(this, vx * 0.5, Math.min(vy, 200)) : aboard(this), 'hop');
  }
  /** A popup opened, or another one, or it's on its way out. */
  private popped(p: HTMLElement | null) {
    if (!this.free || this.atBowl) return;
    this.gust = {};
    this.moveTo(this.room.over, this.was);
    // Off a popup it stays up in the air until that's gone.
    this.start(!this.shown ? arrive(this) : p ? climb(this) : aboard(this, rnd(-55, 55), -rnd(500, 580)), 'hop');
  }
  /** The window is another size. */
  sized(size: number) {
    if (size !== this.base) this.grow(size);
    if (this.free && !this.here() && this.screen().x < east()) this.start(arrive(this), 'arrive');
  }
  /** How the last album you heard felt to you: yours of today, or until there is one, of yesterday. */
  album: Mood[] = [];
  private hummed = -HUMS + 9;
  /**
   * What she has yet to do about something you just did. The popup you did it in closes at that very moment, and she has to
   * get down from it first. So it waits until she's landed, and no longer than a few seconds.
   */
  private debt: { stars?: number; mood?: Mood[]; till: number } | null = null;
  get owes() {
    if (this.debt && this.now() > this.debt.till) this.debt = null;
    return !!this.debt;
  }
  private owe(what: { stars?: number; mood?: Mood[] }) {
    if (!this.free || this.supper?.gone) return;
    this.debt = { ...(this.owes ? this.debt : null), ...what, till: this.now() + 9 };
    // On her way somewhere she gets to it when she's there. Anything else can wait.
    if (this.mode === 'ground' && this.here() && !this.eating && !['hop', 'arrive', 'tumble', 'new', 'sign'].includes(this.doing)) this.start(this.breather(), 'rest');
  }
  private *pays(): Act {
    const d = this.debt!;
    if (d.stars !== undefined) {
      const act = feels(this, 'log', d.stars);
      d.stars = undefined;
      this.doing = 'log';
      if (act) yield* act;
      this.tidy();
    }
    if (d.mood?.length && !this.blind && this.mood < 2) {
      this.doing = 'feels';
      const from = this.now();
      try {
        yield* feeling(this, d.mood);
      } finally {
        this.tidy();
        // If you were too quick for her, she does it again where you can see it. What came in meanwhile stays.
        if (this.debt === d && this.now() - from > 1.8) this.debt = null;
      }
      this.hummed = this.now();
    }
    if (this.debt === d) this.debt = null;
  }
  /** You said how an album felt. */
  felt(mood: Mood[]) {
    if (mood.length) this.owe({ mood });
  }
  /** You logged one. */
  logged(stars: number, mood: Mood[]) {
    // Not the same face twice in a row.
    this.owe(this.now() - this.hummed < 12 ? { stars } : { stars, mood });
  }
  /** Something else happened in the app. */
  heard(what: string, value?: number) {
    if (this.doing === 'new' || this.owes || this.eating) return;
    if (this.mode !== 'ground' || !this.here()) return;
    const act = feels(this, what, value);
    if (act) this.start(act, what);
  }

  override remove() {
    this.play(null);
    this.tidy();
    super.remove();
    this.bowl.remove();
    this.room.remove();
  }
}
