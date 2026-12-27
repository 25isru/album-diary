import { useSyncExternalStore } from 'react';
import { slide } from '../router';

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
const dockable = window.matchMedia('(min-width: 1128px) and (hover: hover) and (pointer: fine)');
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
export const isDocked = () => dock && allowed && dockable.matches;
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
  if ((on && may && dockable.matches) === isDocked()) {
    set();
    return Promise.resolve();
  }
  const apply = () => {
    const nav = NAV_W[get()];
    set();
    made();
    // How far the page goes to the left, or back: its menu changes along.
    const now = NAV_W[get()];
    root.style.setProperty('--nav-by', `${nav - now}px`);
    root.style.setProperty('--nav-now', `${now}px`);
    root.toggleAttribute('data-menu', nav !== now);
    docks.forEach((f) => f());
    // The cat goes by the window as well.
    window.dispatchEvent(new Event('resize'));
  };
  if (may === allowed) return slide(on ? 'dock-in' : 'dock-out', apply);
  apply();
  return Promise.resolve();
}
/** For the styles: everything along the right side makes room. */
const made = () => {
  root.classList.toggle('docked', isDocked());
  root.style.setProperty('--dock', `${dockWidth()}px`);
};
dockable.addEventListener('change', made);
export const allowDock = (may: boolean) => void setDock(dock, may);

// It's as wide as you drag it, and stays that way. In a smaller window it gives way to the page, until there's room again.
const DOCK_AS = 'rotation-dock-w';
let wide = DOCK_W;
try {
  wide = Number(localStorage.getItem(DOCK_AS)) || DOCK_W;
} catch { /* storage blocked */ }
/** From how narrow to how wide it can be, in this window. */
export const dockRange = (): [number, number] => [NARROW, Math.max(DOCK_W, Math.min(WIDE, window.innerWidth - LEAST))];
/** How wide it is now: nothing when it's closed. */
export const dockWidth = () => {
  const [least, most] = dockRange();
  return isDocked() ? Math.min(most, Math.max(least, wide)) : 0;
};
/** While you drag, the menu can get narrower but not wider again: it would go back and forth under your hand. */
let dragging = false;
export function setDockWidth(px: number, done = false) {
  const [least, most] = dockRange();
  wide = Math.round(Math.min(most, Math.max(least, px)));
  dragging = !done;
  made();
  docks.forEach((f) => f());
  window.dispatchEvent(new Event('resize'));
  if (!done) return;
  try {
    localStorage.setItem(DOCK_AS, String(wide));
  } catch { /* storage blocked */ }
}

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
  return useSyncExternalStore(subscribe, get);
}

export const isDesktop = () => get() === 'desktop';

/** The sidebar or rail beside the page. Also in styles.css (--nav-w). */
export const NAV_W: Record<Breakpoint, number> = { phone: 0, tablet: 88, desktop: 232 };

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
  return { bp, w: document.documentElement.offsetWidth - NAV_W[bp] - dockWidth(), h: window.innerHeight };
};
let size = measure();
const sized = new Set<() => void>();
function resized() {
  if (isDocked()) made();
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
export const useSize = (): Size => useSyncExternalStore(watchSize, () => size);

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
export const deviceName = (): string => (!window.matchMedia('(pointer: coarse)').matches ? 'computer' : get() === 'phone' ? 'phone' : 'tablet');
