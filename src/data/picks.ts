import { relDay } from './dates';
import type { Log, Rec, State } from './types';

// Albums one of you sent the other, and what came of them. The server uses this too.

/** The pick a log came from: sent to whoever logged it, before they did. The latest, if there were more. */
export function pickOf(s: Pick<State, 'recs'>, log: Pick<Log, 'userId' | 'albumId' | 'createdAt'>): Rec | undefined {
  let last: Rec | undefined;
  for (const r of s.recs) if (r.from !== log.userId && r.albumId === log.albumId && r.createdAt <= log.createdAt && !(last && last.createdAt >= r.createdAt)) last = r;
  return last;
}

/** What someone picked that the other has listened to since, newest first, and how many they picked in all. */
export function heardPicks(s: State, from: string): { all: number; heard: Log[] } {
  const mine = s.recs.filter((r) => r.from === from);
  const heard = s.logs.filter((l) => l.userId !== from && pickOf(s, l)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { all: new Set(mine.map((r) => r.albumId)).size, heard: heard.filter((l, i) => heard.findIndex((x) => x.albumId === l.albumId) === i) };
}

/** "today", or "for 28 June" if it was logged on another day. The time makes room for whose pick it was. */
export const pickedWhen = (log: Log, today: string) => (log.createdAt.slice(0, 10) === log.date ? '' : 'for ') + relDay(log.date, today);
