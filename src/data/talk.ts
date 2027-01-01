// The conversation: messages, comments on logs and the albums you've sent each other, all in one line.
import { shortTitle } from './titles';
import { knownAlbum } from './albums';
import { madeAt } from './inbox';
import type { Reaction } from './reactions';
import { stickerSays } from './stickers';
import type { Attach } from './store';
import type { State, Stuck, UserId } from './types';

export interface Line {
  id: string;
  by: UserId;
  at: string;
  text: string;
  /** What came with it. */
  send?: Attach | Stuck;
  /** The log it was said about. */
  about?: string;
  re?: string;
  reacts?: Record<UserId, Reaction>;
  edited?: boolean;
}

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

export const titleOf = (albumId: string | undefined) => shortTitle((albumId && knownAlbum(albumId)?.title) || 'an album');
/** The album a message is about, or came with. */
export const albumOf = (s: State, l: Line): string | undefined => (l.send && 'albumId' in l.send ? l.send.albumId : s.logs.find((x) => x.id === l.about)?.albumId);

/** What you two had to do with last, the newest first: what you logged, and what you talked about. */
export function lastAlbums(s: State): string[] {
  const logs = new Map(s.logs.map((l) => [l.id, l.albumId]));
  const at: [string, string | undefined][] = [
    ...s.logs.map((l): [string, string] => [l.createdAt, l.albumId]), ...s.recs.map((r): [string, string] => [r.createdAt, r.albumId]),
    ...s.comments.map((c): [string, string | undefined] => [c.createdAt, logs.get(c.logId)]),
    ...s.messages.map((m): [string, string | undefined] => [m.createdAt, m.send && 'albumId' in m.send ? m.send.albumId : undefined])
  ];
  return [...new Set(at.filter((x): x is [string, string] => !!x[1]).sort((a, b) => (a[0] < b[0] ? 1 : -1)).map((x) => x[1]))];
}

/** What it says in a few words: what was written, or else what was sent. */
export function gist(s: State, { text, send }: Pick<Line, 'text' | 'send'>): string {
  if (text) return text.replace(/\s+/g, ' ');
  if (send?.kind === 'song') return send.track;
  if (send?.kind === 'photo') return 'Photo';
  if (send?.kind === 'sticker') return stickerSays(send.name, titleOf(send.albumId));
  return titleOf(send?.kind === 'album' ? send.albumId : s.logs.find((l) => send?.kind === 'log' && l.id === send.logId)?.albumId);
}

/** Only a few emoji, and nothing else: those are shown large. */
export const onlyEmoji = (text: string): boolean => text.length < 30 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text) && !/[\p{L}\p{N}\p{P}]/u.test(text.replace(/[\u200d\ufe0f\u20e3]/g, ''));
