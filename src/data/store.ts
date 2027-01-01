import { useSyncExternalStore } from 'react';
import {
  arrayRemove, arrayUnion, Bytes, collection, deleteField, doc, getDoc, limitToLast, onSnapshot, orderBy, query, setDoc, writeBatch, type Unsubscribe, type WriteBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import { cleanTitle, freshTone, knownAlbum, NEUTRAL, onAlbumsChange, rememberAlbums } from './albums';
import { addDays, daysBetween, toKey, toStamp, YEAR_END, YEAR_START } from './dates';
import { clock, demo, demoDay, setDemo, setDemoDay } from './demo';
import { inbox, isNew, newer, unheard } from './inbox';
import type { Reaction } from './reactions';
import { cleanTrack } from './titles';
import { writeSaved, type Saved } from './saved';
import { used } from './usage';
import type { Album, Comment, Kept, LaterItem, LaterSource, Log, Message, Mood, Notification, Profile, Rec, Settings, Sign, State, Stuck, UserId } from './types';

// ---------------------------------------------------------------------------
// The app's data, kept in sync with Firestore.
//
// Screens read one State object and change it only through the actions below.
// An action updates the State right away (so the UI never waits on the network),
// then `push` writes exactly the documents that changed. Snapshot listeners bring
// in everyone's changes, including your own once Firestore has them.
// ---------------------------------------------------------------------------

/** What a message or a choice can do. */
export interface Action {
  label: string;
  run: () => void;
}
export interface Option extends Action {
  /** How many there are, on the right. */
  note?: string | number;
  on?: boolean;
}

export type Sheet =
  | { kind: 'notifications'; since: string; read: string[] }
  | { kind: 'date'; title: string; mode: 'any' | 'future'; albumId?: string; selected?: string; onPick: (key: string) => void }
  // Where to play albums: asked the first time you tap Play (then it plays `albumId`), and changed in Settings.
  | { kind: 'play'; albumId?: string }
  // One of the moods, with how many albums felt like it.
  // Someone's ratings: how many of each, and what they call them.
  | { kind: 'ratings'; who: UserId; counts: Map<number, number>; run: (rating: number) => void; at?: { x: number; y: number } }
  | { kind: 'moods'; counts: Map<string, number>; run: (word: string) => void; at?: { x: number; y: number } }
  // A few options to choose from, like how the library is sorted.
  | { kind: 'choose'; title: string; options: Option[]; at?: { x: number; y: number } }
  // A question with two answers. The first is the safe one.
  | { kind: 'ask'; title: string; text?: string; yes: string; no: string; danger?: boolean; onYes: () => void; onNo?: () => void }
  // Your friend just got interesting: offered once, after your first log.
  | { kind: 'know' }
  // Logging: choose an album and a day, then rate it (or, for a later day, just plan it). Any field can be filled in up front.
  | { kind: 'log'; albumId?: string; date?: string; rating?: number; editId?: string; search?: boolean };

interface UI {
  ready: boolean;
  sheet: Sheet | null;
  toast: { id: number; text: string; action?: Action; leaving?: boolean } | null;
  offline: boolean;
  /** Nothing saved here, and Firestore said no. */
  failed: boolean;
  /** The logs are the latest there are, not just what this device had last time. */
  fresh: boolean;
  /** There are messages from before the ones that are here. */
  older: boolean;
}

export interface Snapshot {
  state: State;
  ui: UI;
}

const emptyState = (me: UserId = ''): State => ({ me, users: {}, logs: [], comments: [], messages: [], recs: [], later: [], signs: [], reserve: [], revealed: [], guesses: {}, words: {}, lastSeen: {}, read: {}, talkSeen: {}, settings: {} });

let state: State = emptyState();
export const getState = (): State => state;
let ui: UI = { ready: false, sheet: null, toast: null, offline: !navigator.onLine && !demo, failed: false, fresh: false, older: false };
let snapshot: Snapshot = { state, ui };
let data: { state: State; ready: boolean; failed: boolean } = { state, ready: ui.ready, failed: false };
const listeners = new Set<() => void>();

export const now = clock;
export const nowStamp = (): string => toStamp(clock());
export const todayKey = (): string => toKey(clock());

function emit() {
  if (data.state !== state || data.ready !== ui.ready || data.failed !== ui.failed) data = { state, ready: ui.ready, failed: ui.failed };
  snapshot = { state, ui };
  listeners.forEach((l) => l());
  saveSoon();
}

/** Re-render everything (the date changed, or album details came in). */
function refresh() {
  state = { ...state };
  emit();
}

function commit(next: State) {
  const prev = state;
  state = next;
  emit();
  push(prev, next);
}

function setUI(patch: Partial<UI>) {
  ui = { ...ui, ...patch };
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Everything, popups and toasts included. Screens want useData, which doesn't redraw them when a popup opens. */
export const useStore = (): Snapshot => useSyncExternalStore(subscribe, () => snapshot);
/** The logs, lists and people, and whether they've loaded. */
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const sheetOpen = (): boolean => !!ui.sheet;
export const inboxOpen = (): boolean => ui.sheet?.kind === 'notifications';
export const isFresh = (): boolean => ui.fresh;
/** Are there messages from before the ones that are here? */
export const useOlder = () => useSyncExternalStore(subscribe, () => ui.older);

// Keep a copy on this device for the next launch: a moment after things settle, and when you leave the app.
let email: string | undefined;
let savedState: State | null = null;
let saveTimer = 0;
function saveNow() {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  // Only while live, so a half-loaded state never replaces a good copy.
  if (!live || !ui.ready || state === savedState) return;
  savedState = state;
  // The latest messages will do: enough for a full screen while the rest comes in.
  writeSaved({ email, state: { ...state, messages: state.messages.slice(-60) }, albums: [...stored.values()] });
}
function saveSoon() {
  if (!saveTimer && live && ui.ready && state !== savedState) saveTimer = window.setTimeout(saveNow, 2000);
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());

// "Today" moves at midnight, and when the phone wakes the app up on a new day.
function atMidnight() {
  const n = new Date();
  const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
  window.setTimeout(() => {
    refresh();
    atMidnight();
  }, next.getTime() - n.getTime());
}
atMidnight();
let shownDay = todayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayKey() !== shownDay) {
    shownDay = todayKey();
    refresh();
  }
});

// ---------------------------------------------------------------------------
// Firestore
// ---------------------------------------------------------------------------

type Coll = 'logs' | 'comments' | 'messages' | 'recs' | 'later' | 'signs' | 'reserve';
const COLLS: Coll[] = ['logs', 'comments', 'messages', 'recs', 'later', 'signs', 'reserve'];
type Item = Log | Comment | Message | Rec | LaterItem | Sign | Kept;
/** What you say to each other. The other can put a reaction on it. */
const SAID: Coll[] = ['comments', 'messages', 'recs'];

export const defaultSettings = (): Settings => ({
  morning: '09:00', morningOn: true, evening: '21:00', eveningOn: true, notifyLogs: true, notifyTalk: true, notifySocial: true, notifySigns: true, playIn: ''
});

/** Settings as saved, without fields that are no longer used (the single daily reminder became morning and evening, picks go with messages). */
function readSettings(x: unknown): Settings {
  const { reminder: _old, notifyPicks: _too, ...rest } = (x ?? {}) as Record<string, unknown>;
  return { ...defaultSettings(), ...rest } as Settings;
}

const DEFAULTS: Record<Coll, Record<string, unknown>> = {
  logs: { review: '', favTrack: '', relisten: false, mood: [], likes: [] },
  comments: { text: '' },
  messages: { text: '' },
  recs: { note: '', status: 'pending' },
  later: { source: 'self', scheduledFor: null },
  signs: { text: '', seen: false, down: false },
  reserve: { review: '', favTrack: '', relisten: false, mood: [] }
};

/** Favourite tracks saved with their remaster tag show without it. */
const tidied = (c: Coll, x: Item): Item => ((c === 'logs' || c === 'reserve') && (x as Log).favTrack ? { ...(x as Log), favTrack: cleanTrack((x as Log).favTrack) } : x);

const ALBUM_DEFAULTS: Omit<Album, 'id'> = {
  title: 'Unknown album', artist: '', year: 0, genre: '', art: '', cover: NEUTRAL, toned: false, itunesId: 0, tracks: 0, url: '', kind: 'album'
};

/** Who may write a document: its author. */
function owns(c: Coll, x: Item, me: UserId): boolean {
  return c === 'recs' ? (x as Rec).from === me : (x as Log | Comment | Message | LaterItem | Sign | Kept).userId === me;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function strip<T extends { id: string }>(x: T): Omit<T, 'id'> {
  const { id: _id, ...rest } = x;
  return rest;
}

let unsubs: Unsubscribe[] = [];
/** Has everything arrived from Firestore since the app opened? */
let live = false;
/** Signed in, so changes can be written. */
let connected = false;
/** Changed something before that, on the saved copy: how things were, so it's written once connected. */
let waiting: State | null = null;
/** Albums as saved in Firestore. */
const stored = new Map<string, Album>();
/** When the server was last asked for an album's genres (see askServer). */
const wanted = new Map<string, string>();
/** Album writes sent but not back from Firestore yet. */
const sending = new Set<string>();

function failed(e: unknown) {
  console.error(e);
  toast('Couldn’t save that. Try again.');
}

/**
 * Save any album your items point at that Firestore doesn't have yet (or has without colours or genres).
 * Returns what went into the batch; pass it to `unsend` if the batch fails, so it's tried again.
 */
function albumWrites(batch: WriteBatch, s: State): string[] {
  const keys: string[] = [];
  const ids = new Set<string>([...s.logs, ...s.later, ...s.recs, ...s.reserve].map((x) => x.albumId));
  for (const { send } of s.messages) if (send && 'albumId' in send && send.albumId) ids.add(send.albumId);
  for (const id of ids) {
    const a = knownAlbum(id);
    const have = stored.get(id);
    if (!a || (have && (have.toned || !a.toned) && (have.genres || !a.genres))) continue;
    const key = `${id}:${a.toned}:${!!a.genres}`;
    if (sending.has(key)) continue;
    sending.add(key);
    batch.set(doc(db, 'albums', id), strip(a), { merge: true });
    keys.push(key);
  }
  return keys;
}

/**
 * The server looks up a saved album's genres and its link to Spotify (functions/src/genres.ts) when it's saved. If that
 * never worked out, touching the album asks again, at most every few hours. False for an album that isn't saved.
 */
export function askServer(id: string): boolean {
  if (!connected || !stored.has(id)) return false;
  const now = new Date();
  if (now.getTime() - (Date.parse(wanted.get(id) ?? '') || 0) > 6 * 3600_000) {
    wanted.set(id, now.toISOString());
    setDoc(doc(db, 'albums', id), { wanted: now.toISOString() }, { merge: true }).catch(console.error);
  }
  return true;
}
const unsend = (keys: string[]) => keys.forEach((k) => sending.delete(k));

const mineOf = (s: State, me: UserId) => ({
  name: s.users[me]?.name || undefined,
  settings: s.settings[me],
  lastSeen: s.lastSeen[me],
  read: s.read[me],
  talkSeen: s.talkSeen[me],
  revealed: s.revealed.filter((k) => k.startsWith(`${me}:`)).map((k) => k.slice(me.length + 1)),
  guesses: Object.fromEntries(Object.entries(s.guesses).filter(([k]) => k.startsWith(`${me}:`)).map(([k, r]) => [k.slice(me.length + 1), r])),
  words: s.words[me]
});

/** What you changed about something that was said. Only that is written: a reaction may be coming in at the same moment. */
function touched(c: Coll, old: Item, x: Item, me: UserId): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  const [a, b] = [old, x] as unknown as Record<string, unknown>[];
  const keys = owns(c, x, me) ? new Set([...Object.keys(a), ...Object.keys(b)]) : c === 'recs' ? ['status'] : [];
  for (const k of keys) if (k !== 'reacts' && !same(a[k], b[k])) out[k] = b[k] ?? deleteField();
  const [was, is] = [old, x].map((y) => (y as Message).reacts?.[me]);
  if (was !== is) out[`reacts.${me}`] = is ?? deleteField();
  return Object.keys(out).length ? out : null;
}

/** Photos sent or seen since the app opened, ready to show. They're a document each, apart from their message. */
const photos = new Map<string, { bytes: Uint8Array; url: string }>();
export function keepPhoto(id: string, bytes: Uint8Array<ArrayBuffer>): string {
  const url = photos.get(id)?.url ?? URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  photos.set(id, { bytes, url });
  return url;
}
export const photoUrl = (id: string): string | undefined => photos.get(id)?.url;
/** Gets a photo. Null if it's gone. */
export async function loadPhoto(id: string): Promise<string | null> {
  const have = photoUrl(id);
  if (have || demo) return have ?? null;
  const data = (await getDoc(doc(db, 'photos', id))).data()?.data as Bytes | undefined;
  return data ? keepPhoto(id, new Uint8Array(data.toUint8Array())) : null;
}

/** Write what an action changed: your own documents, plus likes, reactions, pick statuses and which signs you've seen. */
function push(prev: State, next: State) {
  const me = next.me;
  if (!me || demo) return; // nothing done in the demo is ever saved
  if (!connected) {
    waiting ??= prev;
    return;
  }
  const batch = writeBatch(db);
  let n = 0;
  for (const c of COLLS) {
    const before = new Map<string, Item>(prev[c].map((x) => [x.id, x]));
    const after = new Map<string, Item>(next[c].map((x) => [x.id, x]));
    for (const [id, x] of after) {
      const old = before.get(id);
      if (old && same(old, x)) continue;
      const ref = doc(db, c, id);
      if (old && SAID.includes(c)) {
        const now = touched(c, old, x, me);
        if (now) batch.update(ref, now);
        if (now) n++;
      } else if (owns(c, x, me)) {
        // A photo goes along with its message, also when Undo brings it back.
        const photo = c === 'messages' && (x as Message).send?.kind === 'photo' ? photos.get(((x as Message).send as { id: string }).id) : undefined;
        if (photo) batch.set(doc(db, 'photos', ((x as Message).send as { id: string }).id), { userId: me, data: Bytes.fromUint8Array(photo.bytes) });
        batch.set(ref, strip(x));
        n++;
      } else if (old && c === 'logs' && same({ ...old, likes: (x as Log).likes }, x)) {
        batch.update(ref, { likes: (x as Log).likes });
        n++;
      } else if (old && c === 'signs' && same({ ...old, seen: (x as Sign).seen }, x)) {
        batch.update(ref, { seen: (x as Sign).seen });
        n++;
      }
    }
    for (const [id, old] of before) {
      if (after.has(id) || !owns(c, old, me)) continue;
      batch.delete(doc(db, c, id));
      const sent = c === 'messages' ? (old as Message).send : undefined;
      if (sent?.kind === 'photo') batch.delete(doc(db, 'photos', sent.id));
      n++;
    }
  }
  // Only what changed: this device may have been asleep, and not know yet what you did on another one.
  const [a, b] = [mineOf(prev, me), mineOf(next, me)] as unknown as Record<string, unknown>[];
  const mine = Object.fromEntries(Object.keys(b).filter((k) => !same(a[k], b[k])).map((k) => [k, b[k]]));
  if (Object.keys(mine).length) {
    if (mine.revealed) {
      const [was, is] = [a.revealed, b.revealed] as string[][];
      const gone = was.filter((id) => !is.includes(id));
      mine.revealed = gone.length ? arrayRemove(...gone) : arrayUnion(...is.filter((id) => !was.includes(id)));
    }
    batch.set(doc(db, 'users', me), mine, { merge: true });
    n++;
  }
  const albums = albumWrites(batch, next);
  if (n || albums.length) batch.commit().catch((e) => {
    unsend(albums);
    failed(e);
  });
}

// Album details or colours came in: re-render, and save colours worked out here.
onAlbumsChange(() => {
  refresh();
  if (!unsubs.length) return;
  const batch = writeBatch(db);
  const albums = albumWrites(batch, state);
  if (albums.length) batch.commit().catch((e) => {
    unsend(albums);
    console.error(e);
  });
});

export interface SessionUser {
  uid: string;
  name: string;
  photo: string | null;
  email?: string;
}

/** The demo (see demo.ts) takes the place of your data: only names and settings are yours. Never connected, never saved. */
async function showDemo(me: UserId, base: State) {
  const { demoAlbums, demoState, demoWords, demoYear } = await import('./demoData');
  const friend = Object.keys(base.users).find((id) => id !== me) ?? 'demo-friend';
  const users = { ...base.users, [friend]: base.users[friend] ?? { id: friend, name: base.users[me]?.name === 'Alex' ? 'Deandra' : 'Alex', photo: null, joined: YEAR_START } };
  rememberAlbums(demoAlbums());
  const year = demoYear(me, friend);
  demoOn = (from) => ({ ...demoState({ ...from, me }, friend, year), me: from.me });
  demoMe = me;
  state = demoOn({ ...base, me, users, words: demoWords(me, friend) });
  setUI({ ready: true, fresh: true });
}
let demoOn: ((base: State) => State) | null = null;
/** Who's signed in while the demo is on. `state.me` is who you are in it. */
let demoMe = '';
export const account = (): UserId => demoMe || state.me;
/** The demo as the other of you. What either of you did in it is still there. */
export function demoAs(id: UserId) {
  if (!demo || id === state.me || !state.users[id]) return;
  if (ui.toast) dismissToast();
  state = { ...state, me: id };
  setUI({ sheet: null });
}

type Own = Pick<State, Coll>;
/** What you did in the demo yourself, on whatever day. */
let own: Own = { logs: [], comments: [], messages: [], recs: [], later: [], signs: [], reserve: [] };
const madeAt = (x: Item): string => ('addedAt' in x ? x.addedAt : x.createdAt);
/** Another day in the demo. What you did in it stays where you did it. */
export function moveDemo(day: string) {
  if (!demoOn || day === demoDay()) return;
  const was = nowStamp();
  const yours = <T extends Item>(c: Coll, list: T[]) => [
    // Still to come from where you were, and what's there now: anything else you took away yourself.
    ...(own[c] as T[]).filter((x) => madeAt(x) > was), ...list.filter((x) => !x.id.startsWith('demo-'))
  ];
  own = { logs: yours('logs', state.logs), comments: yours('comments', state.comments), messages: yours('messages', state.messages), recs: yours('recs', state.recs), later: yours('later', state.later), signs: yours('signs', state.signs), reserve: yours('reserve', state.reserve) };
  setDemoDay(day);
  shownDay = day;
  const now = nowStamp();
  const then = <T extends Item>(list: T[]) => list.filter((x) => madeAt(x) <= now);
  const next = demoOn(state);
  const logs = then(own.logs);
  const mine = new Set(logs.map((l) => `${l.userId} ${l.date}`));
  const heard = new Set(logs.map((l) => l.albumId));
  state = {
    ...next,
    logs: [...next.logs.filter((l) => !mine.has(`${l.userId} ${l.date}`)), ...logs],
    comments: [...next.comments, ...then(own.comments)],
    messages: [...next.messages, ...then(own.messages)],
    recs: [...next.recs, ...then(own.recs)],
    signs: [...next.signs, ...then(own.signs)],
    reserve: [...next.reserve.filter((k) => !logs.some((l) => l.userId === k.userId && l.albumId === k.albumId)), ...then(own.reserve)],
    later: [...next.later.filter((i) => !heard.has(i.albumId)), ...then(own.later).filter((i) => !next.later.some((x) => x.albumId === i.albumId))]
  };
  emit();
}

/** Opening the app: show what was here last time, until startSession brings the live data. */
export function showSaved(s: Saved) {
  if (demo) {
    state = emptyState(s.state.me);
    showDemo(s.state.me, { ...emptyState(), users: s.state.users, settings: s.state.settings }).catch(() => setDemo(false));
    return;
  }
  const albums = s.albums.map(freshTone);
  albums.forEach((a) => stored.set(a.id, a));
  state = { ...emptyState(), ...s.state };
  ui = { ...ui, ready: true };
  rememberAlbums(albums);
  emit();
}

/** How many messages there are at first. A year of them is a lot to get for the last few. */
const LATEST = 150;
let latest = LATEST;
let more = () => {};
/** Gets messages from further back: some, or all there are. */
export function olderMessages(all = false) {
  if (!ui.older || latest === Infinity || (!all && state.messages.length < latest)) return;
  latest = all ? Infinity : latest + 300;
  more();
}

/** Signed in: load everything and keep it in sync. */
export function startSession(user: SessionUser) {
  if (demo) {
    if (account() === user.uid) return; // already on its way
    state = emptyState(user.uid);
    showDemo(user.uid, { ...emptyState(), users: { [user.uid]: { id: user.uid, name: user.name, photo: user.photo, joined: YEAR_START } } }).catch(() => setDemo(false));
    return;
  }
  // Already showing this person's saved copy: leave it up while the live data loads behind it.
  const keep = ui.ready && state.me === user.uid && !unsubs.length;
  if (!keep) {
    stopSession();
    state = emptyState(user.uid);
    emit();
  }
  email = user.email;
  connected = true;
  // Before listening, so the first data to arrive already includes these.
  if (waiting) push(waiting, state);
  waiting = null;

  const loaded = new Set<string>();
  const done = (k: string) => {
    loaded.add(k);
    if (live || loaded.size < COLLS.length + 2) return;
    live = true;
    if (!ui.ready) setUI({ ready: true });
    else saveSoon();
  };
  // Offline with nothing saved on this device: show what there is rather than load forever.
  const fallback = window.setTimeout(() => !ui.ready && setUI({ ready: true }), 6000);
  unsubs.push(() => window.clearTimeout(fallback));
  // Firestore treats an unreachable server as offline and quietly queues changes on this device.
  // Say so, rather than look like everything saved.
  let reached = false;
  const offline = window.setTimeout(() => !reached && setOffline(true), 8000);
  unsubs.push(() => window.clearTimeout(offline));
  const loadFailed = (e: unknown) => {
    console.error(e);
    if (!ui.ready) setUI({ failed: true });
  };

  latest = LATEST;
  const listen = (c: Coll, first?: () => void): Unsubscribe => {
    const all = collection(db, c);
    const some = c === 'messages' && latest < Infinity;
    // The logs also say when the server has confirmed that this is all of them.
    return onSnapshot(some ? query(all, orderBy('createdAt'), limitToLast(latest)) : all, { includeMetadataChanges: c === 'logs' }, (snap) => {
      first?.();
      first = undefined;
      if (c === 'messages' && !snap.metadata.fromCache && ui.older !== (some && snap.size >= latest)) setUI({ older: !ui.older });
      // An empty reserve is nothing out of the ordinary, so there's no waiting for the server to say so.
      const enough = !snap.metadata.fromCache || snap.size > 0 || c === 'reserve' || c === 'messages';
      if (keep && !live && snap.metadata.fromCache && !snap.size) return void (enough && done(c)); // nothing kept by Firestore yet: the saved copy is better
      const items = snap.docs.map((d) => tidied(c, { ...DEFAULTS[c], ...d.data(), id: d.id } as unknown as Item));
      // The same as the saved copy: nothing to redraw.
      if (!same(state[c], items)) {
        state = { ...state, [c]: items };
        emit();
      }
      if (enough) done(c);
      if (c === 'logs' && ui.fresh === snap.metadata.fromCache) setUI({ fresh: !snap.metadata.fromCache });
    }, loadFailed);
  };
  for (const c of COLLS) if (c !== 'messages') unsubs.push(listen(c));
  let messages = listen('messages');
  unsubs.push(() => messages());
  // The ones that are here stay until there are more.
  more = () => {
    const before = messages;
    unsubs.push(before);
    messages = listen('messages', () => before());
  };

  let caughtUp = false;
  unsubs.push(onSnapshot(collection(db, 'albums'), (snap) => {
    if (keep && !live && snap.metadata.fromCache && !snap.size) return;
    const list = snap.docs.map((d) => {
      const { wanted: asked, ...saved } = d.data();
      if (typeof asked === 'string') wanted.set(d.id, asked);
      const a = { ...ALBUM_DEFAULTS, ...saved, id: d.id } as Album;
      // Saved before edition tags were dropped from titles: "Abbey Road (2019 Mix)" shows as "Abbey Road".
      return freshTone({ ...a, title: cleanTitle(a.title) });
    });
    stored.clear();
    list.forEach((a) => stored.set(a.id, a));
    rememberAlbums(list);
    if (!snap.metadata.fromCache && !caughtUp) {
      caughtUp = true;
      // Saved before their links were looked up.
      list.filter((a) => a.spotify === undefined).forEach((a) => askServer(a.id));
    }
    if (!snap.metadata.fromCache || snap.size) done('albums');
  }, loadFailed));

  let creating = false;
  // With metadata changes, so the server confirming what's already on this device still counts as reaching it.
  unsubs.push(onSnapshot(collection(db, 'users'), { includeMetadataChanges: true }, (snap) => {
    const users: Record<UserId, Profile> = {};
    const settings: Record<UserId, Settings> = {};
    const lastSeen: Record<UserId, string> = {};
    const read: Record<UserId, string[]> = {};
    const talkSeen: Record<UserId, string> = {};
    const revealed: string[] = [];
    const guesses: Record<string, number> = {};
    const words: Record<UserId, string[]> = {};
    const raw: Record<UserId, Record<string, unknown>> = {};
    for (const d of snap.docs) {
      const x = d.data();
      raw[d.id] = x;
      const joined = typeof x.joined === 'string' ? x.joined : nowStamp();
      // No stand-in name here: it would be saved back as your real name. userName() shows "Friend" instead.
      users[d.id] = { id: d.id, name: typeof x.name === 'string' ? x.name : '', photo: x.photo ?? null, joined };
      settings[d.id] = readSettings(x.settings);
      if (typeof x.lastSeen === 'string') lastSeen[d.id] = x.lastSeen; // none yet: everything is new
      if (Array.isArray(x.read)) read[d.id] = x.read as string[];
      if (typeof x.talkSeen === 'string') talkSeen[d.id] = x.talkSeen;
      for (const logId of (x.revealed ?? []) as string[]) revealed.push(`${d.id}:${logId}`);
      for (const [logId, r] of Object.entries((x.guesses ?? {}) as Record<string, number>)) guesses[`${d.id}:${logId}`] = r;
      if (Array.isArray(x.words)) words[d.id] = x.words.map(String);
    }
    if (!snap.metadata.fromCache) {
      reached = true;
      setOffline(false);
    }
    if (keep && !live && snap.metadata.fromCache && !snap.size) return;
    // What you've read stays read. Another device may have woken up with an older idea of it: that one is told.
    const me = user.uid;
    const ahead: Record<string, unknown> = {};
    if ((state.lastSeen[me] ?? '') > (lastSeen[me] ?? '')) {
      ahead.lastSeen = lastSeen[me] = state.lastSeen[me];
      ahead.read = read[me] = [...new Set([...(read[me] ?? []), ...(state.read[me] ?? [])])];
    }
    if ((state.talkSeen[me] ?? '') > (talkSeen[me] ?? '')) ahead.talkSeen = talkSeen[me] = state.talkSeen[me];
    if (users[me] && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites && Object.keys(ahead).length) setDoc(doc(db, 'users', me), ahead, { merge: true }).catch(console.error);
    if (!same([state.users, state.settings, state.lastSeen, state.read, state.talkSeen, state.revealed, state.guesses, state.words], [users, settings, lastSeen, read, talkSeen, revealed, guesses, words])) {
      state = { ...state, users, settings, lastSeen, read, talkSeen, revealed, guesses, words };
      emit();
    }
    const mine = users[user.uid];
    const stored = raw[user.uid];
    if (!mine && !snap.metadata.fromCache && !creating) {
      // First sign-in: create your profile. No lastSeen yet, so picks and logs waiting for you show as new.
      creating = true;
      const stamp = nowStamp();
      setDoc(doc(db, 'users', user.uid), { name: user.name, photo: user.photo, joined: stamp, settings: defaultSettings(), revealed: [] })
        .catch(loadFailed);
    } else if (mine && !snap.metadata.fromCache && !creating && (!stored.name || stored.name === 'Friend' || typeof stored.joined !== 'string')) {
      // A profile saved before it was set up properly (something you did got saved first, or the old
      // "Friend" stand-in was saved as your name): fill in what's missing from your Google account.
      creating = true;
      const fix: Record<string, unknown> = {};
      if (!stored.name || stored.name === 'Friend') fix.name = user.name;
      if (typeof stored.joined !== 'string') fix.joined = nowStamp();
      setDoc(doc(db, 'users', user.uid), fix, { merge: true }).catch(loadFailed);
    } else if (mine && user.photo && mine.photo !== user.photo) {
      setDoc(doc(db, 'users', user.uid), { photo: user.photo }, { merge: true }).catch(() => undefined);
    }
    if (mine) done('users');
  }, loadFailed));
}

/** Signed out: stop listening and forget everything. */
export function stopSession() {
  unsubs.forEach((u) => u());
  unsubs = [];
  live = connected = false;
  waiting = null;
  email = undefined;
  demoMe = '';
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  stored.clear();
  sending.clear();
  state = emptyState();
  more = () => {};
  ui = { ...ui, ready: false, sheet: null, failed: false, fresh: false, older: false };
  emit();
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

/** No connection: said above the tab bar for as long as it lasts. */
function setOffline(on: boolean) {
  if (ui.offline !== on && !demo) setUI({ offline: on });
}
window.addEventListener('offline', () => setOffline(true));
window.addEventListener('online', () => setOffline(false));

/** With panels, a log is written in one of those (data/panels.ts). */
let logsIn: ((log: Extract<Sheet, { kind: 'log' }>) => void) | null = null;
export const openLogsIn = (f: typeof logsIn) => { logsIn = f; };
export function openSheet(sheet: Sheet) {
  if (sheet.kind === 'log' && logsIn) {
    if (ui.sheet) closeSheet();
    return logsIn(sheet);
  }
  setUI({ sheet });
}
export const inboxReady = (): boolean => ui.ready && !!state.me;
/** What's under the bell. A log you're in the middle of stays open instead. */
export function openInbox() {
  if (ui.sheet?.kind === 'log' || ui.sheet?.kind === 'notifications') return;
  openSheet({ kind: 'notifications', since: state.lastSeen[state.me] ?? '', read: state.read[state.me] ?? [] });
}
export function closeSheet() {
  if (ui.sheet?.kind === 'notifications') markSeen();
  setUI({ sheet: null });
}

let toastTimer: number | undefined;
let toastGone: number | undefined;
/** A message at the bottom, with something you can still do about it: undo it, or `act` (see Action). */
export function toast(text: string, act?: (() => void) | Action) {
  if (/^(Couldn|No preview)|didn’t open/.test(text)) used('sorry', { says: text.split(' “')[0] });
  window.clearTimeout(toastTimer);
  window.clearTimeout(toastGone);
  const id = Date.now();
  const action = typeof act === 'function' ? { label: 'Undo', run: act } : act;
  setUI({ toast: { id, text, action } });
  toastTimer = window.setTimeout(() => dismissToast(id), action ? 5000 : 2600);
}
/** A message stays while a finger is on it, and a moment after it's let go. */
export function holdToast(on = true) {
  window.clearTimeout(toastTimer);
  const id = ui.toast?.id;
  if (!on && id !== undefined) toastTimer = window.setTimeout(() => dismissToast(id), 2500);
}
/** When something happened that the message at the bottom can still undo. */
export const undoable = (): number => (ui.toast?.action?.label === 'Undo' && !ui.toast.leaving ? ui.toast.id : 0);
export function undoToast() {
  const act = ui.toast?.action;
  dismissToast();
  act?.run();
}
export function dismissToast(id?: number) {
  if (!ui.toast || (id !== undefined && ui.toast.id !== id)) return;
  setUI({ toast: { ...ui.toast, leaving: true } });
  toastGone = window.setTimeout(() => setUI({ toast: null }), 200);
}

/**
 * Call this right before an action: what it returns undoes that action, from its toast. Only what the action itself changed
 * goes back. Whatever either of you has done since stays.
 */
export function undoPoint() {
  const before = state;
  let after = state;
  queueMicrotask(() => { after = state; }); // the action is done by then
  return () => {
    const restore = <T extends Item>(cur: T[], old: T[], done: T[]): T[] => {
      const was = new Map(old.map((x) => [x.id, x]));
      const did = new Map(done.map((x) => [x.id, x]));
      const out: T[] = [];
      for (const x of cur) {
        const o = was.get(x.id);
        const d = did.get(x.id);
        if (d && !o) continue; // the action made it
        if (!o || !d || same(o, d)) {
          out.push(x);
          continue;
        }
        // The action changed it: only the fields it touched go back.
        const back = { ...x } as Record<string, unknown>;
        for (const k of new Set([...Object.keys(o), ...Object.keys(d)])) {
          const a = (o as unknown as Record<string, unknown>)[k];
          if (!same(a, (d as unknown as Record<string, unknown>)[k])) back[k] = a;
        }
        out.push(back as unknown as T);
      }
      for (const o of old) if (!did.has(o.id) && !cur.some((x) => x.id === o.id)) out.push(o); // the action took it away
      return out;
    };
    commit({
      ...state,
      logs: restore(state.logs, before.logs, after.logs),
      comments: restore(state.comments, before.comments, after.comments),
      messages: restore(state.messages, before.messages, after.messages),
      recs: restore(state.recs, before.recs, after.recs),
      later: restore(state.later, before.later, after.later),
      reserve: restore(state.reserve, before.reserve, after.reserve)
    });
  };
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

/** Stands in for your friend until they've signed in for the first time. */
export const NOBODY = 'nobody';

export const friendOf = (u: UserId): UserId => Object.keys(state.users).find((id) => id !== u) ?? NOBODY;
export const friendJoined = (): boolean => friendOf(state.me) !== NOBODY;
export const userName = (u: UserId): string => state.users[u]?.name || 'Friend';
/** Your friend's name for sentences: "Recommend to Alex", or "your friend" before they've signed in. */
export const friendName = (): string => (friendJoined() ? userName(friendOf(state.me)) : 'your friend');
export const initialOf = (u: UserId): string => (userName(u).trim()[0] ?? '?').toUpperCase();

/** The first day that counts: 1 January 2027, or the day you joined if that was earlier. */
export function startDay(s: State, u: UserId): string {
  const j = s.users[u]?.joined?.slice(0, 10);
  return j && j < YEAR_START ? j : YEAR_START;
}

export function logsOf(s: State, u: UserId): Log[] {
  return s.logs.filter((l) => l.userId === u);
}

/** Look-up tables per list, built once each time the list changes: calendars ask about hundreds of days at a time. */
function indexed<T extends object, I>(build: (list: T[]) => I): (list: T[]) => I {
  const made = new WeakMap<T[], I>();
  return (list) => {
    let i = made.get(list);
    if (!i) made.set(list, (i = build(list)));
    return i;
  };
}
const logsByDay = indexed((logs: Log[]) => {
  const m = new Map<string, Log>();
  for (const l of logs) if (!m.has(`${l.userId}|${l.date}`)) m.set(`${l.userId}|${l.date}`, l);
  return m;
});
const loggedAlbums = indexed((logs: Log[]) => new Set(logs.map((l) => `${l.userId}|${l.albumId}`)));

export function logOn(s: State, u: UserId, date: string): Log | undefined {
  return logsByDay(s.logs).get(`${u}|${date}`);
}

/** The album planned for a day (not rated yet; a rated day has a log instead). */
export function scheduledOn(s: State, u: UserId, date: string) {
  return s.later.find((i) => i.userId === u && i.scheduledFor === date);
}

/** In Listen later without a day to come: it never had one, or that day went by without a rating. */
export const hasNoDay = (i: LaterItem, today: string): boolean => !i.scheduledFor || i.scheduledFor < today;

export function laterItem(s: State, u: UserId, albumId: string) {
  return s.later.find((i) => i.userId === u && i.albumId === albumId);
}

/** Instead of a day, where a day can be chosen. */
export const RESERVE = 'reserve';
/** So a few rainy days don't fill weeks: it's one album a day. */
export const RESERVED = 5;
/** What someone has in the reserve, the last one first. */
export const reserveOf = (s: State, u: UserId): Kept[] => s.reserve.filter((k) => k.userId === u).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
/** What it's called where a log would be: when its rating is shown, and to look at (`asLog`). */
const keptId = (albumId: string) => `kept-${albumId}`;
/** One in the reserve as if it was logged for the day it was heard, for whatever shows logs. */
export const asLog = (k: Kept): Log => ({ ...k, id: keptId(k.albumId), date: k.createdAt.slice(0, 10), likes: [] });
export const keptAs = (s: State, u: UserId, albumId: string) => s.reserve.find((k) => k.userId === u && k.albumId === albumId);
/** The year is on, so there are days to keep something for. */
export const reserving = (today: string): boolean => today >= YEAR_START && today <= YEAR_END;

/** Logged on a different day than the one it's for: filled in late, or rated ahead of a busy day. */
export function otherDay(log: Log): boolean {
  return log.createdAt.slice(0, 10) !== log.date;
}

/** Is this log's rating hidden from the viewer? */
export function isHidden(s: State, log: Log, viewer: UserId): boolean {
  if (log.userId === viewer) return false;
  if (s.revealed.includes(`${viewer}:${log.id}`)) return false;
  // Seen while it was in the reserve: it stays seen.
  return !(log.heard && s.revealed.includes(`${viewer}:${keptId(log.albumId)}`));
}
/** A guess only means something about an album you know yourself. Any other rating is simply shown when you ask. */
export const hasLogged = (s: State, u: UserId, albumId: string): boolean => loggedAlbums(s.logs).has(`${u}|${albumId}`);

// Streaks and stats count rated days only: a planned album isn't a listen until it's rated.
export function streak(s: State, u: UserId, today: string): number {
  const days = new Set(logsOf(s, u).map((l) => l.date));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function longestStreak(s: State, u: UserId): number {
  const days = [...new Set(logsOf(s, u).map((l) => l.date))].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Past days (before today, from your first day) with nothing on them, newest first. */
export function missedDays(s: State, u: UserId, today: string): string[] {
  const days = new Set([...logsOf(s, u).map((l) => l.date), ...s.later.filter((i) => i.userId === u && i.scheduledFor).map((i) => i.scheduledFor!)]);
  const from = startDay(s, u);
  const out: string[] = [];
  for (let d = addDays(today, -1); d >= from; d = addDays(d, -1)) if (!days.has(d)) out.push(d);
  return out;
}

export function pendingRecs(s: State, u: UserId) {
  return s.recs.filter((r) => r.from !== u && r.status === 'pending');
}

export const notifications = (s: State, me: UserId): Notification[] => inbox(s, me, friendOf(me));
export const unreadCount = (s: State, me: UserId): number => newer(notifications(s, me), s.lastSeen[me], s.read[me]);

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  const me = state.me;
  commit({ ...state, settings: { ...state.settings, [me]: { ...defaultSettings(), ...state.settings[me], [key]: value } } });
}

export const skipped = (s: State): string[] => s.settings[s.me]?.skip ?? [];
/** Takes free days off Coming up, or puts them back. Days gone by don't have to be kept. */
export function setSkipped(days: string[]) {
  const today = todayKey();
  setSetting('skip', [...new Set(days)].filter((d) => d >= today).sort());
}

export function setName(name: string) {
  const me = state.me;
  const p = state.users[me];
  if (!p || !name.trim() || p.name === name.trim()) return;
  commit({ ...state, users: { ...state.users, [me]: { ...p, name: name.trim() } } });
}

export interface LogInput {
  albumId: string;
  date: string;
  rating: number;
  review: string;
  favTrack: string;
  relisten: boolean;
  mood: Mood[];
}

export function saveLog(input: LogInput, editId?: string): string {
  const me = state.me;
  used('log', { edit: !!editId, days: daysBetween(todayKey(), input.date), words: input.review.split(/\s+/).filter(Boolean).length, fav: !!input.favTrack, moods: input.mood.length, again: input.relisten });
  if (editId) {
    commit({ ...state, logs: state.logs.map((l) => (l.id === editId ? { ...l, ...input } : l)) });
    return editId;
  }
  // From the reserve: then it says when you heard it.
  const heard = keptAs(state, me, input.albumId)?.createdAt.slice(0, 10);
  const log: Log = { id: uid('log'), userId: me, createdAt: nowStamp(), likes: [], ...input, ...(heard && heard !== input.date && { heard }) };
  commit({
    ...state,
    logs: [...state.logs, log],
    reserve: state.reserve.filter((k) => !(k.userId === me && k.albumId === input.albumId)),
    // Logged albums leave Listen later, and another one planned for that day is without a day again. A pick becomes "logged".
    later: state.later.filter((i) => !(i.userId === me && i.albumId === input.albumId)).map((i) => (i.userId === me && i.scheduledFor === input.date ? { ...i, scheduledFor: null } : i)),
    recs: state.recs.map((r) => (r.from !== me && r.albumId === input.albumId && r.status !== 'passed' ? { ...r, status: 'logged' } : r))
  });
  return log.id;
}

/** Puts an album in the reserve, or changes what you said about one that's there (`id`). `at`: when you heard it. */
export function keepAlbum({ albumId, rating, review, favTrack, relisten, mood }: Omit<LogInput, 'date'>, id?: string, at = nowStamp()) {
  const me = state.me;
  const said = { rating, review, favTrack, relisten, mood };
  used('keep', { edit: !!id, n: reserveOf(state, me).length });
  if (id) {
    commit({ ...state, reserve: state.reserve.map((k) => (k.id === id ? { ...k, ...said } : k)) });
    return;
  }
  commit({
    ...state,
    reserve: [...state.reserve, { id: uid('kept'), userId: me, albumId, createdAt: at, ...said }],
    // You've heard it. The other isn't told until it's logged, but can look, like with Listen later.
    later: state.later.filter((i) => !(i.userId === me && i.albumId === albumId)),
    recs: state.recs.map((r) => (r.from !== me && r.albumId === albumId && r.status === 'pending' ? { ...r, status: 'saved' } : r))
  });
}
export function dropKept(id: string) {
  commit({ ...state, reserve: state.reserve.filter((k) => k.id !== id) });
}

/** Delete one of your logs. Its comments stay behind (unseen), so undo brings them back too. */
export function deleteLog(logId: string) {
  commit({ ...state, logs: state.logs.filter((l) => l.id !== logId) });
}

export function reveal(logId: string) {
  const key = `${state.me}:${logId}`;
  if (!state.revealed.includes(key)) commit({ ...state, revealed: [...state.revealed, key] });
}

/** What you think they gave it. Then you see what it was. */
export function guess(logId: string, rating: number) {
  const key = `${state.me}:${logId}`;
  if (state.revealed.includes(key)) return;
  commit({ ...state, revealed: [...state.revealed, key], guesses: { ...state.guesses, [key]: rating } });
}
export const guessOn = (s: State, u: UserId, log: Log): number | undefined => s.guesses[`${u}:${log.id}`];

/** Every rating there is, the best first. */
export const RATINGS = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];
const wordAt = (rating: number) => rating * 2 - 1;
/** Their own words for a rating, if they have any. */
export const wordFor = (s: State, u: UserId, rating: number): string => s.words[u]?.[wordAt(rating)] ?? '';
export const WORD_MAX = 40;
/** Yours, by rating. They go for everything you've ever rated, not only what's still to come. */
export function setWords(by: Map<number, string>) {
  const me = state.me;
  const next = Array.from({ length: 10 }, (_, i) => oneLine(by.get((i + 1) / 2) ?? '').slice(0, WORD_MAX));
  if (same(next, state.words[me] ?? Array(10).fill(''))) return;
  used('words', { n: next.filter(Boolean).length });
  commit({ ...state, words: { ...state.words, [me]: next } });
}

export function toggleLike(logId: string) {
  const me = state.me;
  commit({
    ...state,
    logs: state.logs.map((l) => {
      if (l.id !== logId) return l;
      const has = l.likes.some((x) => x.userId === me);
      return { ...l, likes: has ? l.likes.filter((x) => x.userId !== me) : [...l.likes, { userId: me, at: nowStamp() }] };
    })
  });
}

/** Comments are one line, also when what's pasted has more. */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
export function addComment(logId: string, words: string) {
  const text = oneLine(words);
  commit({ ...state, comments: [...state.comments, { id: uid('c'), logId, userId: state.me, text, createdAt: nowStamp() }] });
}

export function addToLater(albumId: string, source: LaterSource = 'self') {
  const me = state.me;
  if (laterItem(state, me, albumId)) return;
  commit({
    ...state,
    later: [...state.later, { id: uid('later'), userId: me, albumId, addedAt: nowStamp(), source, scheduledFor: null }],
    recs: state.recs.map((r) => (r.from !== me && r.albumId === albumId && r.status === 'pending' ? { ...r, status: 'saved' } : r))
  });
}

export function removeFromLater(albumId: string) {
  const me = state.me;
  commit({ ...state, later: state.later.filter((i) => !(i.userId === me && i.albumId === albumId)) });
}

/** Plan an album for a day (or clear its day). Adds it to Listen later if needed. */
export function schedule(albumId: string, date: string | null) {
  const me = state.me;
  used('plan', { days: date ? daysBetween(todayKey(), date) : undefined });
  const pending = state.recs.some((r) => r.from !== me && r.albumId === albumId && r.status === 'pending');
  if (!laterItem(state, me, albumId)) addToLater(albumId, pending ? 'rec' : 'self');
  if (date && skipped(state).includes(date)) setSkipped(skipped(state).filter((d) => d !== date));
  commit({
    ...state,
    later: state.later.map((i) => {
      if (i.userId !== me) return i;
      if (i.albumId === albumId) return { ...i, scheduledFor: date };
      // One album per day: whatever held that day goes back to "no date".
      if (date && i.scheduledFor === date) return { ...i, scheduledFor: null };
      return i;
    })
  });
}

/**
 * Swap whatever is on two of your days: a log or a planned album. If only one of them holds
 * something, it moves to the other day.
 */
export function swapDayItems(a: string, b: string) {
  const me = state.me;
  used('swap');
  const flip = (d: string | null) => (d === a ? b : d === b ? a : d);
  commit({
    ...state,
    logs: state.logs.map((l) => (l.userId === me ? { ...l, date: flip(l.date)! } : l)),
    later: state.later.map((i) => (i.userId === me && i.scheduledFor ? { ...i, scheduledFor: flip(i.scheduledFor) } : i))
  });
}

/** Give two saved albums each other's day. An album with no day (or a past one) hands over "no day". */
export function swapDays(a: string, b: string) {
  const me = state.me;
  used('swap');
  const today = todayKey();
  const day = (id: string) => {
    const d = laterItem(state, me, id)?.scheduledFor;
    return d && d >= today ? d : null;
  };
  const da = day(a);
  const db = day(b);
  commit({
    ...state,
    later: state.later.map((i) => {
      if (i.userId !== me) return i;
      if (i.albumId === a) return { ...i, scheduledFor: db };
      if (i.albumId === b) return { ...i, scheduledFor: da };
      return i;
    })
  });
}

export function passRec(albumId: string) {
  const me = state.me;
  commit({ ...state, recs: state.recs.map((r) => (r.from !== me && r.albumId === albumId && r.status === 'pending' ? { ...r, status: 'passed' } : r)) });
}

/** Fiona takes it from here. */
export function sendSign(text: string): string {
  const id = uid('sign');
  commit({ ...state, signs: [...state.signs, { id, userId: state.me, text, createdAt: nowStamp(), seen: false, down: false }] });
  return id;
}
/** She's shown it to you. */
export function sawSign(id: string) {
  if (state.signs.some((x) => x.id === id && !x.seen)) commit({ ...state, signs: state.signs.map((x) => (x.id === id ? { ...x, seen: true } : x)) });
}
/** One of yours. If she was still on her way with it, you have it back. */
export function takeDown(id: string) {
  commit({ ...state, signs: state.signs.flatMap((x) => (x.id !== id ? [x] : x.seen ? [{ ...x, down: true }] : [])) });
}

/** What they've said that you haven't come across yet. */
export const newTalk = (s: State, me: UserId) => unheard(s, me, talkedTo(s, me), s.read[me]);
/** Up to where someone has read Messages. Until they've opened it, the bell says: that's where comments used to be. */
const talkedTo = (s: State, u: UserId) => s.talkSeen[u] ?? s.lastSeen[u];
/** What of `read` is about what they've said, or about anything else, and still matters. */
const readTalk = (s: State, me: UserId, talk: boolean) => {
  const said = new Set(unheard(s, me, talkedTo(s, me)).map((x) => x.id));
  return (s.read[me] ?? []).filter((id) => said.has(id) === talk);
};

/** You closed the bell. */
export function markSeen() {
  const { me } = state;
  // Your friend's phone may be a little ahead of yours.
  const [now, newest = ''] = [nowStamp(), notifications(state, me)[0]?.at];
  commit({
    ...state, lastSeen: { ...state.lastSeen, [me]: newest > now ? newest : now }, read: { ...state.read, [me]: readTalk(state, me, true) },
    talkSeen: { ...state.talkSeen, [me]: talkedTo(state, me) ?? '' }
  });
}
/** You've read what's in Messages. */
export function heardAll() {
  const { me } = state;
  if (state.talkSeen[me] !== undefined && !newTalk(state, me).length) return;
  const all = unheard(state, me);
  const newest = all.reduce((last, x) => (x.at > last ? x.at : last), '');
  const now = nowStamp();
  commit({ ...state, talkSeen: { ...state.talkSeen, [me]: newest > now ? newest : now }, read: { ...state.read, [me]: readTalk(state, me, false) } });
}
/** Is there something new under the bell about this log of theirs? */
export const isNews = (log: Log): boolean => log.userId !== state.me && log.createdAt > (state.lastSeen[state.me] ?? '') && !state.read[state.me]?.includes(`n-${log.id}`);
/** You've had this log or album open: what's under the bell about it isn't new any more, nor what was said about it. `past`: you've only seen it come by, without what was said. */
export function saw(id: string, past = false) {
  const { me } = state;
  const all = notifications(state, me);
  const fresh = all.filter((n) => isNew(n, state.lastSeen[me], state.read[me]));
  const now = fresh.filter((n) => n.logId === id);
  const talk = newTalk(state, me);
  const said = past ? [] : talk.filter((x) => x.on === id);
  if (!now.length && !said.length) return;
  // Nothing else is new: as good as closing the bell, or as having read Messages.
  const [bell, heard] = [now.length > 0 && now.length === fresh.length, said.length > 0 && said.length === talk.length];
  commit({
    ...state,
    lastSeen: bell ? { ...state.lastSeen, [me]: all[0].at } : state.lastSeen,
    talkSeen: { ...state.talkSeen, [me]: heard ? said.reduce((last, x) => (x.at > last ? x.at : last), '') : talkedTo(state, me) ?? '' },
    read: { ...state.read, [me]: [...(bell ? [] : [...readTalk(state, me, false), ...now.map((n) => n.id)]), ...(heard ? [] : [...readTalk(state, me, true), ...said.map((x) => x.id)])] }
  });
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/** What can go with a message. */
export type Attach =
  | { kind: 'album'; albumId: string }
  | { kind: 'song'; albumId: string; track: string }
  | { kind: 'log'; logId: string }
  | { kind: 'photo'; id: string; w: number; h: number };

/** After everything that's there, also when the other's phone is ahead of yours. */
function nextStamp(): string {
  let [last, by] = ['', ''];
  const look = (at: string, who: string) => { if (at > last || (at === last && who !== state.me)) [last, by] = [at, who]; };
  for (const x of [...state.messages, ...state.comments]) look(x.createdAt, x.userId);
  for (const r of state.recs) look(r.createdAt, r.from);
  const now = nowStamp();
  if (last < now || (last === now && by === state.me)) return now;
  if (last === now || by !== state.me) return toStamp(new Date(new Date(last).getTime() + 1000));
  return last;
}

/** What was written, without empty lines around it. */
export const wholeText = (text: string) => text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
export const TEXT_MAX = 4000;

/**
 * Says something. An album is sent the way it always was, so it's in their Listen later. A log, and an answer to what was
 * said about one, is a comment on it. Everything else is a message.
 */
export function say(words: string, attach?: Attach | Stuck, re?: string) {
  const me = state.me;
  const text = wholeText(words).slice(0, TEXT_MAX);
  if (!text && !attach) return;
  const createdAt = nextStamp();
  const answer = re ? { re } : {};
  used('say', { what: attach?.kind ?? 'text', re: !!re || undefined });
  if (attach?.kind === 'album') {
    const { albumId } = attach;
    const them = friendOf(me);
    // Nothing for their list if they've had it, or if it's there from you already.
    const status = hasLogged(state, them, albumId) ? 'logged' : state.recs.some((r) => r.from === me && r.albumId === albumId && r.status === 'pending') ? 'saved' : 'pending';
    // Before your friend's first sign-in their id isn't known yet; the pick is theirs either way.
    commit({ ...state, recs: [...state.recs, { id: uid('rec'), from: me, to: friendJoined() ? them : '', albumId, note: text, createdAt, status, ...answer }] });
    return;
  }
  const about = attach?.kind === 'log' ? attach.logId : attach ? undefined : state.comments.find((c) => c.id === re)?.logId;
  if (about && state.logs.some((l) => l.id === about)) {
    commit({ ...state, comments: [...state.comments, { id: uid('c'), logId: about, userId: me, text, createdAt, ...(attach && { card: true }), ...answer }] });
    return;
  }
  const send = attach && attach.kind !== 'log' ? attach : undefined;
  commit({ ...state, messages: [...state.messages, { id: uid('m'), userId: me, text, createdAt, ...(send && { send }), ...answer }] });
}

/** Does something to whatever has this id: a message, a comment or an album that was sent. */
function onSaid(id: string, change: <T extends Message | Comment | Rec>(x: T) => T | null) {
  const go = <T extends Message | Comment | Rec>(list: T[]) => (list.some((x) => x.id === id) ? list.flatMap((x) => (x.id === id ? change(x) ?? [] : [x])) : list);
  commit({ ...state, messages: go(state.messages), comments: go(state.comments), recs: go(state.recs) });
}
export const unsay = (id: string) => onSaid(id, () => null);
export function reword(id: string, words: string) {
  const text = wholeText(words).slice(0, TEXT_MAX);
  onSaid(id, (x) => (('from' in x ? x.note : x.text) === text ? x : { ...x, ...('from' in x ? { note: text } : { text }), edited: true }));
}
/** The same one again takes it off. */
export function react(id: string, r: Reaction) {
  const me = state.me;
  used('react', { r });
  onSaid(id, (x) => {
    const { [me]: was, ...rest } = x.reacts ?? {};
    return { ...x, reacts: was === r ? rest : { ...rest, [me]: r } };
  });
}


// In development, editing this file reloads the page rather than running two copies of the sync side by side.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
