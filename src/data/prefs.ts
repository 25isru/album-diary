import { useSyncExternalStore } from 'react';

// View choices that should survive moving around the app: which calendar you were looking at,
// the feed filter, how the library is sorted. Kept for the browser tab's session.

export type LibrarySort = 'high' | 'low' | 'new' | 'old' | 'artist' | 'apart';

export interface Prefs {
  todayFriend: boolean;
  /** The month the calendar was left on (see Month.tsx). 0 is this month. */
  todayMonth: number;
  feedFilter: 'both' | 'friend' | 'me';
  /** Whose stats. Albums and Stats are one tab, so choosing in one of them counts for both. */
  statsFriend: boolean;
  /** Whose albums: yours, your friend's, or the ones you've both logged. */
  libraryWho: 'me' | 'friend' | 'both';
  /** Empty: the usual order for what's shown. */
  librarySort: LibrarySort | '';
  libraryDecade: number | null;
  libraryGenre: string | null;
  libraryRating: number | null;
  /** One of the words on the mood map. */
  libraryMood: string | null;
  /** Whose Listen later. */
  laterFriend: boolean;
}

const KEY = 'rotation-view-v2';
const DEFAULTS: Prefs = {
  todayFriend: false, todayMonth: 0, feedFilter: 'both', statsFriend: false,
  libraryWho: 'me', librarySort: '', libraryDecade: null, libraryGenre: null, libraryRating: null, libraryMood: null, laterFriend: false
};

function load(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

let prefs = load();
const listeners = new Set<() => void>();

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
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

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const usePrefs = (): Prefs => useSyncExternalStore(subscribe, () => prefs);

export function usePref<K extends keyof Prefs>(k: K): [Prefs[K], (v: Prefs[K]) => void] {
  const v = useSyncExternalStore(subscribe, () => prefs[k]);
  return [v, (x: Prefs[K]) => setPrefs({ [k]: x } as Partial<Prefs>)];
}

/** Show the library narrowed down to one thing, as from a bar in the stats. */
export const showLibrary = (patch: Partial<Prefs>) => setPrefs({ libraryDecade: null, libraryGenre: null, libraryRating: null, libraryMood: null, librarySort: '', ...patch });
