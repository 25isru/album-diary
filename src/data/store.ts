import { useSyncExternalStore } from 'react';
import { CATALOG } from './catalog';
import { addDays, parseStamp, toKey, toStamp, YEAR_START } from './dates';
import { DEMO_NOW, seed, USERS } from './seed';
import type { Dataset, LaterSource, Log, Notification, Settings, State, UserId } from './types';

// ---------------------------------------------------------------------------
// A tiny in-memory store saved to localStorage. Every write goes through the
// actions below, so swapping this for Firestore later only touches this file.
// ---------------------------------------------------------------------------

const KEY = 'rotation-demo-v1';

export type Sheet =
  | { kind: 'album'; albumId: string }
  | { kind: 'notifications'; since: string }
  | { kind: 'date'; title: string; mode: 'past' | 'future'; albumId?: string; selected?: string; onPick: (key: string) => void }
  | { kind: 'recommend'; albumId: string }
  // Logging: choose an album, then rate it. Any field can be filled in up front.
  | { kind: 'log'; albumId?: string; date?: string; editId?: string; search?: boolean };

interface UI {
  ready: boolean;
  sheet: Sheet | null;
  toast: { id: number; text: string; undo?: () => void; leaving?: boolean } | null;
}

export interface Snapshot {
  state: State;
  ui: UI;
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.version === 1) return s;
    }
  } catch {
    /* storage unavailable or corrupt: start over */
  }
  return seed('full');
}

let state: State = load();
export const getState = (): State => state;
let ui: UI = { ready: false, sheet: null, toast: null };
let snapshot: Snapshot = { state, ui };
const listeners = new Set<() => void>();

// Demo clock: time moves forward from the saved fake "now" at real speed.
let clockBase = parseStamp(state.clock).getTime();
let realStart = Date.now();

export function now(): Date {
  return new Date(clockBase + (Date.now() - realStart));
}
export function nowStamp(): string {
  return toStamp(now());
}
export function todayKey(): string {
  return toKey(now());
}

function emit() {
  snapshot = { state, ui };
  listeners.forEach((l) => l());
}

let saveTimer: number | undefined;
function commit(next: State) {
  state = next;
  emit();
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...state, clock: nowStamp() }));
    } catch {
      /* private mode etc. — the demo still works in memory */
    }
  }, 150);
}

function setUI(patch: Partial<UI>) {
  ui = { ...ui, ...patch };
  emit();
}

export function useStore(): Snapshot {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot
  );
}

// Pretend the first load comes over the network, so loading states show.
window.setTimeout(() => setUI({ ready: true }), 700);

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

export function openSheet(sheet: Sheet) {
  setUI({ sheet });
}
export function closeSheet() {
  if (ui.sheet?.kind === 'notifications') markSeen();
  setUI({ sheet: null });
}

let toastTimer: number | undefined;
let toastGone: number | undefined;
export function toast(text: string, undo?: () => void) {
  window.clearTimeout(toastTimer);
  window.clearTimeout(toastGone);
  const id = Date.now();
  setUI({ toast: { id, text, undo } });
  toastTimer = window.setTimeout(() => dismissToast(id), undo ? 4500 : 2600);
}
export function dismissToast(id?: number) {
  if (!ui.toast || (id !== undefined && ui.toast.id !== id)) return;
  setUI({ toast: { ...ui.toast, leaving: true } });
  toastGone = window.setTimeout(() => setUI({ toast: null }), 200);
}

/** Capture the shared data so an action can be undone from its toast. */
export function undoPoint() {
  const { logs, comments, recs, later, revealed } = state;
  return () => commit({ ...state, logs, comments, recs, later, revealed });
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

export const friendOf = (u: UserId): UserId => (u === 'deandra' ? 'alex' : 'deandra');
export const userName = (u: UserId) => USERS[u].name;

export function logsOf(s: State, u: UserId): Log[] {
  return s.logs.filter((l) => l.userId === u);
}

export function logOn(s: State, u: UserId, date: string): Log | undefined {
  return s.logs.find((l) => l.userId === u && l.date === date);
}

export function scheduledOn(s: State, u: UserId, date: string) {
  return s.later.find((i) => i.userId === u && i.scheduledFor === date);
}

export function laterItem(s: State, u: UserId, albumId: string) {
  return s.later.find((i) => i.userId === u && i.albumId === albumId);
}

export function isLate(log: Log): boolean {
  return log.createdAt.slice(0, 10) > log.date;
}

/** Is this log's rating hidden from the viewer? */
export function isHidden(s: State, log: Log, viewer: UserId): boolean {
  if (log.userId === viewer) return false;
  if (s.revealed.includes(`${viewer}:${log.id}`)) return false;
  // Once you've logged the same album yourself, theirs is no longer a spoiler.
  return !s.logs.some((l) => l.userId === viewer && l.albumId === log.albumId);
}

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

/** Past days this year (before today) with no log, newest first. */
export function missedDays(s: State, u: UserId, today: string): string[] {
  const days = new Set(logsOf(s, u).map((l) => l.date));
  const out: string[] = [];
  for (let d = addDays(today, -1); d >= YEAR_START; d = addDays(d, -1)) if (!days.has(d)) out.push(d);
  return out;
}

export function pendingRecs(s: State, u: UserId) {
  return s.recs.filter((r) => r.to === u && r.status === 'pending');
}

export function notifications(s: State, me: UserId): Notification[] {
  const friend = friendOf(me);
  const out: Notification[] = [];
  for (const r of s.recs) if (r.to === me) out.push({ id: `n-${r.id}`, kind: 'rec', at: r.createdAt, albumId: r.albumId, recId: r.id, text: r.note });
  for (const l of s.logs) {
    if (l.userId === friend) out.push({ id: `n-${l.id}`, kind: 'log', at: l.createdAt, albumId: l.albumId, logId: l.id });
    if (l.userId === me) for (const lk of l.likes) if (lk.userId === friend) out.push({ id: `n-like-${l.id}`, kind: 'like', at: lk.at, albumId: l.albumId, logId: l.id });
  }
  for (const c of s.comments) {
    if (c.userId !== friend) continue;
    const l = s.logs.find((x) => x.id === c.logId);
    if (l && l.userId === me) out.push({ id: `n-${c.id}`, kind: 'comment', at: c.createdAt, albumId: l.albumId, logId: l.id, text: c.text });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export function unreadCount(s: State, me: UserId): number {
  return notifications(s, me).filter((x) => x.at > s.lastSeen[me]).length;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function signIn(u: UserId) {
  commit({ ...state, signedIn: true, me: u });
}
export function signOut() {
  commit({ ...state, signedIn: false });
}
export function switchUser(u: UserId) {
  commit({ ...state, me: u });
}

export function resetDemo(dataset: Dataset) {
  const next = seed(dataset);
  next.me = state.me;
  clockBase = parseStamp(DEMO_NOW[dataset]).getTime();
  realStart = Date.now();
  ui = { ...ui, sheet: null, ready: false };
  commit(next);
  window.setTimeout(() => setUI({ ready: true }), 700);
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  const me = state.me;
  commit({ ...state, settings: { ...state.settings, [me]: { ...state.settings[me], [key]: value } } });
}

export interface LogInput {
  albumId: string;
  date: string;
  rating: number;
  review: string;
  favTrack: string;
  relisten: boolean;
}

export function saveLog(input: LogInput, editId?: string): string {
  const me = state.me;
  if (editId) {
    commit({ ...state, logs: state.logs.map((l) => (l.id === editId ? { ...l, ...input } : l)) });
    return editId;
  }
  const log: Log = { id: uid('log'), userId: me, createdAt: nowStamp(), likes: [], ...input };
  commit({
    ...state,
    logs: [...state.logs, log],
    // Logged albums leave Listen later; a pick becomes "logged".
    later: state.later.filter((i) => !(i.userId === me && i.albumId === input.albumId)),
    recs: state.recs.map((r) => (r.to === me && r.albumId === input.albumId && r.status !== 'passed' ? { ...r, status: 'logged' } : r))
  });
  return log.id;
}

/** Delete one of your logs, with its comments. */
export function deleteLog(logId: string) {
  commit({ ...state, logs: state.logs.filter((l) => l.id !== logId), comments: state.comments.filter((c) => c.logId !== logId) });
}

export function reveal(logId: string) {
  const key = `${state.me}:${logId}`;
  if (!state.revealed.includes(key)) commit({ ...state, revealed: [...state.revealed, key] });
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

export function addComment(logId: string, text: string) {
  commit({ ...state, comments: [...state.comments, { id: uid('c'), logId, userId: state.me, text, createdAt: nowStamp() }] });
}

export function addToLater(albumId: string, source: LaterSource = 'self') {
  const me = state.me;
  if (laterItem(state, me, albumId)) return;
  commit({
    ...state,
    later: [...state.later, { id: uid('later'), userId: me, albumId, addedAt: nowStamp(), source, scheduledFor: null }],
    recs: state.recs.map((r) => (r.to === me && r.albumId === albumId && r.status === 'pending' ? { ...r, status: 'saved' } : r))
  });
}

export function removeFromLater(albumId: string) {
  const me = state.me;
  commit({ ...state, later: state.later.filter((i) => !(i.userId === me && i.albumId === albumId)) });
}

/** Schedule an album for a day (or clear the date). Adds it to Listen later if needed. */
export function schedule(albumId: string, date: string | null) {
  const me = state.me;
  const pending = state.recs.some((r) => r.to === me && r.albumId === albumId && r.status === 'pending');
  if (!laterItem(state, me, albumId)) addToLater(albumId, pending ? 'rec' : 'self');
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

/** Swap the days of your logs on two dates. If only one of them has a log, it moves to the other date. */
export function swapLogDates(a: string, b: string) {
  const me = state.me;
  commit({
    ...state,
    logs: state.logs.map((l) => (l.userId !== me ? l : l.date === a ? { ...l, date: b } : l.date === b ? { ...l, date: a } : l))
  });
}

/** Give two saved albums each other's day. An album with no day (or a past one) hands over "no day". */
export function swapDays(a: string, b: string) {
  const me = state.me;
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

/** Choose a random unscheduled album and put it on the first free day from today. */
export function pickForMe(): { albumId: string; date: string } | null {
  const me = state.me;
  const pool = state.later.filter((i) => i.userId === me && !i.scheduledFor);
  if (!pool.length) return null;
  const choice = pool[Math.floor(Math.random() * pool.length)];
  let d = todayKey();
  while (logOn(state, me, d) || scheduledOn(state, me, d)) d = addDays(d, 1);
  schedule(choice.albumId, d);
  return { albumId: choice.albumId, date: d };
}

export function recommend(albumId: string, note: string) {
  const me = state.me;
  commit({
    ...state,
    recs: [...state.recs, { id: uid('rec'), from: me, to: friendOf(me), albumId, note, createdAt: nowStamp(), status: 'pending' }]
  });
}

export function passRec(albumId: string) {
  const me = state.me;
  commit({ ...state, recs: state.recs.map((r) => (r.to === me && r.albumId === albumId && r.status === 'pending' ? { ...r, status: 'passed' } : r)) });
}

export function markSeen() {
  commit({ ...state, lastSeen: { ...state.lastSeen, [state.me]: nowStamp() } });
}

export const ALBUM_COUNT = CATALOG.length;
