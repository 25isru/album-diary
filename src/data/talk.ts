// The conversation: messages, comments on logs and the albums you've sent each other, all in one line.
import { shortTitle } from './titles';
import { knownAlbum } from './albums';
import type { Reaction } from './reactions';
import type { Attach } from './store';
import type { State, UserId } from './types';

export interface Line {
  id: string;
  by: UserId;
  at: string;
  text: string;
  /** What came with it. */
  send?: Attach;
  /** The log it was said about. */
  about?: string;
  re?: string;
  reacts?: Record<UserId, Reaction>;
  edited?: boolean;
}

/** When it was made, to the thousandth: `at` is only to the second. It's in the id (see uid in store.ts). */
const madeAt = (id: string) => parseInt(id.split('-').at(-2) ?? '', 36) || 0;

/** The same message is the same line for as long as nothing about it changes, so it isn't drawn again for every new one. */
const made = new WeakMap<object, Line>();
function lineOf(from: object, make: () => Line): Line {
  const line = made.get(from) ?? make();
  made.set(from, line);
  return line;
}

let last: { of: unknown[]; lines: Line[] } | undefined;
/** Oldest first. `older`: there are messages from before the ones that are here, so nothing from back then shows yet. */
export function timeline(s: State, older: boolean): Line[] {
  const of = [s.messages, s.comments, s.recs, s.logs, older];
  if (last?.of.every((x, i) => x === of[i])) return last.lines;
  const from = older ? s.messages[0]?.createdAt ?? '' : '';
  const logs = new Set(s.logs.map((l) => l.id));
  const lines: Line[] = s.messages.map((m) => lineOf(m, () => ({ id: m.id, by: m.userId, at: m.createdAt, text: m.text, send: m.send, re: m.re, reacts: m.reacts, edited: m.edited })));
  for (const c of s.comments) {
    const about = logs.has(c.logId) ? c.logId : undefined;
    // The log is gone: what was said about it stays, but there's nothing left of the log itself.
    if (c.createdAt < from || (!about && !c.text)) continue;
    if (made.get(c)?.about !== about) made.delete(c);
    lines.push(lineOf(c, () => ({ id: c.id, by: c.userId, at: c.createdAt, text: c.text, send: c.card && about ? { kind: 'log', logId: about } : undefined, about, re: c.re, reacts: c.reacts, edited: c.edited })));
  }
  for (const r of s.recs) if (r.createdAt >= from) lines.push(lineOf(r, () => ({ id: r.id, by: r.from, at: r.createdAt, text: r.note, send: { kind: 'album', albumId: r.albumId }, re: r.re, reacts: r.reacts, edited: r.edited })));
  lines.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : madeAt(a.id) - madeAt(b.id)));
  last = { of, lines };
  return lines;
}

const titleOf = (albumId: string | undefined) => shortTitle((albumId && knownAlbum(albumId)?.title) || 'an album');
/** What it says in a few words: what was written, or else what was sent. */
export function gist(s: State, { text, send }: Pick<Line, 'text' | 'send'>): string {
  if (text) return text.replace(/\s+/g, ' ');
  if (send?.kind === 'song') return send.track;
  if (send?.kind === 'photo') return 'Photo';
  return titleOf(send?.kind === 'album' ? send.albumId : s.logs.find((l) => send?.kind === 'log' && l.id === send.logId)?.albumId);
}

/** Only a few emoji, and nothing else: those are shown large. */
export const onlyEmoji = (text: string): boolean => text.length < 30 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text) && !/[\p{L}\p{N}\p{P}]/u.test(text.replace(/[\u200d\ufe0f\u20e3]/g, ''));
