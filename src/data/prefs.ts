import { useSyncExternalStore } from 'react';

// View choices that should survive moving around the app: which calendar you were
// looking at, the feed filter, whose stats. Kept for the browser tab's session.

export interface Prefs {
  todayFriend: boolean;
  feedFilter: 'both' | 'friend' | 'me';
  statsFriend: boolean;
}

const KEY = 'rotation-view-v1';
const DEFAULTS: Prefs = { todayFriend: false, feedFilter: 'both', statsFriend: false };

function load(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

let prefs = load();
const listeners = new Set<() => void>();

function set<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  prefs = { ...prefs, [k]: v };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* fine in memory */
  }
  listeners.forEach((l) => l());
}

export function resetPrefs() {
  prefs = { ...DEFAULTS };
  sessionStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function usePref<K extends keyof Prefs>(k: K): [Prefs[K], (v: Prefs[K]) => void] {
  const v = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => prefs[k]
  );
  return [v, (x: Prefs[K]) => set(k, x)];
}
