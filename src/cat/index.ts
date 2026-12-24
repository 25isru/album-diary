import { Cat, type AppSide } from './cat';
import { Room } from './room';

export type { AppSide } from './cat';

/** What the app tells it. */
export interface Living {
  heard: (what: string, value?: number) => void;
  playing: (on: boolean) => void;
  paged: () => void;
  leave: () => void;
}

/** Hats, on the days for them. */
function hatFor(d: Date) {
  const day = (d.getMonth() + 1) * 100 + d.getDate();
  return day >= 1217 && day <= 1226 ? 'santa' : day === 1231 || day === 101 ? 'party' : null;
}

/** Lets the cat into the app. Loaded by itself, once everything else is there. */
export function letIn(app: AppSide): Living {
  const room = new Room();
  const size = window.innerWidth < 768 ? 1 : window.innerWidth < 1100 ? 1.2 : 1.32;
  const cat = new Cat(room, size, app);
  cat.hat = hatFor(new Date());
  cat.extras = { hat: cat.hat };
  cat.play(cat.live());

  let raf = 0;
  let last = performance.now();
  let skip = 0;
  const html = document.documentElement;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    // While a page moves over another, what's drawn is a picture anyway.
    if (html.dataset.nav || html.dataset.morph) {
      last = t;
      return;
    }
    const dt = (t - last) / 1000;
    // Sixty times a second is plenty, also on faster screens.
    if (dt < 0.0125 && ++skip < 3) return;
    skip = 0;
    last = t;
    cat.tick(Math.min(0.034, dt));
    cat.paint();
  };
  const wake = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    if (!document.hidden) raf = requestAnimationFrame(frame);
  };
  wake();

  const own = (e: Event) => e.target instanceof Element && !!e.target.closest('.cat-hit, .cat-thing');
  const down = (e: PointerEvent) => {
    if (e.isTrusted && !own(e)) cat.touched(e.clientX, e.clientY);
  };
  const move = (e: PointerEvent) => cat.moved(e.clientX, e.clientY, e.pointerType === 'mouse');
  let at = { y: window.scrollY, t: performance.now() };
  const scroll = (e: Event) => {
    const t = performance.now();
    const y = e.target instanceof Element ? e.target.scrollTop : window.scrollY;
    const speed = Math.abs(y - at.y) / Math.max(0.008, (t - at.t) / 1000);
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
  window.addEventListener('pointermove', move, on);
  window.addEventListener('scroll', scroll, on);
  window.addEventListener('keydown', key);
  window.addEventListener('resize', wake);
  document.addEventListener('visibilitychange', wake);
  Object.assign(window, { cat });

  return {
    heard: (what, value) => cat.heard(what, value),
    playing: (yes) => {
      cat.playing = yes;
      if (yes) cat.heard('play');
    },
    paged: () => cat.paged(),
    leave: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', down, on);
      window.removeEventListener('pointermove', move, on);
      window.removeEventListener('scroll', scroll, on);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', wake);
      cat.remove();
      delete (window as { cat?: Cat }).cat;
    }
  };
}
