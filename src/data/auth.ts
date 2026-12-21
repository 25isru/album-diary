import { useSyncExternalStore } from 'react';
import {
  getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signInWithRedirect, signOut as fbSignOut
} from 'firebase/auth';
import { auth, usingEmulator } from '../firebase';
import { replace } from '../router';
import { signIn as enterAs, signOut as leave } from './store';
import type { UserId } from './types';

/** The emulator's Google test accounts (see scripts/seed-auth.mjs). */
export const TEST_ACCOUNTS: { id: UserId; name: string; email: string }[] = [
  { id: 'deandra', name: 'Deandra', email: 'deandra@rotation.test' },
  { id: 'alex', name: 'Alex', email: 'alex@rotation.test' }
];

/** Who a signed-in Google account is in the app, or undefined if it isn't one of the two. */
async function memberFor(email: string | null): Promise<UserId | undefined> {
  if (!email) return undefined;
  const e = email.toLowerCase();
  if (usingEmulator) return TEST_ACCOUNTS.find((a) => a.email === e)?.id;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(e));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return __MEMBERS__[hex];
}

export interface AuthState {
  status: 'loading' | 'out' | 'busy' | 'in';
  email?: string;
  error?: string;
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
/** Kept across the sign-out that follows a refused account. */
let refused: string | undefined;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    leave();
    set({ status: 'out', error: refused });
    refused = undefined;
    return;
  }
  const member = await memberFor(user.email);
  if (auth.currentUser?.uid !== user.uid) return; // signed out meanwhile
  if (!member) {
    refused = `${user.email ?? 'That account'} isn’t part of Rotation`;
    void fbSignOut(auth);
    return;
  }
  enterAs(member);
  if (fresh) replace('/today');
  fresh = false;
  set({ status: 'in', email: user.email ?? undefined });
});

// Coming back from a redirect sign-in (home-screen app, or when popups are blocked).
getRedirectResult(auth)
  .then((r) => { if (r) fresh = true; })
  .catch((e) => set({ status: 'out', error: messageFor(e) }));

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
  await fbSignOut(auth);
}
