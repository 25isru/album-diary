import { forgetDemo } from './demo';
import type { Album, State } from './types';

// What the app showed last, kept on this device so it opens straight into your calendar and
// feed instead of waiting for sign-in and Firestore. Live data takes over once it arrives.

const KEY = 'rotation-saved-v1';
/** Set once someone has signed in here (see firebase.ts). */
const SIGNED_IN = 'rotation-signed-in';

export interface Saved {
  email?: string;
  state: State;
  albums: Album[];
}

function attempt<T>(fn: () => T, otherwise: T): T {
  try {
    return fn();
  } catch {
    return otherwise; // storage blocked or full: the app just starts the slower way
  }
}

/** Was someone signed in here when this page loaded? */
export const wasSignedIn = attempt(() => localStorage.getItem(SIGNED_IN) === '1', false);
export const markSignedIn = () => attempt(() => localStorage.setItem(SIGNED_IN, '1'), undefined);

export function readSaved(): Saved | null {
  if (!wasSignedIn) return null;
  return attempt(() => {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!s?.state?.me || !Array.isArray(s.state.logs) || !Array.isArray(s.albums)) return null;
    // Kept by an older version of the app.
    for (const l of s.state.logs) l.mood ??= [];
    s.state.read ??= {};
    s.state.reserve ??= [];
    s.state.guesses ??= {};
    s.state.words ??= {};
    s.state.messages ??= [];
    s.state.talkSeen ??= {};
    return s;
  }, null);
}

export function writeSaved(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    attempt(() => localStorage.removeItem(KEY), undefined);
  }
}

/** Signed out: nothing of yours stays behind. */
export function clearSaved() {
  forgetDemo();
  attempt(() => localStorage.removeItem(KEY), undefined);
  attempt(() => localStorage.removeItem(SIGNED_IN), undefined);
}
