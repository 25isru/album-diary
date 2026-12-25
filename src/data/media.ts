import { useSyncExternalStore } from 'react';

// Layout sizes: phone below 768px (tab bar), tablet up to 1099px (icon rail),
// desktop from 1100px (sidebar, popups become dialogs).
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

const tablet = window.matchMedia('(min-width: 768px)');
const desktop = window.matchMedia('(min-width: 1100px)');

function get(): Breakpoint {
  return desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'phone';
}

function subscribe(cb: () => void) {
  tablet.addEventListener('change', cb);
  desktop.addEventListener('change', cb);
  return () => {
    tablet.removeEventListener('change', cb);
    desktop.removeEventListener('change', cb);
  };
}

export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(subscribe, get);
}

export const isDesktop = () => desktop.matches;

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
  return { bp, w: document.documentElement.offsetWidth - NAV_W[bp], h: window.innerHeight };
};
let size = measure();
const sized = new Set<() => void>();
const resized = () => {
  const next = measure();
  // An iPhone's keyboard makes the window shorter: nothing should move for that.
  if (next.w === size.w && next.bp === size.bp && (next.h === size.h || (next.bp !== 'desktop' && next.h < size.h))) return;
  size = next;
  sized.forEach((f) => f());
};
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
