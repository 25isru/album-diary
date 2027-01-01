// What's new to you: your friend's logs and likes under the bell, and what they said in Messages. Shared with the Cloud
// Functions, so the number on the app's icon is the same whether the app or a push sets it.
import type { Notification, State, UserId } from './types';

/** What's under the bell, newest first. */
export function inbox(s: Pick<State, 'logs'>, me: UserId, friend: UserId): Notification[] {
  const out: Notification[] = [];
  for (const l of s.logs) {
    if (l.userId === friend) out.push({ id: `n-${l.id}`, kind: 'log', at: l.createdAt, albumId: l.albumId, logId: l.id });
    if (l.userId === me) for (const lk of l.likes) if (lk.userId === friend) out.push({ id: `n-like-${l.id}`, kind: 'like', at: lk.at, albumId: l.albumId, logId: l.id });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** It came after you last closed the bell, and you haven't been where it leads either (`read`). */
export const isNew = (n: Notification, seen = '', read: string[] = []): boolean => n.at > seen && !read.includes(n.id);
export const newer = (list: Notification[], seen?: string, read?: string[]): number => list.filter((n) => isNew(n, seen, read)).length;

/** Something they said, by the name it has in `read`, and what it's about. */
export interface Said {
  id: string;
  at: string;
  /** The log or the album whose page also shows it. */
  on?: string;
}
/** What they've said since you last read Messages (`seen`), and that you haven't come across elsewhere (`read`). */
export function unheard(s: Pick<State, 'messages' | 'comments' | 'recs'>, me: UserId, seen = '', read: string[] = []): Said[] {
  const all: Said[] = [
    ...s.messages.filter((m) => m.userId !== me).map((m) => ({ id: `n-${m.id}`, at: m.createdAt })),
    ...s.comments.filter((c) => c.userId !== me).map((c) => ({ id: `n-${c.id}`, at: c.createdAt, on: c.logId })),
    // One you've saved, heard or passed on you've come across.
    ...s.recs.filter((r) => r.from !== me && r.status === 'pending').map((r) => ({ id: `n-${r.id}`, at: r.createdAt, on: r.albumId }))
  ];
  return all.filter((x) => x.at > seen && !read.includes(x.id));
}

/** When something was said, to the thousandth: `at` is only to the second. It's in the id (see uid in store.ts). */
export const madeAt = (id: string) => parseInt(id.split('-').at(-2) ?? '', 36) || 0;
