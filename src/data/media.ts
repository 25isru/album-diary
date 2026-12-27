import { useSyncExternalStore } from 'react';

// Layout sizes: phone below 768px (tab bar), tablet up to 1099px (icon rail),
// desktop from 1100px (sidebar, popups become dialogs).
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

const tablet = window.matchMedia('(min-width: 768px)');
const desktop = window.matchMedia('(min-width: 1100px)');

// On a computer Messages can stay open beside the page. The app is then laid out as if the window were that much narrower,
// and there has to be room for a tablet's page next to it.
/** Also in styles.css (.dock). */
export const DOCK_W = 360;
const dockable = window.matchMedia('(min-width: 1128px) and (hover: hover) and (pointer: fine)');
const desktopToo = window.matchMedia('(min-width: 1460px)');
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
export function setDock(on: boolean, may = allowed) {
  const was = isDocked();
  if (may === allowed && on !== dock) {
    try {
      localStorage.setItem(DOCK, on ? '1' : '0');
    } catch { /* storage blocked: it's closed again next time */ }
  }
  dock = on;
  allowed = may;
  if (isDocked() === was) return;
  made();
  docks.forEach((f) => f());
  // The cat goes by the window as well.
  window.dispatchEvent(new Event('resize'));
}
/** For the styles: everything along the right side makes room. */
const made = () => document.documentElement.classList.toggle('docked', isDocked());
dockable.addEventListener('change', made);
export const allowDock = (may: boolean) => setDock(dock, may);

function get(): Breakpoint {
  if (isDocked()) return desktopToo.matches ? 'desktop' : 'tablet';
  return desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'phone';
}

function subscribe(cb: () => void) {
  const all = [tablet, desktop, dockable, desktopToo];
  all.forEach((m) => m.addEventListener('change', cb));
  docks.add(cb);
  return () => {
    all.forEach((m) => m.removeEventListener('change', cb));
    docks.delete(cb);
  };
}
export const useDocked = (): boolean => useSyncExternalStore(subscribe, isDocked);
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
  return { bp, w: document.documentElement.offsetWidth - NAV_W[bp] - (isDocked() ? DOCK_W : 0), h: window.innerHeight };
};
let size = measure();
const sized = new Set<() => void>();
function resized() {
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
