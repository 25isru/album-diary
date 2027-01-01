// How the app gets used, so it can get better: which buttons and pages, what you search for, how fast things are and what
// goes wrong. Never what you write. Off until you've said yes to it (App.tsx asks once, Settings changes it).
// It goes to Firestore in bundles, `usage`, that the app itself can't read back. `node scripts/usage.mjs` sums it up.
import { auth, usingEmulator } from '../firebase';
import { toStamp } from './dates';
import { demo } from './demo';
import { hasMouse } from './pointer';

type Facts = Record<string, string | number | boolean | undefined>;
/** Seconds since the session began, what it was, and what there is to know about it. */
type Moment = [number, string, Facts?];
interface Bundle {
  id: string;
  userId: string;
  session: string;
  part: number;
  start: string;
  version: string;
  demo: boolean;
  device: string;
  /** JSON: Firestore would index every field of a list, for nothing. */
  moments: string;
}

/** What's waiting to go out, for when the phone closes the app before it could. */
const LEFT = 'rotation-usage';
const FULL = 120;
const PAUSE = 30 * 60_000;

let who = '';
let session = '';
let start = 0;
let began = '';
let part = 0;
let moments: Moment[] = [];
/** The app starts before it's known who you are: the first moments are kept until then, or dropped. */
let early = true;

const secs = () => Math.round((performance.now() - start) / 100) / 10;

/** Something happened. Nothing you wrote goes in here. */
export function used(what: string, facts?: Facts) {
  if (!who && (!early || moments.length > 200)) return;
  moments.push(facts ? [secs(), what, facts] : [secs(), what]);
  if (moments.length >= FULL) send();
}

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const device = () => JSON.stringify({
  ua: navigator.userAgent, app: standalone(), w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio,
  touch: window.matchMedia('(pointer: coarse)').matches, mouse: hasMouse(), calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  push: 'Notification' in window ? Notification.permission : 'none', cores: navigator.hardwareConcurrency
});

const kept = (): Bundle[] => {
  try {
    return JSON.parse(localStorage.getItem(LEFT) ?? '[]') as Bundle[];
  } catch {
    return [];
  }
};
function keep(list: Bundle[]) {
  try {
    if (list.length) localStorage.setItem(LEFT, JSON.stringify(list.slice(-20)));
    else localStorage.removeItem(LEFT);
  } catch { /* then it's lost */ }
}

/** On its own, not over the connection your logs are saved with, so it can't hold those up. What doesn't get out goes next time. */
async function deliver({ id, ...b }: Bundle) {
  try {
    await auth.authStateReady();
    const token = await auth.currentUser?.getIdToken();
    if (!token || who !== b.userId) return; // it's kept for next time, unless you've switched this off meanwhile
    const fields = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : { integerValue: String(v) }]));
    // The emulator by its other name: a browser only keeps six connections to one address, and the app needs its own there.
    const at = `${usingEmulator ? 'http://localhost:8080' : 'https://firestore.googleapis.com'}/v1/projects/${auth.app.options.projectId}/databases/(default)/documents/usage/${id}`;
    const r = await fetch(at, { method: 'PATCH', body: JSON.stringify({ fields }), headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    // Refused is refused: that one won't get any better.
    if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 429)) keep(kept().filter((x) => x.id !== id));
  } catch { /* no connection: next time */ }
}

function send() {
  if (!who) return;
  nets();
  if (!moments.length) return;
  const b: Bundle = {
    id: `${began.slice(0, 10)}-${session}-${part}`, userId: who, session, part: part++, start: began, version: __VERSION__, demo, device: device(), moments: JSON.stringify(moments)
  };
  moments = [];
  keep([...kept(), b]);
  void deliver(b);
}

function anew() {
  session = Math.random().toString(36).slice(2, 10);
  start = performance.now();
  began = toStamp(new Date());
  part = 0;
}
anew();
start = 0; // the first one from when the page began to load

/** You said yes, or it's off: `null`. */
export function countFor(uid: string | null) {
  early = false;
  if (uid && who === uid) return;
  if (!uid) {
    who = '';
    moments = [];
    keep([]);
    return;
  }
  who = uid;
  kept().filter((b) => b.userId === uid).forEach((b) => void deliver(b));
}

// ---------------------------------------------------------------------------
// Pages and popups

let page = '';
let since = 0;
let deep = 0;
/** "/album/it123" is an album page, whichever it is. */
const nameOf = (path: string) => (path === '/fiona/signs' ? path.slice(1) : path.split('/')[1] || 'today');

function leave() {
  if (page) used('page', { page, s: Math.round((performance.now() - since) / 100) / 10, deep: deep || undefined });
}
/** You're on this page now. */
export function onPage(path: string) {
  const next = nameOf(path);
  if (page) smooth('open', 700, next);
  leave();
  page = next;
  since = performance.now();
  deep = 0;
}

let popup = '';
let opened = 0;
/** A popup opened, or (null) the one that was there closed. */
export function onPopup(kind: string | null) {
  if ((kind ?? '') === popup) return;
  if (popup) used('popup', { popup, s: Math.round((performance.now() - opened) / 100) / 10 });
  popup = kind ?? '';
  opened = performance.now();
}

// ---------------------------------------------------------------------------
// What you press

const CAN = 'button, a, input, textarea, select, label, [role=button], [role=switch], [role=slider], [role=separator], .cat-hit, .opens';
/** Buttons that say what they do in a few words. On the others it may be an album, or something one of you wrote. */
const SAYS = '.btn, .text-btn, .words button, .chip:not(.on), .side-item, .rail-item, .tab, .ask-more, .today-act, .album-act, .mainbar, .show, .toast button, .set-row';
const LABELLED = '.ib, .sw, input, textarea, .half, .act';
const STATES = new Set(['on', 'tone', 'title', 'ellipsis', 'quiet', 'danger', 'flat', 'soft', 'big', 'tall', 'ink', 'wide', 'pop', 'rv']);
const kind = (el: Element) => [...el.classList].filter((c) => !STATES.has(c)).slice(0, 2).join('.');
const short = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').replace(/\d+/g, '#').trim().slice(0, 28) || undefined;

window.addEventListener('click', (e) => {
  const on = e.target as Element | null;
  if (!on?.closest) return;
  const b = on.closest(CAN);
  const where = on.closest('.dm, .dock, .dm-foot, .dm-over') ? 'messages' : popup || page;
  if (!b) {
    // Pressing something that does nothing says what you thought it would do.
    let el: Element | null = on;
    while (el && !kind(el)) el = el.parentElement;
    if (el && !/^(app|screen|page|sheet-back|scrim)/.test(kind(el))) used('nothing', { where, el: kind(el) });
    return;
  }
  let el = kind(b);
  if (!el) {
    const p = b.parentElement?.closest('[class]');
    el = `${p ? kind(p) || p.classList[0] : ''} ${b.tagName.toLowerCase()}`.trim();
  }
  const says = b.matches(LABELLED) ? short(b.getAttribute('aria-label') ?? (b as HTMLInputElement).placeholder) : b.matches(SAYS) ? short(b.textContent) ?? short(b.getAttribute('aria-label')) : undefined;
  used('press', { where, el, says });
}, { capture: true, passive: true });

// ---------------------------------------------------------------------------
// How it runs

/** Frames for a while: how many a second, and the longest wait for one. */
function smooth(what: string, ms: number, to?: string) {
  if (!who && !early) return;
  const t0 = performance.now();
  let last = t0;
  let n = 0;
  let worst = 0;
  const tick = (t: number) => {
    if (document.hidden) return;
    if (t > last) {
      worst = Math.max(worst, t - last);
      last = t;
      n++;
    }
    if (t - t0 < ms) requestAnimationFrame(tick);
    else used('smooth', { what, page: to ?? page, fps: Math.round((n * 1000) / (t - t0)), worst: Math.round(worst) });
  };
  requestAnimationFrame(tick);
}
let scrolled = -Infinity;
window.addEventListener('scroll', () => {
  const room = document.documentElement.scrollHeight - window.innerHeight;
  if (room > 40) deep = Math.max(deep, Math.min(100, Math.round((window.scrollY / room) * 100)));
  // Now and then is enough.
  const t = performance.now();
  if (t - scrolled < 20_000) return;
  scrolled = t;
  smooth('scroll', 600);
}, { passive: true });

/** How long other places took to answer, added up per place. */
const places = new Map<string, { n: number; ms: number; max: number }>();
const NAMES: [RegExp, string][] = [[/itunes\.apple/, 'apple'], [/mzstatic/, 'covers'], [/musicbrainz/, 'musicbrainz'], [/coverartarchive|archive\.org/, 'covers mb'], [/audio-ssl/, 'previews'], [/firestore/, 'firestore']];
function nets() {
  for (const [place, { n, ms, max }] of places) moments.push([secs(), 'net', { place, n, ms: Math.round(ms / n), max: Math.round(max) }]);
  places.clear();
}
try {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const place = NAMES.find(([r]) => r.test(e.name))?.[1];
      if (!place || place === 'firestore' || !e.duration) continue; // that one stays open
      const p = places.get(place) ?? { n: 0, ms: 0, max: 0 };
      places.set(place, { n: p.n + 1, ms: p.ms + e.duration, max: Math.max(p.max, e.duration) });
    }
  }).observe({ type: 'resource', buffered: true });
} catch { /* not in this browser */ }

let ready = false;
/** Your albums are on the screen. `saved`: the ones this device had from last time. */
export function onReady(saved: boolean) {
  if (ready) return;
  ready = true;
  used('open', { ms: Math.round(performance.now()), paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) || undefined, saved, online: navigator.onLine });
}

// ---------------------------------------------------------------------------
// What goes wrong

let wrong = 0;
function fault(what: string, x: unknown) {
  if (wrong++ > 30) return; // the same one over and over
  const e = x as { message?: string; code?: string; stack?: string } | undefined;
  used('fault', { what, page: popup || page, says: String(e?.message ?? x).slice(0, 300), code: e?.code, at: e?.stack?.split('\n').slice(0, 4).join(' < ').replace(/https?:\/\/[^/\s]+/g, '').slice(0, 400) });
}
window.addEventListener('error', (e) => fault('error', e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => fault('promise', e.reason));
const say = console.error;
console.error = (...x: unknown[]) => {
  fault('said', x.find((y) => y instanceof Error) ?? x[0]);
  say(...x);
};

// ---------------------------------------------------------------------------
// Coming and going

let left = 0;
const gone = () => {
  if (left) return;
  left = performance.now();
  leave();
  since = left;
  used('away');
  send();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return gone();
  const away = left ? performance.now() - left : 0;
  left = 0;
  since = performance.now();
  if (away > PAUSE) anew();
  used('back', { s: Math.round(away / 1000) });
});
window.addEventListener('pagehide', gone);
window.setInterval(() => !document.hidden && send(), 4 * 60_000);
