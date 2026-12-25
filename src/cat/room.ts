import type { Ledge } from './body';

// The app as the cat sees it: edges to stand on, and things to play with. It only ever looks at the page and plays with
// copies. Nothing it does changes what's saved, and everything is back in its place afterwards.

export const visible = (e: Element) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
};
export const all = <T extends HTMLElement = HTMLElement>(q: string, on: ParentNode = document) => [...on.querySelectorAll<T>(q)].filter(visible);

const pen = document.createElement('canvas').getContext('2d')!;
/** Where the capitals of a line of text start, which is where a cat can walk on it. */
function wordTop(e: HTMLElement): DOMRect | null {
  const range = document.createRange();
  range.selectNodeContents(e);
  const r = range.getClientRects()[0];
  if (!r || !r.width) return null;
  const css = getComputedStyle(e);
  pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const m = pen.measureText('H');
  // The box of a line is as high as the font says, with the capitals somewhere inside it.
  const rise = m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
  const y = r.top + (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + rise;
  return new DOMRect(r.left, y, r.width, r.bottom - y);
}

export class Room {
  /** Over the page and the menus, under popups. */
  readonly air = layer('cat-air');
  /** Over popups too. */
  readonly over = layer('cat-air cat-over');
  /** How big the cat is. */
  size = 1;

  constructor() {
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

  /** The popup that's open, if there is one, from the moment it comes up until it starts to leave. */
  popup(): HTMLElement | null {
    if (!document.documentElement.classList.contains('locked')) return null;
    return [...document.querySelectorAll<HTMLElement>('.sheet:not(.leaving)')].at(-1) ?? null;
  }
  /** Where the screen ends, or the keyboard starts. */
  private bottom() {
    const v = window.visualViewport;
    return v && v.scale < 1.05 ? Math.min(window.innerHeight, v.offsetTop + v.height) : window.innerHeight;
  }
  /**
   * On a phone some popups are pages of their own, which follow your finger. Whoever stands in one has to be part of it, or
   * it comes along too late. While it's still on its way in there's no standing in it yet.
   */
  private inside(p: HTMLElement): HTMLElement {
    let l = p.querySelector<HTMLElement>(':scope > .cat-in');
    if (l) return l;
    const r = p.getBoundingClientRect();
    if (p.offsetTop > 1 || Math.abs(r.top) > 0.5 || r.width < window.innerWidth) return this.over;
    l = layer('cat-in');
    p.append(l);
    return l;
  }
  /** A popup is a floor of its own: its top edge, or without room for a cat above it, the button or the end of the screen below. */
  private perch(p: HTMLElement): Ledge {
    const r = p.getBoundingClientRect();
    // Where it's going, not where it is on its way there.
    if (p.offsetTop >= 60 * this.size) return { els: [], host: this.over, el: p, kind: 'sheet', l: r.left + 10, r: r.right - 10, y: r.top };
    const flat = { els: [], host: this.inside(p) };
    // How far you've pulled it.
    const by = flat.host === this.over ? 0 : r.top;
    const low = this.bottom();
    const bar = [...p.querySelectorAll<HTMLElement>('.mainbar')].map((e) => ({ e, r: e.getBoundingClientRect() })).map((x) => ({ ...x, top: x.r.top - by }))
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
    const bar = all('.screen .bar:not(.over)')[0];
    return bar ? bar.getBoundingClientRect().bottom : 0;
  }
  /** What's along the bottom of the screen: the menu, a button, a message, or the edge of the window. */
  floor(): Ledge {
    const p = this.popup();
    if (p) return this.perch(p);
    const end = this.bottom();
    const low = all('.tabbar, .strip, .frame > .mainbar, .frame > .composer, .page-in > .mainbar, .page-in > .composer').map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter((x) => x.r.bottom > end - 170 && x.r.top < end).sort((a, b) => a.r.top - b.r.top)[0];
    const wide = document.documentElement.clientWidth;
    return { el: low?.e ?? null, els: [], host: this.air, kind: 'floor', l: low?.r.left ?? 0, r: Math.min(wide, low?.r.right ?? wide), y: low?.r.top ?? end };
  }

  /** Every edge it could stand on now, with room for it above. */
  ledges(size: number): Ledge[] {
    const floor = this.floor();
    if (this.popup()) return [floor];
    const out: Ledge[] = [];
    const page = this.page();
    const head = 56 * size;
    const top = this.top();
    if (page) {
      const o = page.getBoundingClientRect();
      const add = (el: HTMLElement, kind: string, r = el.getBoundingClientRect()) => {
        if (r.width < 34 || r.top < top + head || r.top > floor.y - 14 || r.left > window.innerWidth - 30 || r.right < 30) return;
        if (el.closest('.scrolls, .talk-scroll, .sheet')) return;
        out.push({ el, els: [el], host: page, kind, l: r.left - o.left, r: r.right - o.left, y: r.top - o.top });
      };
      const main = page.parentElement!;
      for (const e of main.querySelectorAll<HTMLElement>('.cover')) add(e, 'cover');
      for (const e of main.querySelectorAll<HTMLElement>('.tile, .block, .half, .ask, .today-mine, .pick-block, .stat-one, .split-row, .field, .btn, .stat-bar')) add(e, 'block');
      for (const e of main.querySelectorAll<HTMLElement>('.cols i')) if (e.offsetHeight > 6) add(e, 'step');
      for (const e of main.querySelectorAll<HTMLElement>('h2.h-24, .count, .wall-line b')) {
        const r = wordTop(e);
        if (r) add(e, 'word', r);
      }
    }
    const rows: Ledge[] = [];
    for (const l of out.sort((a, b) => a.y - b.y || a.l - b.l)) {
      const next = rows.find((r) => r.kind !== 'step' && r.kind !== 'word' && l.kind !== 'step' && l.kind !== 'word' && Math.abs(r.y - l.y) < 2.5 && l.l - r.r < 18 && l.l >= r.l);
      if (!next) rows.push({ ...l });
      else {
        next.r = Math.max(next.r, l.r);
        next.els.push(...l.els);
      }
    }
    for (const e of all('.side-log, .rail-log')) {
      const r = e.getBoundingClientRect();
      if (r.top > head) rows.push({ el: e, els: [e], host: this.air, kind: 'menu', l: r.left, r: r.right, y: r.top });
    }
    // Under the menu on the left, the floor is the edge of the window.
    if (floor.l > 30) rows.push({ el: null, els: [], host: this.air, kind: 'corner', l: 0, r: floor.l, y: window.innerHeight });
    return [...rows, floor];
  }

  /** Is something open over the page? */
  busy() {
    return !!document.querySelector('.sheet, .menu') || document.documentElement.classList.contains('held');
  }

  /** Covers that lie in rows, small enough to push around. */
  covers(min = 34, max = 210) {
    const top = this.top();
    const floor = this.floor().y;
    return all('.screen .covers .cover, .screen .stat-wall .cover, .screen .day .cover, .screen .ask-strip .cover').filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width >= min && r.width <= max && r.top > top && r.bottom < floor;
    });
  }

  remove() {
    this.air.remove();
    this.over.remove();
    for (const e of document.querySelectorAll('.cat-floor')) e.remove();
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
    if (this.y >= low - 0.5 && this.rolls) this.vx *= 1 - 0.9 * dt;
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
    const r = src.getBoundingClientRect();
    const o = host.getBoundingClientRect();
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
    const r = this.src.getBoundingClientRect();
    const o = this.host.getBoundingClientRect();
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
export const squish = (e: Element) => e.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.86)', offset: 0.25 }, { transform: 'scaleY(1.05)', offset: 0.55 }, { transform: 'scaleY(1)' }].map((f) => ({ ...f, transformOrigin: '50% 100%' })), { duration: 420, easing: 'ease-out' });
