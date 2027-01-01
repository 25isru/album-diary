import { useContext, useSyncExternalStore } from 'react';
import { slide } from '../router';
import { demo } from './demo';
import { PanelSize } from './inPanel';
import { byTouch } from './pointer';
import { alsoHere, drawnAs, onStep, setSizeOf, sizeOf } from './sizes';

// Layout sizes: phone below 768px (tab bar), tablet up to 1099px (icon rail),
// desktop from 1100px (sidebar, popups become dialogs).
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

const tablet = window.matchMedia('(min-width: 768px)');
const desktop = window.matchMedia('(min-width: 1100px)');

// On a computer Messages can stay open beside the page. The app is then laid out as if the window were that much narrower,
// and there has to be room for a tablet's page next to it.
export const DOCK_W = 360;
const [NARROW, WIDE] = [300, 760];
const LEAST = 768;
const dockable = window.matchMedia('(min-width: 1128px) and (any-hover: hover) and (any-pointer: fine)');
const DOCK = 'rotation-dock';
const kept = () => {
  try {
    return localStorage.getItem(DOCK) === '1';
  } catch {
    return false;
  }
};
let dock = kept();
/** Not on the page where you sign in. */
let allowed = false;
export const canDock = () => dockable.matches;
/** In the demo it's a panel like any other (panels.ts). */
export const isDocked = () => dock && allowed && dockable.matches && !demo;
const docks = new Set<() => void>();
const root = document.documentElement;
/** Opens or closes it. Resolves once it's there. */
export function setDock(on: boolean, may = allowed): Promise<void> {
  if (may === allowed && on !== dock) {
    try {
      localStorage.setItem(DOCK, on ? '1' : '0');
    } catch { /* storage blocked: it's closed again next time */ }
  }
  const set = () => {
    dock = on;
    allowed = may;
  };
  if ((on && may && dockable.matches && !demo) === isDocked()) {
    set();
    return Promise.resolve();
  }
  const apply = () => {
    const was = nav;
    set();
    made(true);
    // How far the page goes to the left, or back: its menu changes along.
    root.style.setProperty('--nav-by', `${was - nav}px`);
    root.style.setProperty('--nav-now', `${nav}px`);
    root.toggleAttribute('data-menu', was !== nav);
    changed();
  };
  if (may === allowed) return slide(on ? 'dock-in' : 'dock-out', apply);
  apply();
  return Promise.resolve();
}
/** For the styles: everything beside the page makes room. `now`: the menu is at once as wide as it should be, and doesn't go there. */
const made = (now = false) => {
  root.classList.toggle('docked', isDocked());
  root.style.setProperty('--dock', `${dockWidth()}px`);
  settleNav(now);
  root.style.setProperty('--nav', `${nav}px`);
};
/** Tells everyone. The cat goes by the window as well. */
const changed = () => {
  docks.forEach((f) => f());
  window.dispatchEvent(new Event('resize'));
};
dockable.addEventListener('change', () => made());
export const allowDock = (may: boolean) => void setDock(dock, may);

// It's as wide as you drag it, and stays that way. In a smaller window it gives way to the page, until there's room again.
const DOCK_AS = 'rotation-dock-w';
try {
  // Where it was kept before the other sizes had a place.
  const was = Number(localStorage.getItem(DOCK_AS));
  if (was && !sizeOf('dock')) setSizeOf('dock', was, 'quiet');
  localStorage.removeItem(DOCK_AS);
} catch { /* storage blocked */ }
drawnAs('dock', DOCK_W);
/** From how narrow to how wide it can be, in this window. */
export const dockRange = (): [number, number] => [NARROW, Math.max(DOCK_W, Math.min(WIDE, window.innerWidth - LEAST))];
/** How wide it is now: nothing when it's closed. */
export const dockWidth = () => {
  const [least, most] = dockRange();
  return isDocked() ? Math.round(Math.min(most, Math.max(least, sizeOf('dock') ?? DOCK_W))) : 0;
};
/** While you drag, the menu can get narrower but not wider again: it would go back and forth under your hand. */
let dragging = false;
export function setDockWidth(px: number | undefined, done = false) {
  const [least, most] = dockRange();
  dragging = !done;
  setSizeOf('dock', px && Math.round(Math.min(most, Math.max(least, px))), done);
  made();
  changed();
}
// Ctrl+Z, on its way back. The menu and this one aren't drawn by React, and the cat goes by the window.
alsoHere((key) => key === (isDocked() ? 'dock' : '') || key === `nav-${get()}`);
onStep(() => {
  made();
  changed();
});

let kind: Breakpoint = 'tablet';
function get(): Breakpoint {
  if (!isDocked()) return desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'phone';
  if (dragging && kind === 'tablet') return kind;
  return (kind = window.innerWidth - dockWidth() >= 1100 ? 'desktop' : 'tablet');
}

function subscribe(cb: () => void) {
  const all = [tablet, desktop, dockable];
  all.forEach((m) => m.addEventListener('change', cb));
  // Next to Messages it depends on more than a media query can tell.
  window.addEventListener('resize', cb);
  docks.add(cb);
  return () => {
    all.forEach((m) => m.removeEventListener('change', cb));
    window.removeEventListener('resize', cb);
    docks.delete(cb);
  };
}
export const useDocked = (): boolean => useSyncExternalStore(subscribe, isDocked);
export const useDockWidth = (): number => useSyncExternalStore(subscribe, dockWidth);
export const useCanDock = (): boolean => useSyncExternalStore(subscribe, canDock);

export function useBreakpoint(): Breakpoint {
  const own = useContext(PanelSize);
  const all = useSyncExternalStore(subscribe, get);
  return own?.bp ?? all;
}

export const isDesktop = () => get() === 'desktop';

// The menu beside the page. You can pull it from only icons to as wide as you like, for each of the two layouts by itself:
// with Messages open there's less room than without. The page always keeps what it needs.
const DRAWN: Record<Breakpoint, number> = { phone: 0, tablet: 88, desktop: 232 };
/** Only icons, and from where there's room for the words beside them. Between those it doesn't stay. */
export const [NAV_ICONS, NAV_WORDS] = [88, 200];
const PAGE: Record<Breakpoint, number> = { phone: 0, tablet: 680, desktop: 868 };
/** How wide it can be here. Twice the same if there's no room for words. */
export const navRange = (): [number, number] => {
  const bp = get();
  const room = window.innerWidth - dockWidth() - PAGE[bp];
  return [NAV_ICONS, room < NAV_WORDS ? NAV_ICONS : Math.min(360, room)];
};
const navWish = (): number => {
  const bp = get();
  if (bp === 'phone') return 0;
  const wish = sizeOf(`nav-${bp}`) ?? DRAWN[bp];
  return wish < NAV_WORDS ? NAV_ICONS : Math.min(navRange()[1], wish);
};
/** How wide it is now, also on its way there. */
let nav = 0;
let aim = 0;
let going = 0;
let pulling = false;
function settleNav(now: boolean) {
  const to = navWish();
  if (pulling && !now) nav = Math.min(nav, navRange()[1]);
  else if (now || !nav || !to || (!going && Math.abs(to - nav) < 24) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    cancelAnimationFrame(going);
    going = 0;
    pulling = false;
    nav = aim = to;
  } else if (to !== aim || !going) goNav(to);
}
/** From where it is to where it should be, with the page beside it going along. */
function goNav(to: number) {
  cancelAnimationFrame(going);
  aim = to;
  const [from, start] = [nav, performance.now()];
  const step = (t: number) => {
    const k = Math.min(1, Math.max(0, t - start) / 220);
    nav = k < 1 ? Math.round(from + (to - from) * (1 - (1 - k) ** 3)) : to;
    going = k < 1 ? requestAnimationFrame(step) : 0;
    made();
    changed();
  };
  going = requestAnimationFrame(step);
}
/** Under your hand it can be anything. Let go between only icons and words, it goes to the nearest. */
export function setNavWidth(px: number | undefined, done = true) {
  pulling = !done;
  if (!done) {
    cancelAnimationFrame(going);
    going = 0;
    nav = px!;
  } else setSizeOf(`nav-${get()}`, px === undefined ? undefined : px < (NAV_ICONS + NAV_WORDS) / 2 ? NAV_ICONS : Math.max(NAV_WORDS, px));
  made();
  changed();
}
export const navWidth = () => nav;
export const useNavWidth = (): number => useSyncExternalStore(subscribe, navWidth);

export interface Size {
  bp: Breakpoint;
  /** Width of a page, without the sidebar and the scrollbar. */
  w: number;
  /** Height of the window. */
  h: number;
}

const measure = (): Size => {
  const bp = get();
  // Not clientWidth: that counts the scrollbar's room in until there's something to scroll, and then nothing says it changed.
  return { bp, w: document.documentElement.offsetWidth - nav - dockWidth(), h: window.innerHeight };
};
made(true);
let size = measure();
const sized = new Set<() => void>();
function resized() {
  made();
  const next = measure();
  // An iPhone's keyboard makes the window shorter: nothing should move for that.
  if (next.w === size.w && next.bp === size.bp && (next.h === size.h || (next.bp !== 'desktop' && next.h < size.h))) return;
  size = next;
  sized.forEach((f) => f());
}
window.addEventListener('resize', resized);
// The styles may only arrive after this, and they set the scrollbar's room. Asking for it whenever something is drawn would
// make the browser lay out the page an extra time.
new ResizeObserver(resized).observe(document.documentElement);
const watchSize = (cb: () => void) => {
  sized.add(cb);
  return () => {
    sized.delete(cb);
  };
};
/** How much room there is, for things that work out their own sizes. */
export function useSize(): Size {
  const own = useContext(PanelSize);
  const all = useSyncExternalStore(watchSize, () => size);
  return own ?? all;
}

/** Any media query, kept in sync with the window. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches
  );
}

/** "on this phone", "on this computer". */
export const deviceName = (): string => (!byTouch() ? 'computer' : get() === 'phone' ? 'phone' : 'tablet');
