import type { Mood } from '../data/types';
import { ageOn } from './ages';
import type { Supper } from './bowl';
import { Cat, EVERYTHING, type AppSide, type Dress } from './cat';
import { Room } from './room';
import type { Mail } from './sign';

export type { Supper } from './bowl';
export type { AppSide, Dress } from './cat';
export type { Mail } from './sign';

/** What the app tells it. */
export interface Living {
  heard: (what: string, value?: number) => void;
  /** You logged an album: how good it was, and how it felt. */
  logged: (stars: number, mood: Mood[]) => void;
  /** How an album felt to you: she pulls the face for it. */
  felt: (mood: Mood[]) => void;
  /** How today's felt. It stays with her. */
  tuned: (mood: Mood[]) => void;
  playing: (on: boolean) => void;
  /** `home`: it's Today, where her bowl is. */
  paged: (home: boolean) => void;
  /** Her dinner. `null`: there is none yet. `undefined`: no telling. */
  dined: (supper: Supper | null | undefined, how: { midnight: boolean; had: boolean }) => void;
  /** Her clothes, her toys, and what's new. `null`: before the year she has what she always had. */
  dressed: (dress: Dress | null) => void;
  /** A sign she has for you, from the other phone. */
  carries: (mail: Mail | null) => void;
  /** She's on a page of her own. */
  inside: (yes: boolean) => void;
  /** The date in the app. */
  dated: (key: string) => void;
  leave: () => void;
}

const BEFORE: Dress = { on: [], has: EVERYTHING, fresh: [], joke: null };

/** Lets the cat into the app. Loaded by itself, once everything else is there. */
export function letIn(app: AppSide, today: string, home: boolean, supper: Supper | null | undefined, dress: Dress | null, inside: boolean): Living {
  const room = new Room();
  const size = () => (window.innerWidth < 768 ? 1 : window.innerWidth < 1100 ? 1.2 : 1.32);
  const cat = new Cat(room, size(), app, ageOn(today));
  cat.dressed(dress ?? BEFORE);
  cat.play(cat.live());
  cat.inside(inside);
  cat.bowl.home = home;
  cat.dined(supper);

  let raf = 0;
  let last = performance.now();
  let skip = 0;
  const html = document.documentElement;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    if (cat.paused) {
      last = t;
      return;
    }
    const dt = (t - last) / 1000;
    // Sixty times a second is plenty, also on faster screens.
    if (dt < 0.0125 && ++skip < 3) return;
    skip = 0;
    last = t;
    cat.tick(Math.min(0.034, dt));
    // An album growing into its page has the most to draw as it is.
    cat.light = !!html.dataset.nav;
    cat.paint();
  };
  const wake = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    if (!document.hidden) raf = requestAnimationFrame(frame);
  };
  wake();

  const own = (e: Event) => e.target instanceof Element && !!e.target.closest('.cat-hit, .cat-thing');
  // Where your finger came down: a tap once it's up again, and nothing at all if the page went along with it.
  let press: { x: number; y: number; t: number; blank: boolean } | null = null;
  const down = (e: PointerEvent) => {
    if (!e.isTrusted || own(e)) return;
    const on = e.target as Element;
    cat.pressed(e.clientX, e.clientY);
    press = { x: e.clientX, y: e.clientY, t: e.timeStamp, blank: !on.closest?.('a, button, input, textarea, label, select, nav, [role], [data-drag-id], .cover, .sheet, .menu, .toast') };
  };
  const up = (e: PointerEvent) => {
    const p = press;
    press = null;
    if (!p || e.type !== 'pointerup' || e.timeStamp - p.t > 500 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) return;
    cat.user.down = false;
    cat.touched(p.x, p.y, p.blank);
  };
  const fingers = (e: TouchEvent) => { cat.user.down = e.touches.length > 0; };
  const click = (e: MouseEvent) => {
    // "4½ stars"
    const star = e.isTrusted && e.target instanceof Element ? e.target.closest('.star-input button') : null;
    const n = parseFloat((star?.getAttribute('aria-label') ?? '').replace('½', '.5'));
    // The rating it already had: that takes it away.
    if (n) cat.rated(star?.getAttribute('aria-pressed') === 'true' ? 0 : n);
  };
  const typed = (e: Event) => e.target instanceof Element && cat.typed(e.target);
  const move = (e: PointerEvent) => cat.moved(e.clientX, e.clientY, e.pointerType === 'mouse');
  // A finger that scrolls is no longer a pointer.
  const finger = (e: TouchEvent) => {
    const f = e.touches[0];
    if (f) cat.moved(f.clientX, f.clientY, false);
  };
  let at = { y: window.scrollY, t: performance.now() };
  const scroll = (e: Event) => {
    const t = performance.now();
    const y = e.target instanceof Element ? e.target.scrollTop : window.scrollY;
    const speed = (y - at.y) / Math.max(0.008, (t - at.t) / 1000);
    cat.scrolled(t - at.t < 200 ? speed : 0);
    at = { y, t };
  };
  const key = (e: KeyboardEvent) => {
    cat.user.busy = cat.now();
    const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]');
    // C: something else, now.
    if (e.key.toLowerCase() === 'c' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) cat.trick();
  };
  const on = { capture: true, passive: true };
  window.addEventListener('pointerdown', down, on);
  window.addEventListener('pointerup', up, on);
  window.addEventListener('pointercancel', up, on);
  for (const n of ['touchstart', 'touchend', 'touchcancel'] as const) window.addEventListener(n, fingers, on);
  window.addEventListener('pointermove', move, on);
  window.addEventListener('scroll', scroll, on);
  window.addEventListener('touchmove', finger, on);
  window.addEventListener('click', click, on);
  window.addEventListener('input', typed, on);
  window.addEventListener('keydown', key);
  const resize = () => {
    cat.sized(size());
    wake();
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', wake);
  Object.assign(window, { cat });

  return {
    heard: (what, value) => cat.heard(what, value),
    logged: (stars, mood) => cat.logged(stars, mood),
    felt: (mood) => cat.felt(mood),
    tuned: (mood) => { cat.album = mood; },
    playing: (yes) => {
      cat.playing = yes;
      if (yes) cat.heard('play');
    },
    paged: (home) => cat.paged(home),
    dined: (supper, how) => cat.dined(supper, how),
    dressed: (dress) => cat.dressed(dress ?? BEFORE),
    carries: (mail) => { cat.mail = mail; },
    inside: (yes) => cat.inside(yes),
    dated: (key) => {
      cat.aged(ageOn(key));
    },
    leave: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', down, on);
      window.removeEventListener('pointerup', up, on);
      window.removeEventListener('pointercancel', up, on);
      for (const n of ['touchstart', 'touchend', 'touchcancel'] as const) window.removeEventListener(n, fingers, on);
      window.removeEventListener('pointermove', move, on);
      window.removeEventListener('scroll', scroll, on);
      window.removeEventListener('touchmove', finger, on);
      window.removeEventListener('click', click, on);
      window.removeEventListener('input', typed, on);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', wake);
      cat.remove();
      delete (window as { cat?: Cat }).cat;
    }
  };
}
