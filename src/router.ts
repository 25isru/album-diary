import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

// Hash routes (#/feed, #/log?album=x) work on any static host, including Firebase Hosting.
// Each history entry gets an index, so we can tell back from forward, animate in the
// right direction, and put you back where you were scrolled.

export interface Route {
  path: string;
  params: URLSearchParams;
}

export const TAB_PATHS = ['/today', '/feed', '/later', '/stats'];

function read(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/today';
  const [path, query = ''] = raw.split('?');
  return { path: path || '/today', params: new URLSearchParams(query) };
}

type Dir = 'forward' | 'back' | 'tab-left' | 'tab-right' | 'none';

let current = read();
const listeners = new Set<() => void>();
const entryScroll = new Map<number, number>();
const tabScroll = new Map<string, number>();
let replacing = false;

history.scrollRestoration = 'manual';
const idxOf = () => (history.state && typeof history.state.idx === 'number' ? (history.state.idx as number) : null);
let idx = idxOf() ?? 0;
let maxIdx = idx;
if (idxOf() === null) history.replaceState({ ...(history.state ?? {}), idx }, '');

window.addEventListener('scroll', () => {
  entryScroll.set(idx, window.scrollY);
  if (TAB_PATHS.includes(current.path)) tabScroll.set(current.path, window.scrollY);
}, { passive: true });

window.addEventListener('hashchange', () => {
  const next = read();
  let nextIdx = idxOf();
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
    if (TAB_PATHS.includes(next.path) && TAB_PATHS.includes(current.path)) y = tabScroll.get(next.path) ?? 0;
  } else {
    dir = nextIdx < idx ? 'back' : 'forward';
    y = entryScroll.get(nextIdx) ?? 0;
  }
  const from = TAB_PATHS.indexOf(current.path);
  const to = TAB_PATHS.indexOf(next.path);
  if (from >= 0 && to >= 0) dir = to > from ? 'tab-right' : to < from ? 'tab-left' : 'none';

  const apply = () => {
    current = next;
    idx = nextIdx!;
    flushSync(() => listeners.forEach((l) => l()));
    window.scrollTo(0, y);
  };
  animate(dir, apply);
});

type VTDocument = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };

function animate(dir: Dir, apply: () => void) {
  const doc = document as VTDocument;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce || dir === 'none' || document.hidden) {
    apply();
    return;
  }
  const root = document.documentElement;
  root.dataset.nav = dir;
  const t = doc.startViewTransition(apply);
  // The browser skips the animation (but still applies the change) if, say, the window resizes mid-way.
  t.ready.catch(() => {});
  t.finished.catch(() => {}).finally(() => {
    if (root.dataset.nav === dir) delete root.dataset.nav;
  });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current
  );
}

export function go(to: string) {
  window.location.hash = to;
}

/** Navigate without leaving the current screen in history (e.g. after saving a form). */
export function replace(to: string) {
  replacing = true;
  const url = `${window.location.pathname}${window.location.search}#${to}`;
  window.history.replaceState({ ...(history.state ?? {}), idx }, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function back(fallback = '/today') {
  if (idx > 0) window.history.back();
  else go(fallback);
}
