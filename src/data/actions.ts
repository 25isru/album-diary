// Album actions shared by the album page, search rows and lists, each with its message.
import { album, shortTitle } from './albums';
import { fmtDay } from './dates';
import { addToLater, deleteLog, dropKept, getState, keepAlbum, laterItem, openSheet, removeFromLater, saveLog, schedule, todayKey, toast, undoPoint } from './store';
import type { Kept, Log } from './types';

/** Saves an album to Listen later, or takes it out again. */
export function toggleLater(albumId: string) {
  const s = getState();
  const undo = undoPoint();
  if (laterItem(s, s.me, albumId)) {
    removeFromLater(albumId);
    toast(`Removed ${shortTitle(album(albumId).title)}`, undo);
  } else {
    const pick = s.recs.some((r) => r.from !== s.me && r.albumId === albumId && r.status === 'pending');
    addToLater(albumId, pick ? 'rec' : 'self');
    toast('In Listen later', { label: 'Pick a day', run: () => pickDay(albumId) });
  }
}

/** The day this album is planned for, if it's today or later. */
export function scheduledFor(albumId: string): string | null {
  const s = getState();
  const d = laterItem(s, s.me, albumId)?.scheduledFor;
  return d && d >= todayKey() ? d : null;
}

/** "today" or "3 July". */
export const dayName = (key: string) => (key === todayKey() ? 'today' : fmtDay(key));

export function saveForDay(albumId: string, day: string) {
  const undo = undoPoint();
  schedule(albumId, day);
  toast(`Saved for ${dayName(day)}`, undo);
}

export function pickDay(albumId: string) {
  openSheet({ kind: 'date', title: 'Which day?', mode: 'future', albumId, selected: scheduledFor(albumId) ?? undefined, onPick: (key) => saveForDay(albumId, key) });
}

/** One from the reserve, on the day it's needed. */
export function logKept(k: Kept, day: string) {
  const undo = undoPoint();
  const { albumId, rating, review, favTrack, relisten, mood } = k;
  saveLog({ albumId, date: day, rating, review, favTrack, relisten, mood });
  toast(day === todayKey() ? `Logged ${shortTitle(album(albumId).title)}` : `Logged for ${fmtDay(day)}`, undo);
}
/** One that's rated for a day to come goes in reserve. `back`: and that one from the reserve gets its day. */
export function holdLog(log: Log, back?: Kept) {
  keepAlbum(log, undefined, log.heard ? `${log.heard}T12:00:00` : log.createdAt);
  deleteLog(log.id);
  if (back) saveLog({ albumId: back.albumId, date: log.date, rating: back.rating, review: back.review, favTrack: back.favTrack, relisten: back.relisten, mood: back.mood });
}
/** Out of the reserve, without a day. */
export function removeKept(k: Kept) {
  const undo = undoPoint();
  dropKept(k.id);
  toast(`Removed ${shortTitle(album(k.albumId).title)}`, undo);
}

/** Take an album off its day. It stays in Listen later, with no day. */
export function removeFromDay(albumId: string) {
  const s = getState();
  const d = laterItem(s, s.me, albumId)?.scheduledFor;
  if (!d) return;
  const undo = undoPoint();
  schedule(albumId, null);
  toast(d === todayKey() ? `Removed ${shortTitle(album(albumId).title)}` : `No longer on ${fmtDay(d)}`, undo);
}
