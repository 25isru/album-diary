// What's under the bell: everything your friend did that concerns you, newest first. Shared with the Cloud
// Functions, so the number on the app's icon is the same whether the app or a push sets it.
import type { Notification, State, UserId } from './types';

export function inbox(s: Pick<State, 'logs' | 'comments' | 'recs'>, me: UserId, friend: UserId): Notification[] {
  const out: Notification[] = [];
  for (const r of s.recs) if (r.from !== me) out.push({ id: `n-${r.id}`, kind: 'rec', at: r.createdAt, albumId: r.albumId, recId: r.id, text: r.note, done: !!r.status && r.status !== 'pending' });
  for (const l of s.logs) {
    if (l.userId === friend) out.push({ id: `n-${l.id}`, kind: 'log', at: l.createdAt, albumId: l.albumId, logId: l.id });
    if (l.userId === me) for (const lk of l.likes) if (lk.userId === friend) out.push({ id: `n-like-${l.id}`, kind: 'like', at: lk.at, albumId: l.albumId, logId: l.id });
  }
  for (const c of s.comments) {
    if (c.userId !== friend) continue;
    // On your logs, and on their own: there it's an answer to you.
    const l = s.logs.find((x) => x.id === c.logId);
    if (l) out.push({ id: `n-${c.id}`, kind: 'comment', at: c.createdAt, albumId: l.albumId, logId: l.id, text: c.text });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** It came after you last closed the bell, and you haven't been where it leads either (`read`), or dealt with it. */
export const isNew = (n: Notification, seen = '', read: string[] = []): boolean => n.at > seen && !n.done && !read.includes(n.id);
export const newer = (list: Notification[], seen?: string, read?: string[]): number => list.filter((n) => isNew(n, seen, read)).length;
