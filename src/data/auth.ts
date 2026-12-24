import { useSyncExternalStore } from 'react';
import {
  getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signInWithRedirect, signOut as fbSignOut
} from 'firebase/auth';
import { refreshPush, releaseDevice } from './push';
import { auth, usingEmulator } from '../firebase';
import { replace } from '../router';
import { clearSaved, markSignedIn, readSaved, wasSignedIn } from './saved';
import { showSaved, startSession, stopSession } from './store';

/** The emulator's Google test accounts (see scripts/seed-auth.mjs). */
export const TEST_ACCOUNTS: { id: string; name: string; email: string }[] = [
  { id: 'deandra', name: 'Deandra', email: 'deandra@rotation.test' },
  { id: 'alex', name: 'Alex', email: 'alex@rotation.test' }
];

/** Is this Google account one of the two? (Firestore's rules check the same thing.) */
async function isMember(email: string | null): Promise<boolean> {
  if (!email) return false;
  const e = email.toLowerCase();
  if (usingEmulator) return TEST_ACCOUNTS.some((a) => a.email === e);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(e));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return __MEMBERS__.includes(hex);
}

/** "Ada Lovelace" → "Ada". */
const firstName = (name: string | null, email: string | null) => (name?.trim() || email?.split('@')[0] || 'Friend').split(/\s+/)[0];

export interface AuthState {
  status: 'loading' | 'out' | 'busy' | 'in';
  email?: string;
  error?: string;
  /** The account that just tried isn't one of the two. */
  other?: boolean;
}

let current: AuthState = { status: 'loading' };
const listeners = new Set<() => void>();
const set = (next: AuthState) => {
  current = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useAuth = () => useSyncExternalStore(subscribe, () => current);

/** Set when this tab just signed in on purpose, so it lands on Today rather than wherever it was. */
let fresh = false;
/** Kept across the sign-out that follows an account that isn't one of the two. */
let refused = false;

// Signed in last time: open on what was here, and let Firebase confirm it in the background.
const saved = readSaved();
export const openedFromSaved = !!saved;
if (saved) {
  showSaved(saved);
  current = { status: 'in', email: saved.email };
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    stopSession();
    clearSaved();
    // This page started without Google's sign-in (see firebase.ts), so start again with it.
    if (wasSignedIn) {
      window.location.reload();
      return;
    }
    set({ status: 'out', other: refused, error: refused ? 'This Rotation is for two other people.' : undefined });
    refused = false;
    return;
  }
  const member = await isMember(user.email);
  if (auth.currentUser?.uid !== user.uid) return; // signed out meanwhile
  if (!member) {
    refused = true;
    void fbSignOut(auth);
    return;
  }
  startSession({ uid: user.uid, name: firstName(user.displayName, user.email), photo: user.photoURL, email: user.email ?? undefined });
  markSignedIn();
  void refreshPush(user.uid);
  if (fresh) replace('/today');
  fresh = false;
  set({ status: 'in', email: user.email ?? undefined });
});

// Coming back from a redirect sign-in (home-screen app, or when popups are blocked).
if (!wasSignedIn) {
  getRedirectResult(auth)
    .then((r) => { if (r) fresh = true; })
    .catch((e) => set({ status: 'out', error: messageFor(e) }));
}

function messageFor(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  if (code === 'auth/network-request-failed') return usingEmulator ? 'Sign-in server isn’t running' : 'Couldn’t reach Google. Check your connection.';
  if (code === 'auth/unauthorized-domain') return 'This address isn’t allowed to sign in yet';
  return 'Couldn’t sign in. Try again.';
}

const isHomeScreenApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export async function continueWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  fresh = true;
  set({ status: 'busy' });
  // Popups open outside a home-screen app on iPhone, so it goes the redirect way.
  if (isHomeScreenApp()) return signInWithRedirect(auth, provider);
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, provider);
    fresh = false;
    const closed = code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled';
    set({ status: 'out', error: closed ? undefined : messageFor(e) });
  }
}

/**
 * Emulator only: sign in to a test Google account. The emulator takes these claims in place of
 * a token from Google, so it goes through Firebase like the real thing, minus Google's popup
 * (which some browsers, like an embedded preview, can't open).
 */
export async function signInAsTestAccount(a: (typeof TEST_ACCOUNTS)[number]) {
  fresh = true;
  set({ status: 'busy' });
  try {
    const claims = JSON.stringify({ sub: `google-${a.id}`, email: a.email, email_verified: true, name: a.name });
    await signInWithCredential(auth, GoogleAuthProvider.credential(claims));
  } catch (e) {
    fresh = false;
    set({ status: 'out', error: messageFor(e) });
  }
}

export async function signOutOfGoogle() {
  replace('/today');
  // Offline, the write would wait for a connection: don't let it hold up signing out.
  if (auth.currentUser) await Promise.race([releaseDevice(auth.currentUser.uid), new Promise((r) => setTimeout(r, 2500))]);
  await fbSignOut(auth);
}

// In development, editing this file reloads the page rather than running two copies of the sync side by side.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
