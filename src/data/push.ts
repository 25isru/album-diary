// Push notifications on this device. Each phone or browser that turns them on saves its push address
// under users/{you}/devices; the Cloud Functions in functions/ send to every device you've turned on.
import { useEffect, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { go, replace } from '../router';
import { demo, setDemo } from './demo';
import { inFront, onFront } from './front';
import { typesOnScreen } from './keyboard';
import { VAPID_PUBLIC_KEY } from './pushKey';
import { inboxReady, openInbox, sheetOpen } from './store';
import { used } from './usage';

/**
 * install: an iPhone or iPad in Safari, which only allows push for apps added to the Home Screen.
 * unsupported: no push in this browser. blocked: turned off in the browser's or phone's settings.
 */
export type PushStatus = 'loading' | 'install' | 'unsupported' | 'blocked' | 'off' | 'on';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Opening the app means you've seen what it sent: clear its notifications. */
async function clearSeen() {
  if (document.visibilityState !== 'visible') return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    (await reg?.getNotifications())?.forEach((n) => n.close());
  } catch {
    /* not supported here */
  }
}

let shownUnread: number | null = null;
/** The number on the app's icon: what's new under the bell. Pushes bring it along for when the app is closed. A page in a browser has it in its tab. */
export async function showUnread(n: number) {
  shownUnread = n;
  if (!typesOnScreen && !standalone()) document.title = n ? `(${n}) Rotation` : 'Rotation';
  try {
    if (n && 'setAppBadge' in navigator) await navigator.setAppBadge(n);
    else if ('clearAppBadge' in navigator) await navigator.clearAppBadge();
  } catch {
    /* not supported here */
  }
}

// Where the service worker leaves the page of a tapped notification (see sw.js).
const NOTES = 'notes-v1';
const TAPPED = new URL('./note/open', document.baseURI.split('#')[0]).href;

/** Go where a tapped notification leads, whether or not the app was open. */
async function openTapped() {
  if (document.visibilityState !== 'visible') return;
  try {
    const notes = await caches.open(NOTES);
    const hit = await notes.match(TAPPED);
    if (!hit || !(await notes.delete(TAPPED))) return; // or already on its way there
    const { hash, at } = (await hit.json()) as { hash?: string; at?: number };
    if (!hash?.startsWith('#/') || Date.now() - (at ?? 0) > 60_000 || window.location.hash === hash) return;
    used('push', { to: hash.split('/')[1] });
    if (demo) setDemo(false, hash); // it's about something real
    else if (hash !== '#/notifications') go(hash.slice(1));
    else if (inboxReady()) openInbox();
    else replace('/notifications'); // still starting: App opens it once your things are here
  } catch {
    /* not supported here */
  }
}

/**
 * Tells the server the app is open in front of you, so it doesn't push what you can already see. Said again every
 * 20 seconds; when that stops, pushes come as usual. A computer's app goes on behind other windows: it says so once a
 * minute, with when you left it. Then only your phone gets what there is, and what was said not before you've been gone
 * a while (functions/src/tell.ts).
 */
export function stayQuiet(uid: string): () => void {
  const here = doc(db, 'users', uid, 'open', Math.random().toString(36).slice(2, 12));
  let said = false;
  /** When you left it, and when that was last said. 0: you're here. */
  let left = 0;
  let last = 0;
  const gone = () => {
    if (said) deleteDoc(here).catch(() => {});
    said = false;
    left = 0;
  };
  const say = () => {
    if (inFront()) {
      if (!navigator.onLine) return;
      said = true;
      left = 0;
      setDoc(here, { at: serverTimestamp() }).catch(() => {});
    } else if (typesOnScreen) gone();
    else if (navigator.onLine && (!left || Date.now() - last > 55_000)) {
      said = true;
      last = Date.now();
      left ||= last;
      setDoc(here, { at: serverTimestamp(), left: Timestamp.fromMillis(left) }).catch(() => {});
    }
  };
  const timer = window.setInterval(say, 20_000);
  const off = onFront(say);
  window.addEventListener('pagehide', gone);
  say();
  return () => {
    window.clearInterval(timer);
    off();
    window.removeEventListener('pagehide', gone);
    gone();
  };
}

/** Start the service worker, and follow taps on notifications while the app is open. */
export function startServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register(import.meta.env.DEV ? './sw.js?dev' : './sw.js').catch((e) => console.error(e));
  const shown = () => {
    void clearSeen();
    void openTapped();
    if (shownUnread !== null) void showUnread(shownUnread);
  };
  shown();
  document.addEventListener('visibilitychange', shown);
  window.addEventListener('focus', shown);
  // A new version came out since last time. If you've only just opened the app, switch to it now;
  // otherwise it's there the next time you open it.
  let touched = false;
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { touched = true; }, { once: true, capture: true });
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data as { type?: string } | null;
    if (d?.type === 'updated' && !touched && !sheetOpen() && performance.now() < 8000) window.location.reload();
    if (d?.type === 'open') void openTapped();
  });
}

async function subscription(): Promise<PushSubscription | null> {
  if (!supported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

async function deviceId(endpoint: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

// The address this browser last signed up with, so a new one takes its place instead of standing next to it.
const ADDRESS = 'rotation-push';

/** Save this device's push address (again), with the time zone reminders go by. */
async function saveDevice(uid: string, sub: PushSubscription) {
  const j = sub.toJSON();
  const id = await deviceId(sub.endpoint);
  await setDoc(doc(db, 'users', uid, 'devices', id), {
    endpoint: sub.endpoint,
    keys: { p256dh: j.keys?.p256dh ?? '', auth: j.keys?.auth ?? '' },
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    savedAt: new Date().toISOString()
  });
  try {
    const before = localStorage.getItem(ADDRESS);
    localStorage.setItem(ADDRESS, `${uid}/${id}`);
    if (before && before !== `${uid}/${id}` && before.startsWith(`${uid}/`)) await deleteDoc(doc(db, 'users', uid, 'devices', before.slice(uid.length + 1)));
  } catch (e) {
    console.error(e);
  }
}

export async function pushStatus(): Promise<PushStatus> {
  if (!supported()) return apple() && !standalone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  return (await subscription()) ? 'on' : 'off';
}

/** Turn push on for this device. Call straight from a tap: iPhones only ask for permission then. */
export async function enablePush(uid: string): Promise<PushStatus> {
  if (!supported()) return pushStatus();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
  await saveDevice(uid, sub);
  return 'on';
}

export async function disablePush(uid: string): Promise<PushStatus> {
  const sub = await subscription();
  if (sub) {
    await deleteDoc(doc(db, 'users', uid, 'devices', await deviceId(sub.endpoint)));
    await sub.unsubscribe();
  }
  return pushStatus();
}

/** Before signing out: this device stops getting this person's pushes (whoever signs in next gets their own). */
export async function releaseDevice(uid: string) {
  try {
    const sub = await subscription();
    if (sub) await deleteDoc(doc(db, 'users', uid, 'devices', await deviceId(sub.endpoint)));
  } catch (e) {
    console.error(e);
  }
}

/** After sign-in: if this device has push on, make sure the server has its current address. */
export async function refreshPush(uid: string) {
  try {
    const sub = supported() && Notification.permission === 'granted' ? await subscription() : null;
    if (sub) await saveDevice(uid, sub);
  } catch (e) {
    console.error(e);
  }
}

/** This device's push status, for Settings. */
export function usePush(uid: string) {
  const [status, setStatus] = useState<PushStatus>('loading');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void pushStatus().then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, []);
  const toggle = () => {
    if (busy) return;
    if (demo) return setStatus(status === 'on' ? 'off' : 'on'); // for show, like everything else in the demo
    setBusy(true);
    (status === 'on' ? disablePush(uid) : enablePush(uid))
      .then(setStatus)
      .catch((e) => {
        console.error(e);
        void pushStatus().then(setStatus);
      })
      .finally(() => setBusy(false));
  };
  return { status, busy, toggle };
}
