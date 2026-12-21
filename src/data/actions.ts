// Album actions shared by the album popup, search rows and lists, each with its toast.
import { album } from './catalog';
import { fmtShort } from './dates';
import { addToLater, getState, laterItem, openSheet, removeFromLater, schedule, todayKey, toast, undoPoint } from './store';

export function toggleLater(albumId: string) {
  const s = getState();
  const undo = undoPoint();
  if (laterItem(s, s.me, albumId)) {
    removeFromLater(albumId);
    toast(`Removed ${album(albumId).title}`, undo);
  } else {
    const pick = s.recs.some((r) => r.to === s.me && r.albumId === albumId && r.status === 'pending');
    addToLater(albumId, pick ? 'rec' : 'self');
    toast(`Added ${album(albumId).title} to Listen later`, undo);
  }
}

/** The day this album is scheduled for, if it's today or later. */
export function scheduledFor(albumId: string): string | null {
  const s = getState();
  const d = laterItem(s, s.me, albumId)?.scheduledFor;
  return d && d >= todayKey() ? d : null;
}

export function pickDay(albumId: string) {
  const a = album(albumId);
  openSheet({
    kind: 'date', title: 'Pick a day', mode: 'future', albumId, selected: scheduledFor(albumId) ?? undefined,
    onPick: (key) => {
      const undo = undoPoint();
      schedule(albumId, key);
      toast(key === todayKey() ? `${a.title} is today’s album` : `${a.title} scheduled for ${fmtShort(key)}`, undo);
    }
  });
}

export function unschedule(albumId: string) {
  const undo = undoPoint();
  schedule(albumId, null);
  toast(`${album(albumId).title} unscheduled`, undo);
}
