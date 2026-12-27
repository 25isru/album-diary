// An iPhone's keyboard slides over the page, and the phone then lets the whole page slide around behind it, pinned
// bars included. There are two answers to that:
// - Popups leave it to the iPhone: moving them as well made them twitch. They only get room to scroll what the
//   keyboard covers into view (--kb, see styles.css).
// - Pages opened from a tab (comments, search, settings) are a frame that ends where the keyboard starts, with the
//   scrolling inside it. The page behind has nowhere to go, so the bars stay put (holdFrame).

const root = document.documentElement;
const touch = () => window.matchMedia('(pointer: coarse)').matches;
/** A phone or tablet, where a field brings up a keyboard on the screen. A computer with a touchscreen can pass for one, but has real keys. */
export const typesOnScreen = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * How much of something the keyboard covers, given where it ends without one. Never go by the page's own height for
 * that: opened from the Home Screen, an iPhone leaves the status bar out of it, though the page does reach that far.
 */
function covered(vv: VisualViewport, end: number): number {
  const px = Math.round(end - vv.offsetTop - vv.height);
  // Zoomed in, part of the page is off the screen without any keyboard: that one takes away from the screen itself.
  const kb = vv.scale < 1.05 ? px : end - vv.height * vv.scale;
  return kb > 120 && px > 0 ? px : 0;
}

/**
 * An iPhone only opens its keyboard for a field that's focused during a tap, and the field you're on your way to isn't
 * there yet. So a tap that leads to one starts typing in a stand-in, and the real field takes over once it's there.
 */
export function startTyping() {
  if (!touch() || root.classList.contains('kb')) return;
  const el = document.createElement('input');
  el.className = 'stand-in';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  el.focus({ preventScroll: true });
  window.setTimeout(() => el.remove(), 900);
}

export function followKeyboard() {
  const vv = window.visualViewport;
  if (!vv || !touch()) return;
  let open = false;
  let full = 0;
  let width = 0;
  const measure = () => {
    if (vv.scale > 1.05) return 0;
    if (width !== window.innerWidth) full = root.clientHeight; // turned
    width = window.innerWidth;
    full = Math.max(full, vv.height);
    return covered(vv, full + vv.offsetTop);
  };
  measure();
  vv.addEventListener('resize', () => {
    const px = measure();
    if (px) root.style.setProperty('--kb', `${px}px`);
    if (!!px === open) return;
    open = !!px;
    // Only a popup that's already as tall as it gets: a shorter one would grow, and doesn't need it.
    document.querySelectorAll('.sheet-scroll').forEach((el) => el.classList.toggle('kb-room', open && el.scrollHeight > el.clientHeight + 1));
    root.classList.toggle('kb', open);
    if (!open) settle();
  });
}

// Opened from the Home Screen, an iPhone counts the page as shorter than the screen, by the height of the status bar. That
// can come and go: once the keyboard has been up it may stay that way until the app is closed. Whatever is pinned along the
// bottom then floats that much too high. Two things keep it down: a page is never shorter than the screen (--screen), and
// when it's short all the same, laying it out from scratch gives it its height back.

const fromHomeScreen = () => (navigator as Navigator & { standalone?: boolean }).standalone === true && touch();
let floor: HTMLElement | undefined;
let lowest = 0;
let tallest = 0;

/** How far above its usual place the bottom is. */
function lifted(): number {
  if (!floor) return 0;
  const at = floor.getBoundingClientRect().bottom;
  lowest = Math.max(lowest, at);
  tallest = Math.max(tallest, window.innerHeight);
  return Math.max(lowest - at, tallest - window.innerHeight);
}

export function fillScreen() {
  if (!fromHomeScreen()) return;
  floor = document.createElement('i');
  floor.className = 'floor';
  floor.setAttribute('aria-hidden', 'true');
  document.body.appendChild(floor);
  let was = 0;
  const size = () => {
    if (window.innerWidth === was) return;
    was = window.innerWidth;
    // Sideways, the screen still gives its size upright.
    const upright = was === window.screen.width;
    lowest = tallest = upright ? window.screen.height : 0;
    if (upright) root.style.setProperty('--screen', `${window.screen.height}px`);
    else root.style.removeProperty('--screen');
  };
  size();
  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && settle());
}

let settling: number[] = [];
/** Puts the bottom back where it belongs, if it isn't. Waits for the keyboard, popups and page changes to be done. */
export function settle() {
  if (!floor) return;
  settling.forEach((t) => window.clearTimeout(t));
  settling = [150, 500, 1200].map((ms, i, all) => window.setTimeout(() => {
    if (typing(document.activeElement) || document.querySelector('.sheet') || root.dataset.nav || root.classList.contains('is-dragging')) return;
    if (lifted() > 4) {
      layOutAgain();
      // Nothing helped: then this is how tall it is, until it turns out taller.
      if (i === all.length - 1 && lifted() > 4) {
        lowest = floor!.getBoundingClientRect().bottom;
        tallest = window.innerHeight;
      }
    }
    if ((window.visualViewport?.offsetTop ?? 0) > 1) {
      window.scrollBy(0, 1);
      window.scrollBy(0, -1);
    }
  }, ms));
}

function layOutAgain() {
  const app = document.getElementById('root')!;
  const y = window.scrollY;
  const inside = [...app.querySelectorAll<HTMLElement>('.frame-scroll, .talk-scroll, .scrolls, .chips')].map((el) => [el, el.scrollTop, el.scrollLeft] as const);
  app.style.display = 'none';
  void app.offsetHeight;
  app.style.display = '';
  inside.forEach(([el, top, left]) => el.scrollTo(left, top));
  window.scrollTo(0, y);
}

// The phone only says how tall the keyboard is once it's up. To move along with it, go by how tall it was last time: 0 if
// none came, because there's a real one attached.
const key = () => `keyboard-${window.innerWidth}`;
function expected(end: number): number {
  if (!typesOnScreen) return 0;
  const guess = Math.round(end * 0.45);
  try {
    return Number(localStorage.getItem(key()) ?? guess);
  } catch {
    return guess;
  }
}
function remember(px: number) {
  try {
    localStorage.setItem(key(), String(px));
  } catch {
    /* storage blocked: it's worked out again next time */
  }
}

// An iPhone's keyboard takes half a second, and since iOS 26 it starts right away. Before that it came a moment later;
// a field that's early shows its own colour under it, one that's late is behind the keyboard.
const GLIDE = 500;
/** For putting right what the phone reports afterwards. */
const NUDGE = 160;
/** With no word of a keyboard by then, none is coming. */
const PATIENCE = 1250;
const typing = (el: Element | null) => !!el?.matches('input:not([type="time"], [type="checkbox"]), textarea');

/** The keyboard is about to take the place of something as tall as itself, or the other way round: nothing glides. */
export function swapKeyboard(frame: HTMLElement) {
  frame.dataset.swap = '';
  window.setTimeout(() => delete frame.dataset.swap, 900);
}
/** How tall that something is, in a window this high. */
export const keyboardHeight = (end: number) => Math.max(270, Math.min(expected(end) || 330, Math.round(end * 0.5)));

/** Keeps a page's frame above the keyboard while you type in it. Returns a function that stops. */
export function holdFrame(frame: HTMLElement | null): (() => void) | undefined {
  const vv = window.visualViewport;
  const scroll = frame?.querySelector<HTMLElement>('.frame-scroll');
  if (!frame || !scroll || !vv || !touch()) return;
  const page = scroll.firstElementChild as HTMLElement;
  /** It starts at its end and counts from there, so it keeps its place by itself. */
  const up = scroll.classList.contains('up');
  let room = 0;
  let since = 0;
  let closing = 0;
  let settled: number | undefined;
  const timers = new Set<number>();
  const later = (f: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.delete(t);
      f();
    }, ms);
    timers.add(t);
  };
  /** The bottom of the screen: the frame ends there, or above the strip there may be (styles.css), or above the keyboard. */
  const end = () => frame.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(frame).bottom) || 0);
  const inUse = () => frame.contains(document.activeElement) && typing(document.activeElement);

  /** Make room, with the comment bar and the comments above it gliding along with the keyboard. `now`: it's already there. */
  const make = (px: number, now = false) => {
    if (px === room) return;
    const bar = frame.querySelector<HTMLElement>('.action-bar');
    // What's behind it can also stay where it is.
    const parts = !bar ? [] : bar.hasAttribute('data-still') ? [bar] : [bar, page];
    const was = parts.map((el) => el.getBoundingClientRect().top);
    parts.forEach((el) => el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel()));
    // The comments reach down behind the bar while it's on its way up, or they'd be cut off where it's going to be.
    const reach = (n: number) => {
      scroll.style.marginBottom = n ? `${-n}px` : '';
      scroll.style.paddingBottom = n ? `${n}px` : '';
    };
    reach(0);
    const top = scroll.scrollTop;
    const barTop = bar?.getBoundingClientRect().top ?? 0;
    const opens = px > 0 && !room;
    room = px;
    frame.style.bottom = px ? `${px}px` : '';
    frame.classList.toggle('typing', px > 0);
    root.style.setProperty('--held', `${px}px`);
    root.classList.toggle('held', px > 0);
    if (!bar) return;
    // Writing a comment: the newest ones are what you're answering. Closing it leaves everything where it is.
    if (up || bar.hasAttribute('data-still')) scroll.scrollTop = top;
    else scroll.scrollTop = opens ? scroll.scrollHeight : top + barTop - bar.getBoundingClientRect().top;
    if ('swap' in frame.dataset || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const duration = now ? NUDGE : GLIDE;
    // The iPhone draws the cursor where the field was when it last looked, so it only gets to see the field once it's there.
    frame.classList.add('gliding');
    reach(Math.max(0, Math.round(was[0] - bar.getBoundingClientRect().top)));
    parts.forEach((el, i) => {
      const from = was[i] - el.getBoundingClientRect().top;
      if (from) el.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration, easing: 'cubic-bezier(.38, .7, .125, 1)', id: 'glide' });
    });
    window.clearTimeout(settled);
    settled = window.setTimeout(() => {
      frame.classList.remove('gliding');
      reach(0);
    }, duration + 20);
  };

  const measure = () => {
    const px = inUse() ? covered(vv, end()) : 0;
    const t = performance.now();
    // On its way in or out: the phone still reports how it was.
    if (px ? t < closing : inUse() && t - since < PATIENCE - 50) return;
    if (px || (inUse() && vv.scale < 1.05)) remember(px);
    make(px, true);
  };
  const focus = (e: FocusEvent) => {
    if (!typing(e.target as Element)) return;
    since = performance.now();
    closing = 0;
    if (frame.querySelector('.action-bar')) make(covered(vv, end()) || expected(end()));
    later(measure, PATIENCE);
  };
  const blur = () => later(() => {
    if (inUse()) return;
    closing = performance.now() + 700;
    make(0);
    frame.dispatchEvent(new Event('letgo'));
  }, 0);

  // Whatever still moves the page behind goes straight back.
  const still = () => {
    if (inUse() && (window.scrollY > 0 || vv.offsetTop > 0)) window.scrollTo(0, 0);
  };
  // Dragging on the bars would move it too. Sideways in the field is left alone: that moves through a long text.
  let x = 0;
  let y = 0;
  const start = (e: TouchEvent) => {
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  };
  const drag = (e: TouchEvent) => {
    const el = e.target as Element;
    if (!room || !e.cancelable || scroll.contains(el)) return;
    if (typing(el) && Math.abs(e.touches[0].clientX - x) > Math.abs(e.touches[0].clientY - y)) return;
    e.preventDefault();
  };

  const on = new AbortController();
  const { signal } = on;
  frame.addEventListener('focusin', focus, { signal });
  frame.addEventListener('focusout', blur, { signal });
  frame.addEventListener('touchstart', start, { passive: true, signal });
  frame.addEventListener('touchmove', drag, { passive: false, signal });
  vv.addEventListener('resize', measure, { signal });
  vv.addEventListener('scroll', still, { signal });
  window.addEventListener('scroll', still, { passive: true, signal });
  return () => {
    on.abort();
    timers.forEach((t) => window.clearTimeout(t));
    window.clearTimeout(settled);
    root.classList.remove('held');
  };
}
