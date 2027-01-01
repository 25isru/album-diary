import { dockWidth, navWidth } from '../data/media';
import type { Ledge } from './body';

// The app as the cat sees it: edges to stand on, and things to play with. It only ever looks at the page and plays with
// copies. Nothing it does changes what's saved, and everything is back in its place afterwards.

let air: HTMLElement | null = null;
/** Does it stay where it is on the screen while the page goes by? */
function pinned(e: Element) {
  for (let p: Element | null = e; p instanceof HTMLElement; p = p.offsetParent) if (getComputedStyle(p).position === 'fixed') return true;
  return false;
}
/**
 * Where something is on the glass. While a page is flung or bounces at its end, an iPhone says that everything that's pinned
 * to the screen goes with it, and it doesn't. Her own layer is pinned as well, so that tells how far off it is.
 */
export function glass(e: Element): DOMRect {
  const r = e.getBoundingClientRect();
  const off = air?.isConnected ? air.getBoundingClientRect().top : 0;
  return Math.abs(off) > 0.01 && pinned(e) ? new DOMRect(r.x, r.y - off, r.width, r.height) : r;
}

/** The right edge of the page. On a computer Messages can be open beside it, and that's not hers. */
export const east = () => window.innerWidth - dockWidth();
export const west = navWidth;

export const visible = (e: Element) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < east();
};
export const all = <T extends HTMLElement = HTMLElement>(q: string, on: ParentNode = document) => [...on.querySelectorAll<T>(q)].filter(visible);

export class Room {
  /** Over the page and the menus, under popups. */
  readonly air = layer('cat-air');
  /** Over popups too. */
  readonly over = layer('cat-air cat-over');
  /** How big the cat is. */
  size = 1;

  constructor() {
    air = this.air;
    document.body.append(this.air, this.over);
  }

  /** The layer in the page that's open, which scrolls with it. */
  page(): HTMLElement | null {
    const main = [...document.querySelectorAll<HTMLElement>('.screen main.page')].find((m) => m.getClientRects().length);
    if (!main || main.classList.contains('split')) return null;
    let l = main.querySelector<HTMLElement>(':scope > .cat-floor');
    if (!l) {
      l = layer('cat-floor');
      main.append(l);
    }
    return l;
  }

  /** What it stands on in there: goes with the page, up to a point. */
  post(page: HTMLElement): HTMLElement {
    let l = page.parentElement!.querySelector<HTMLElement>(':scope > .cat-post');
    if (!l) {
      l = layer('cat-post');
      // What's above it pushes it down. A margin would too, but then it could never go up.
      l.append(document.createElement('div'), layer('cat-stay'));
      page.after(l);
    }
    return l.lastElementChild as HTMLElement;
  }
  /** At this height in the page, but never under the bar at the bottom, or with half of it past the one at the top. */
  keep(post: HTMLElement, y: number, page: HTMLElement) {
    const at = glass(page).top + y;
    const set = (e: HTMLElement, k: 'height' | 'top' | 'bottom', v: number) => {
      const px = `${v.toFixed(2)}px`;
      if (e.style[k] !== px) e.style[k] = px;
    };
    set(post.previousElementSibling as HTMLElement, 'height', y);
    set(post, 'top', Math.min(at, this.top() + 34 * this.size));
    set(post, 'bottom', this.bottom() - Math.max(at, this.foot()) - 1);
  }

  /** The popup that's open, if there is one, from the moment it comes up until it starts to leave. */
  popup(): HTMLElement | null {
    if (!document.documentElement.classList.contains('locked')) return null;
    return [...document.querySelectorAll<HTMLElement>('.sheet:not(.leaving)')].at(-1) ?? null;
  }
  /** Where the screen ends. A keyboard comes up in front of whatever is down there, and that goes for a cat too. */
  private bottom() {
    return glass(this.air).bottom || window.innerHeight;
  }
  /**
   * On a phone some popups are pages of their own, which follow your finger. Whoever stands in one has to be part of it, or
   * it comes along too late. While it's still on its way in there's no standing in it yet.
   */
  private inside(p: HTMLElement): HTMLElement {
    let l = p.querySelector<HTMLElement>(':scope > .cat-in');
    if (l) return l;
    const r = glass(p);
    if (p.offsetTop > 1 || Math.abs(r.top) > 0.5 || r.width < window.innerWidth) return this.over;
    l = layer('cat-in');
    p.append(l);
    return l;
  }
  /** A popup is a floor of its own: its top edge, or without room for a cat above it, the button or the end of the screen below. */
  private perch(p: HTMLElement): Ledge {
    const r = glass(p);
    // Where it's going, not where it is on its way there.
    if (p.offsetTop >= 60 * this.size) return { els: [], host: this.over, el: p, kind: 'sheet', l: r.left + 10, r: r.right - 10, y: r.top };
    const flat = { els: [], host: this.inside(p) };
    // How far you've pulled it.
    const by = flat.host === this.over ? 0 : r.top;
    const low = this.bottom();
    const bar = [...p.querySelectorAll<HTMLElement>('.mainbar')].map((e) => ({ e, r: glass(e) })).map((x) => ({ ...x, top: x.r.top - by }))
      .filter((x) => x.r.height && x.top > low * 0.5 && x.top + x.r.height <= low + 4).at(-1);
    if (bar && r.width > window.innerWidth - 40) return { ...flat, el: bar.e, kind: 'floor', l: 0, r: window.innerWidth, y: bar.top };
    return { ...flat, el: null, kind: 'floor', l: 0, r: document.documentElement.clientWidth, y: low };
  }
  /** Where a popup's edge ends up once it's there. */
  rests(L: Ledge) {
    return L.kind === 'sheet' ? (L.el as HTMLElement).offsetTop : L.y;
  }

  /** The left edge of the page: the menu is before it. */
  left() {
    const nav = document.querySelector<HTMLElement>('nav.side, nav.rail');
    return nav ? nav.getBoundingClientRect().right : 0;
  }
  /** The bottom edge of the bar along the top. */
  top() {
    if (this.popup()) return 0;
    const bar = [...document.querySelectorAll('.screen .bar:not(.over)')].map(glass).find((r) => r.height && r.bottom > 0 && r.right > 0 && r.left < east());
    return bar ? bar.bottom : 0;
  }
  /** The comment bar goes up and down with the keyboard, too fast to run after: whoever stands on it is part of it. */
  private typing(): Ledge | null {
    const bar = document.querySelector<HTMLElement>('.frame:is(.typing, .gliding) > .composer');
    if (!bar?.getClientRects().length) return null;
    let l = bar.querySelector<HTMLElement>(':scope > .cat-on');
    if (!l) bar.append((l = layer('cat-on')));
    return { el: bar, els: [], host: l, kind: 'floor', l: 0, r: bar.offsetWidth, y: 0 };
  }
  /** Where its floor is on the screen. */
  foot(L = this.floor()) {
    return glass(L.host).top + L.y;
  }
  /** What's along the bottom of the screen: the menu, a button, a message, or the edge of the window. `at`: where on it, see `ground`. */
  floor(at?: number, on = false): Ledge {
    const p = this.popup();
    if (p) return this.perch(p);
    return this.typing() ?? this.ground(at, on);
  }
  private lows: HTMLElement[] = [];
  private looked = -1000;
  /** All there is along the bottom. Where it is she sees every frame, what it is ten times a second. */
  private along() {
    const now = performance.now();
    if (now - this.looked > 100 || this.lows.some((e) => !e.isConnected)) {
      this.looked = now;
      this.lows = [...document.querySelectorAll<HTMLElement>('.tabbar, .strip, .toast, .frame > .mainbar, .frame > .composer, .page-in > .mainbar, .page-in > .composer, .deck-foot > .mainbar, .split-half > .mainbar, .split-half > .composer')];
    }
    return this.lows.filter((e) => !e.matches('.toast:is(.leaving, [data-drag])'));
  }
  /** Where the message is that's there now, if there is one. Whoever is behind it can't be seen. */
  note(): DOMRect | null {
    const e = this.along().find((x) => x.matches('.toast'));
    const r = e && glass(e);
    return r?.height ? r : null;
  }
  /**
   * The same, whatever is open over the page. A message as wide as the screen is the floor for everybody. One that leaves
   * room beside it is only for who is behind it (`at`), or on it already (`on`).
   */
  ground(at?: number, on = false): Ledge {
    const end = this.bottom();
    const wide = Math.min(east(), document.documentElement.clientWidth);
    const lows = this.along().map((e) => ({ e, r: glass(e), note: e.matches('.toast') }))
      .filter((x) => x.r.height && x.r.right > 0 && x.r.left < wide && (x.r.bottom > end - 170 || x.e.closest('.deck-foot')) && x.r.top < end)
      .sort((a, b) => a.r.top - b.r.top);
    const narrow = lows.find((x) => x.note && x.r.width <= wide * 0.8);
    const low = lows.find((x) => x !== narrow);
    if (narrow && at !== undefined) {
      const { left, right, top, bottom } = narrow.r;
      const by = on ? 0 : 24 * this.size;
      if (at > left - by && at < right + by && bottom > (low?.r.top ?? end) - 50 * this.size) return { el: narrow.e, els: [], host: this.air, kind: 'floor', l: left, r: right, y: top };
    }
    const side = low?.note ? undefined : low?.r;
    // While picking on a computer, that button has the words above its left side.
    const beside = low?.e.closest('.deck-foot') ? low.r.width : 0;
    return { el: low?.e ?? null, els: [], host: this.air, kind: 'floor', l: (side?.left ?? 0) + Math.min(Math.max(beside * 0.55, beside && 265), Math.max(0, beside - 90)), r: Math.min(wide, side?.right ?? wide) - (beside && 26 * this.size), y: low?.r.top ?? end };
  }

  /**
   * Every edge it could stand on now, with room for it above. Covers are solid, and so is whatever is along the bottom.
   * Everything else is air: words, buttons, fields. It's only a place to be if you can tell by looking.
   */
  ledges(size: number): Ledge[] {
    const floor = this.floor();
    if (this.popup()) return [floor];
    const out: Ledge[] = [];
    const page = this.page();
    const head = 56 * size;
    const top = this.top();
    const foot = this.foot(floor);
    const note = this.note();
    if (page) {
      const o = page.getBoundingClientRect();
      const add = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        if (note && r.left < note.right && r.right > note.left && r.top > note.top + 5 * size && r.top - head < note.bottom) return;
        if (r.width < 34 || r.top < top + head || r.top > foot - 14 || r.left > east() - 30 || r.right < 30) return;
        if (el.closest('.scrolls, .talk-scroll, .sheet, .deck, .deck-strip')) return; // a cover that moves away sideways is no place to sit
        out.push({ el, els: [el], host: page, kind: 'cover', l: r.left - o.left, r: r.right - o.left, y: r.top - o.top });
      };
      const main = page.parentElement!;
      for (const e of main.querySelectorAll<HTMLElement>('.cover')) add(e);
    }
    const rows: Ledge[] = [];
    for (const l of out.sort((a, b) => a.y - b.y || a.l - b.l)) {
      const next = rows.find((r) => Math.abs(r.y - l.y) < 2.5 && l.l - r.r < 18 && l.l >= r.l);
      if (!next) rows.push({ ...l });
      else {
        next.r = Math.max(next.r, l.r);
        next.els.push(...l.els);
      }
    }
    // While picking on a computer, the lower edge of the big cover: the small ones under it slide along.
    const [deck, strip] = page ? ['.deck-main > .deck', '.deck-strip'].map((q) => page.parentElement!.querySelector<HTMLElement>(q)) : [];
    if (page && deck && strip) {
      const o = page.getBoundingClientRect();
      const r = deck.getBoundingClientRect();
      rows.push({ el: strip, els: [], host: page, kind: 'spot', l: r.left - o.left, r: r.right - o.left, y: strip.getBoundingClientRect().top - o.top });
    }
    // Under the menu on the left, the floor is the edge of the window. So it is under the half of a page that has no button.
    if (floor.l > 30) rows.push({ el: null, els: [], host: this.air, kind: 'corner', l: 0, r: floor.el?.closest('.split-half') ? floor.l : Math.min(floor.l, this.left()), y: this.bottom() });
    return [...rows, floor];
  }

  /** Is something open over the page? */
  busy() {
    return !!document.querySelector('.sheet, .menu') || document.documentElement.classList.contains('held');
  }

  /** Covers that lie in rows, small enough to push around. */
  covers(min = 34, max = 210) {
    const top = this.top();
    const floor = this.foot();
    return all('.screen .covers .cover, .screen .stat-wall .cover, .screen .day .cover, .screen .ask-strip .cover').filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width >= min && r.width <= max && r.top > top && r.bottom < floor;
    });
  }

  remove() {
    if (air === this.air) air = null;
    this.air.remove();
    this.over.remove();
    for (const e of document.querySelectorAll('.cat-floor, .cat-post, .cat-on, .cat-in')) e.remove();
  }
}

function layer(cls: string) {
  const e = document.createElement('div');
  e.className = cls;
  e.setAttribute('aria-hidden', 'true');
  return e;
}

/** Something loose in a layer. It can be thrown, and it bounces off the floor it's given. */
export class Thing {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  rot = 0;
  spin = 0;
  scale = 1;
  gravity = 0;
  floor = Infinity;
  /** It stays between these. */
  l = -Infinity;
  r = Infinity;
  bounce = 0.45;
  /** Rolls: turns as far as it goes. */
  rolls = false;
  /** How soon it stops rolling. */
  drag = 0.9;
  hits = 0;

  constructor(readonly el: HTMLElement, public host: HTMLElement, x: number, y: number, readonly w: number, readonly h: number) {
    this.x = x;
    this.y = y;
    el.classList.add('cat-thing');
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    // Behind the cat.
    host.prepend(el);
    this.draw();
  }
  tick(dt: number) {
    if (this.gravity) this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += (this.rolls ? (this.vx / (this.w / 2)) * (180 / Math.PI) : this.spin) * dt;
    const low = this.floor - this.h;
    if (this.y > low) {
      this.y = low;
      if (this.vy > 60) this.hits++;
      this.vy = this.vy > 60 ? -this.vy * this.bounce : 0;
      if (!this.rolls) this.vx *= 0.9;
      this.spin *= 0.6;
    }
    if ((this.x < this.l && this.vx < 0) || (this.x > this.r - this.w && this.vx > 0)) this.vx *= -0.6;
    if (this.y >= low - 0.5 && this.rolls) this.vx *= 1 - this.drag * dt;
    this.draw();
  }
  draw() {
    this.el.style.transform = `translate3d(${this.x.toFixed(2)}px, ${this.y.toFixed(2)}px, 0) rotate(${this.rot.toFixed(2)}deg) scale(${this.scale.toFixed(3)})`;
  }
  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }
  remove() {
    this.el.remove();
  }
}

/** A copy of something on the page, to push around. The real one is only out of sight until it's `home` again. */
export class Copy extends Thing {
  constructor(readonly src: HTMLElement | SVGElement, host: HTMLElement) {
    const r = glass(src);
    const o = glass(host);
    const el = src.cloneNode(true) as HTMLElement;
    // What it had from where it was.
    const css = getComputedStyle(src);
    for (const k of ['color', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'whiteSpace', 'fontVariationSettings'] as const) el.style[k] = css[k];
    for (const e of [el, ...el.querySelectorAll('*')]) for (const a of ['data-album', 'data-slot', 'id']) e.removeAttribute(a);
    super(el, host, r.left - o.left, r.top - o.top, r.width, r.height);
    src.style.visibility = 'hidden';
  }
  /** Where the real one is now. */
  private spot() {
    const r = glass(this.src);
    const o = glass(this.host);
    return { x: r.left - o.left, y: r.top - o.top };
  }
  /** Flies back to where it belongs. */
  *fly(secs = 0.45): Generator<number | undefined, void, unknown> {
    this.gravity = this.vx = this.vy = this.spin = 0;
    this.floor = Infinity;
    this.rolls = false;
    const from = { x: this.x, y: this.y, rot: ((this.rot + 180) % 360 + 360) % 360 - 180, scale: this.scale };
    const t0 = performance.now();
    for (let k = 0; k < 1 && this.src.getClientRects().length;) {
      k = Math.min(1, (performance.now() - t0) / 1000 / secs);
      // Slightly past it, and back.
      const e = 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2;
      const to = this.spot();
      this.x = from.x + (to.x - from.x) * e;
      this.y = from.y + (to.y - from.y) * e;
      this.rot = from.rot * (1 - e);
      this.scale = from.scale + (1 - from.scale) * e;
      this.draw();
      yield undefined;
    }
  }
  override remove() {
    super.remove();
    this.src.style.removeProperty('visibility');
  }
}

/** Small moves of the real thing, which it always comes back from. */
export const sway = (e: Element, deg: number, secs = 1.1, origin = '50% 0%') => {
  const frames = [0, 1, -0.72, 0.5, -0.33, 0.2, -0.1, 0].map((k) => ({ transform: `rotate(${deg * k}deg)`, transformOrigin: origin }));
  return e.animate(frames, { duration: secs * 1000, easing: 'ease-in-out' });
};
export const press = (e: Element, k = 0.92) => e.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
export const hop = (e: Element, x: number, y: number, deg = 0, delay = 0) => e.animate(
  [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) rotate(${deg}deg)`, offset: 0.3, easing: 'cubic-bezier(.5, 0, .8, .6)' }, { transform: 'none', offset: 0.72 }, { transform: `translate(${x * 0.12}px, ${y * 0.2}px) rotate(${-deg * 0.2}deg)`, offset: 0.84 }, { transform: 'none' }],
  { duration: 620, delay, easing: 'cubic-bezier(.2, .8, .4, 1)' }
);
