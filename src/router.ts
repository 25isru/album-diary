import { useContext, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { PanelRoute } from './data/inPanel';
import { coverReady, markCover, moveCover, opens, returns, unmarkCover } from './vt';

// Hash routes (#/feed, #/log?album=x) work on any static host, including Firebase Hosting.
// Each history entry gets an index, so we can tell back from forward, animate in the
// right direction, and put you back where you were scrolled.

export interface Route {
  path: string;
  params: URLSearchParams;
}

export const TAB_PATHS = ['/today', '/feed', '/library', '/stats', '/later'];
/** Tabs with more than one screen: the library is your albums and your stats. */
export const TAB_GROUPS: Record<string, string[]> = { '/library': ['/library', '/stats'] };

export function routeOf(raw: string): Route {
  const [path, query = ''] = raw.split('?');
  return { path: path || '/today', params: new URLSearchParams(query) };
}
const hash = () => window.location.hash.replace(/^#/, '') || '/today';
const read = () => routeOf(hash());

type Dir = 'forward' | 'back' | 'none';

let current = read();
const listeners = new Set<() => void>();
const entryScroll = new Map<number, number>();
const tabScroll = new Map<string, number>();
let replacing = false;
/** Back while a popup is open closes that instead, like in any app. Says whether there was one (see Sheet.tsx). */
let closePopup: () => boolean = () => false;
export const backCloses = (close: () => boolean) => { closePopup = close; };
let returning = false;
// Swiping back from the edge on an iPhone already slides the page, so ours mustn't play on top of it.
let edgeTouch = -Infinity;
let swiped = false;
window.addEventListener('touchstart', (e) => {
  const x = e.touches[0]?.clientX ?? 100;
  if (x < 24 || x > window.innerWidth - 24) edgeTouch = performance.now();
}, { passive: true });
window.addEventListener('popstate', (e) => {
  swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true || performance.now() - edgeTouch < 1500;
});

history.scrollRestoration = 'manual';
const idxOf = () => (history.state && typeof history.state.idx === 'number' ? (history.state.idx as number) : null);
let idx = idxOf() ?? 0;
let maxIdx = idx;
if (idxOf() === null) history.replaceState({ ...(history.state ?? {}), idx }, '');

window.addEventListener('scroll', () => {
  entryScroll.set(idx, window.scrollY);
  if (TAB_PATHS.includes(current.path)) tabScroll.set(current.path, window.scrollY);
}, { passive: true });

/** With several pages next to each other, they say where a link goes, and where Back does (data/panels.ts). */
interface Ways {
  /** `instead`: without leaving the page you're on behind. Otherwise it's the panel that has it already, if there is one. */
  go: (to: string, instead?: boolean) => void;
  back: (fallback?: string) => void;
  /** Back in the browser: in whichever of them you went on last. */
  backAny: () => void;
  top: () => void;
}
let ways: Ways | null = null;
export const byPanels = (w: Ways | null) => { ways = w; };
let shown = hash();
/** The page of the panel you're in is the one in the address, and the one everything around the panels goes by. */
export function show(to: string) {
  if (hash() !== to) window.history.replaceState({ ...(history.state ?? {}), idx }, '', `${window.location.pathname}${window.location.search}#${to}`);
  if (shown === to) return;
  shown = to;
  current = routeOf(to);
  listeners.forEach((l) => l());
}

window.addEventListener('hashchange', () => {
  const next = read();
  let nextIdx = idxOf();
  if (returning) {
    // Back where it was, after a Back that closed a popup.
    returning = swiped = false;
    return;
  }
  if (!replacing && nextIdx !== null && nextIdx < idx && closePopup()) {
    returning = true;
    window.history.go(idx - nextIdx);
    return;
  }
  if (ways) {
    swiped = replacing = false;
    if (nextIdx === null) {
      idx = ++maxIdx;
      const to = hash();
      history.replaceState({ ...(history.state ?? {}), idx }, '');
      shown = '';
      return ways.go(to);
    }
    const isBack = nextIdx < idx;
    idx = nextIdx;
    const at = shown;
    if (isBack) ways.backAny();
    if (shown === at) show(at);
    return;
  }
  let dir: Dir;
  let y = 0;
  if (replacing) {
    replacing = false;
    nextIdx = idx;
    dir = 'none';
  } else if (nextIdx === null) {
    // A brand-new entry (link or go()).
    nextIdx = ++maxIdx;
    history.replaceState({ ...(history.state ?? {}), idx: nextIdx }, '');
    dir = 'forward';
    opens(nextIdx);
    if (TAB_PATHS.includes(next.path) && TAB_PATHS.includes(current.path)) y = tabScroll.get(next.path) ?? 0;
  } else {
    dir = nextIdx < idx ? 'back' : 'forward';
    returns(Math.max(nextIdx, idx));
    y = entryScroll.get(nextIdx) ?? 0;
  }
  // Tabs switch on the spot, like tabs in any app. Only opening and closing a page slides.
  if (TAB_PATHS.includes(current.path) && TAB_PATHS.includes(next.path)) dir = 'none';

  if (swiped) dir = 'none';
  swiped = false;

  const apply = () => {
    current = next;
    shown = hash();
    idx = nextIdx!;
    flushSync(() => listeners.forEach((l) => l()));
    window.scrollTo(0, y);
  };
  animate(dir, apply);
});

type VTDocument = Document & { startViewTransition?: (cb: () => void | Promise<void>) => { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void } };

function animate(dir: Dir, apply: () => void) {
  const doc = document as VTDocument;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce || dir === 'none' || document.hidden) {
    apply();
    return;
  }
  const root = document.documentElement;
  root.dataset.nav = dir;
  moving = true;
  const from = markCover(dir === 'back');
  let to: DOMRect | null = null;
  const t = doc.startViewTransition(() => {
    apply();
    to = markCover(dir === 'forward');
    if (from && to) root.dataset.morph = '';
    else unmarkCover();
    // The old page stays on screen until this is done.
    if (dir === 'forward') return coverReady();
  });
  // The browser skips the animation (but still applies the change) if, say, the window resizes mid-way.
  t.ready.then(() => from && to && moveCover(from, to)).catch(() => {});
  const mine = ++moves;
  settleNow = () => t.skipTransition();
  t.finished.catch(() => {}).finally(() => {
    if (mine !== moves) return; // another one has started
    delete root.dataset.nav;
    delete root.dataset.morph;
    delete root.dataset.cut;
    unmarkCover();
    moving = false;
    stills.forEach((f) => f());
  });
}

/** Something else that changes how the page is laid out, all at once. `how` is what the styles go by (data-move). Resolves once it's there. */
export function slide(how: string, apply: () => void): Promise<void> {
  const doc = document as VTDocument;
  const root = document.documentElement;
  const change = () => flushSync(apply);
  if (!doc.startViewTransition || root.dataset.nav || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    return Promise.resolve();
  }
  root.dataset.move = how;
  sliding++;
  return new Promise((there) => {
    const t = doc.startViewTransition!(() => {
      change();
      there();
    });
    t.ready.catch(() => {});
    settleNow = () => t.skipTransition();
    t.finished.catch(() => {}).finally(() => {
      if (--sliding) return;
      delete root.dataset.move;
      delete root.dataset.menu;
    });
  });
}
let sliding = 0;

let moving = false;
let moves = 0;
let settleNow = () => {};
// While a page moves, the browser lets nothing on it be pressed. That's fine for the page itself (a double click shouldn't
// press something on the next one), but Undo and the menu shouldn't have to wait, so clicks on those are passed on.
window.addEventListener('click', (e) => {
  if (!(moving || sliding) || e.target !== document.documentElement) return;
  const on = [...document.querySelectorAll<HTMLElement>('.toast button, nav a, nav button')].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
  if (!on) return;
  settleNow();
  on.click();
});
const stills = new Set<() => void>();
const watchStill = (f: () => void) => {
  stills.add(f);
  return () => stills.delete(f);
};
/** False while a page opens or closes: anything heavy that can wait half a second should. */
export const useStill = () => useSyncExternalStore(watchStill, () => !moving);

export function useRoute(): Route {
  const own = useContext(PanelRoute);
  const all = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current
  );
  return own ?? all;
}

export function go(to: string) {
  if (ways) {
    idx = ++maxIdx;
    window.history.pushState({ idx }, '', `${window.location.pathname}${window.location.search}#${to}`);
    shown = '';
    ways.go(to);
  } else window.location.hash = to;
}
/** Back up, when what's on the page is something else now. */
export const toTop = () => (ways ? ways.top() : window.scrollTo(0, 0));

export const currentPath = (): string => current.path;

/** Navigate without leaving the current screen in history (e.g. after saving a form). */
export function replace(to: string) {
  if (ways) return ways.go(to, true);
  replacing = true;
  const url = `${window.location.pathname}${window.location.search}#${to}`;
  window.history.replaceState({ ...(history.state ?? {}), idx }, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function back(fallback = '/today') {
  if (ways) ways.back(fallback);
  else if (idx > 0) window.history.back();
  else replace(fallback);
}
