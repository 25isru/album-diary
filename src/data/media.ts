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
