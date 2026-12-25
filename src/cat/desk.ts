import { buildAt } from './ages';
import { Body, chance, clamp, rnd, type Act, type Ledge } from './body';
import { AMBER, board, cardboard, errand, fit, holding, holds, lower, measure, raise, shows, type Board } from './sign';
import { layout } from './hand';
import { CREAM } from './pen';

// Where you write a sign: she holds it up, and the letters come out in her hand while you type. She takes it, and comes back
// for the next one. The old ones hang on the wall behind her.

const DPR = () => Math.min(2.5, window.devicePixelRatio || 1);
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Now {
  day: number;
  /** What she has on. */
  on: string[];
  /** Is there a sign to write on? */
  has: boolean;
  /** She isn't here. */
  gone: boolean;
}

export class Desk {
  private body!: Body;
  private readonly s: Board = board();
  private now: Now = { day: -2, on: [], has: false, gone: true };
  private raf = 0;
  private last = 0;
  /** She has something else to do than hold it while you write. */
  private away = false;
  /** How far she's gone down behind the edge, to make room. */
  private dip = 0;
  private put = '';
  private made = 0;

  /** `room`: how high it is above her feet. `busy`: she's away, or back. */
  constructor(private readonly host: HTMLElement, private readonly input: HTMLInputElement, private readonly base: number, private readonly room: () => number, private readonly busy: (yes: boolean) => void) {
    if (still()) return;
    const frame = (t: number) => {
      this.raf = requestAnimationFrame(frame);
      if (document.hidden || t - this.last < 12) return;
      const dt = Math.min(0.034, (t - this.last) / 1000);
      this.last = t;
      if (!this.body) return;
      this.says(dt);
      this.body.tick(dt);
      this.body.paint();
    };
    this.raf = requestAnimationFrame(frame);
  }
  private get ledge(): Ledge {
    return { el: null, els: [], host: this.host, kind: 'floor', l: -999, r: 9999, y: this.host.clientHeight };
  }
  /** So that the sign is in the middle, not she. */
  private get home() {
    return this.host.clientWidth / 2 - this.s.x * this.base;
  }
  private get end() {
    return this.host.clientWidth + 90 * this.base;
  }
  set(next: Now) {
    const was = this.now;
    this.now = next;
    if (!this.body || was.day !== next.day) {
      this.body?.play(null);
      this.body?.remove();
      const build = buildAt(next.day);
      const k = 1 / build.size;
      const b = new Body(this.host, this.base * build.size, DPR(), { w: 168 * k, h: 236 * k, x: 76 * k, y: 230 * k });
      b.build = build;
      b.prop = holding(this.s);
      b.propBehind = true;
      this.body = b;
      this.made = performance.now();
      fit(b, this.s);
      this.s.up = next.has ? 1 : 0;
      b.place(this.ledge, this.home);
      if (next.has) holds(b, { lookY: 0, lookX: -0.4 });
      b.snap(b.stance, b.mods);
      if (!still()) b.play(this.waits());
    }
    this.body.extras = { on: next.on };
    this.body.root.style.visibility = next.gone ? 'hidden' : '';
    this.show();
  }
  sized() {
    if (!this.body) return;
    this.body.place({ ...this.ledge }, this.away ? this.body.x : this.home);
    this.show();
  }
  /** Without moving. */
  show() {
    if (!still() || !this.body) return;
    this.s.up = this.now.has ? 1 : 0;
    if (this.now.has) holds(this.body, { lookX: 0 });
    else this.body.hold('sit');
    this.says(9);
    this.body.snap(this.body.stance, this.body.mods);
    this.body.t += 0.2;
    this.body.paint();
  }

  /** What's on it, how big it is, and where you tap to write on it. */
  private says(dt: number) {
    const { s, input, base } = this;
    const b = this.body;
    const typed = input.value;
    if (!this.away) {
      const blank = !typed.trim();
      s.text = blank ? 'Write something' : typed;
      s.hint = blank;
      // It blinks, like the one it stands in for.
      s.caret = document.activeElement === input && (still() || Math.floor(performance.now() / 530) % 2 === 0) ? (blank ? 0 : input.selectionStart ?? typed.length) : undefined;
    } else s.hint = s.caret = undefined;
    const high = this.room() / base;
    s.room = (this.host.clientWidth / 2 - 18) / base;
    s.tall = 146;
    // With a keyboard there's no room for both of them. Her eyes stay in sight.
    const wants = s.up > 0 || this.now.has ? measure(s).h * measure(s).z : 0;
    const to = clamp(wants + s.low + 5 - high, 0, s.low * 0.62);
    this.dip += (to - this.dip) * Math.min(1, dt * 14);
    if (Math.abs(to - this.dip) < 0.2) this.dip = to;
    s.tall = Math.min(146, high - s.low + this.dip - 5);
    if (b.mode === 'ground' && b.ledge) b.y = b.ledge.y = this.host.clientHeight + this.dip * base;

    const { w, h, z } = measure(s);
    const at = !this.away && this.now.has && s.up > 0.9 ? [this.home + s.x * base - w * z * base, b.y - (s.low + h * z) * base, 2 * w * z * base, h * z * base].map(Math.round) : null;
    const key = String(at);
    if (key === this.put) return;
    this.put = key;
    input.style.display = at ? '' : 'none';
    if (at) Object.assign(input.style, { left: `${at[0]}px`, top: `${at[1]}px`, width: `${at[2]}px`, height: `${at[3]}px` });
  }
  private off(yes: boolean) {
    if (yes === this.away) return;
    this.away = yes;
    this.busy(yes);
  }

  // --- what she does

  private *waits(): Act {
    const b = this.body;
    const { s } = this;
    for (;;) {
      if (this.now.has && s.up < 1) {
        s.text = 'Write something';
        s.hint = true;
        yield* raise(b, s);
      } else if (!this.now.has && s.up > 0) yield* lower(b, s);
      else if (this.now.has) {
        const typed = !!this.input.value;
        holds(b, { lookY: typed ? -1 : 0, lookX: typed ? 0.2 : -0.4 });
        yield 0.4;
      } else {
        b.hold('sit', { tilt: rnd(-7, 7), lookX: rnd(-0.8, 0.8), smile: chance(0.3) ? 1 : 0 });
        yield rnd(1, 2.4);
      }
    }
  }
  /** In from the other side. */
  private *comes(): Act {
    const b = this.body;
    b.place(this.ledge, -80 * this.base);
    yield* b.walk(this.home, 'trot');
    b.dir = 1;
    b.x = this.home;
    b.hold('sit', { lookX: 0 });
    yield () => !b.turning;
  }
  private *leaves(): Act {
    yield* this.body.walk(this.end, 'trot');
  }
  /** She takes it. `gone`: with it out of sight. */
  gives(text: string, gone: () => void) {
    const { s } = this;
    const b = this.body;
    if (still()) {
      this.show();
      return gone();
    }
    this.off(true);
    s.text = text;
    const act = function* (this: Desk): Act {
      holds(b, { smile: 1 });
      yield 0.45;
      yield* lower(b, s);
      yield* this.leaves();
      yield 0.2;
      gone();
      yield 0.5;
      yield* this.comes();
      this.off(false);
      yield* this.waits();
    };
    b.play(act.call(this));
  }
  /** Something for you, and you're here already. `gave`: you've had time to see it. */
  brings(from: string, text: string, gave: () => void, done: () => void) {
    const { s } = this;
    const b = this.body;
    if (still() || this.now.gone) {
      gave();
      done();
      return;
    }
    this.off(true);
    const act = function* (this: Desk): Act {
      if (performance.now() - this.made > 900) {
        yield* lower(b, s);
        yield* this.leaves();
        yield 0.4;
      }
      s.up = 0;
      yield* this.comes();
      yield* shows(b, s, errand({ id: '', from, text }), gave);
      done();
      this.off(false);
      yield* this.waits();
    };
    b.play(act.call(this));
  }
  leave() {
    cancelAnimationFrame(this.raf);
    this.body?.play(null);
    this.body?.remove();
  }
}

// ---------------------------------------------------------------------------

const sharp = (v: HTMLCanvasElement, w: number, h: number) => {
  const k = Math.min(3, window.devicePixelRatio || 1);
  v.width = Math.round(w * k);
  v.height = Math.round(h * k);
  Object.assign(v.style, { width: `${w}px`, height: `${h}px` });
  const c = v.getContext('2d')!;
  c.scale(k, k);
  return c;
};
const TILT = [-0.045, 0.035, 0.028, -0.04, 0.02];
/** One on the wall, as wide as its canvas may be. `n`: they don't hang the same. */
export function pinned(v: HTMLCanvasElement, wide: number, text: string, mine: boolean, n: number) {
  const l = layout(text, 96);
  const [w, h] = [l.w + 7, l.h + 14];
  const z = Math.min(1.5, (wide - 14) / (2 * w + 5));
  const turn = TILT[n % TILT.length] * Math.min(1, 60 / w);
  const high = Math.ceil((h + 6) * z + Math.abs(turn) * 2 * w * z + 4);
  const c = sharp(v, wide, high);
  c.translate(wide / 2, high / 2);
  c.rotate(turn);
  c.scale(z, z);
  c.translate(0, -h / 2);
  cardboard(c, n, l, w, h, { seed: 860 + (n % 9) * 37, fill: mine ? AMBER : CREAM, edge: 1.8 });
}
/** Next to each other, as many as fit. The first can be one that isn't there yet. */
export function row(v: HTMLCanvasElement, signs: { text: string; mine: boolean; hint?: boolean }[]) {
  const [wide, high] = [v.clientWidth, 112];
  if (!wide) return;
  const c = sharp(v, wide, high);
  v.style.width = '';
  let x = 0;
  signs.forEach((s, n) => {
    const l = layout(s.text, 96);
    const [w, h] = [l.w + 7, l.h + 14];
    const z = Math.min(1.5, (high - 16) / (h + 4), (wide - 8) / (2 * w + 6));
    if (x + (2 * w + 6) * z > wide) return;
    c.save();
    c.translate(x + (w + 3) * z, high / 2);
    c.rotate(TILT[n % TILT.length] * 0.7);
    c.scale(z, z);
    c.translate(0, -h / 2);
    cardboard(c, n, l, w, h, { seed: 860 + n * 37, fill: s.mine ? AMBER : CREAM, hint: s.hint, edge: 1.8 });
    c.restore();
    x += (2 * w + 6) * z + 12;
  });
}
