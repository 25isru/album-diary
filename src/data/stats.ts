import { album } from './albums';
import { addDays, YEAR_START } from './dates';
import { genresOf } from './genres';
import { friendOf, isHidden, logsOf, longestStreak, missedDays, streak } from './store';
import type { Album, Log, State, UserId } from './types';

// What there is to say about someone's year. Only things there's enough of are said at all.

export interface Counted<T> {
  name: T;
  n: number;
}

function count<T>(xs: T[]): Counted<T>[] {
  const m = new Map<T, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
}

export interface Facts {
  /** Their logs, oldest first. */
  logs: Log[];
  /** The ones whose ratings can be seen. */
  seen: Log[];
  /** How many different albums, and how many of them have a rating that can be seen. */
  albums: number;
  shown: number;
  run: number;
  longest: number;
  missed: number;
  average: number | null;
  genres: Counted<string>[];
  artists: Counted<string>[];
  // From here on an album logged twice counts once, with its latest rating, as in the library these open.
  /** From the lowest one given up to 5, without gaps. */
  ratings: Counted<number>[];
  /** From the first decade to the last, without gaps. */
  decades: Counted<number>[];
  five: Log[];
  best: Log | null;
  oldest: Log | null;
  newest: Log | null;
  /** The month with the highest average (0 is January). */
  month: { m: number; average: number; logs: Log[] } | null;
  /** The release year with the most albums. */
  year: { year: number; albums: Album[] } | null;
  talked: { log: Log; n: number } | null;
  /** Albums you've both rated, furthest apart first. */
  apart: { a: Album; mine: Log; theirs: Log; diff: number }[];
  same: number;
  both: number;
  hours: number;
  again: number;
}

/** About how long an album is, from how many tracks it has. */
const minutes = (a: Album) => (a.tracks ? Math.min(110, Math.max(6, a.tracks * 3.8)) : 42);

/** Someone's logs, oldest first. The ones from before the year only count until it starts. */
export const counting = (s: State, who: UserId, today: string): Log[] =>
  logsOf(s, who).filter((l) => today < YEAR_START || l.date >= YEAR_START).sort((a, b) => (a.date < b.date ? -1 : 1));

export function factsOf(s: State, who: UserId, today: string): Facts {
  const logs = counting(s, who, today);
  const seen = logs.filter((l) => !isHidden(s, l, s.me));
  const unique = [...new Map(logs.map((l) => [l.albumId, album(l.albumId)])).values()];
  // The latest log of each album.
  const once = [...new Map(logs.map((l) => [l.albumId, l])).values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  const shown = once.filter((l) => !isHidden(s, l, s.me));
  const dated = once.filter((l) => album(l.albumId).year > 0).sort((a, b) => album(a.albumId).year - album(b.albumId).year);

  const ratingN = count(shown.map((l) => l.rating));
  const low = Math.min(...ratingN.map((r) => r.name), 5);
  const ratings = Array.from({ length: Math.round((5 - low) * 2) + 1 }, (_, i) => low + i / 2).map((r) => ({ name: r, n: ratingN.find((x) => x.name === r)?.n ?? 0 }));
  const decadeN = count(dated.map((l) => Math.floor(album(l.albumId).year / 10) * 10));
  const first = Math.min(...decadeN.map((d) => d.name));
  const last = Math.max(...decadeN.map((d) => d.name));
  const decades = decadeN.length ? Array.from({ length: (last - first) / 10 + 1 }, (_, i) => first + i * 10).map((d) => ({ name: d, n: decadeN.find((x) => x.name === d)?.n ?? 0 })) : [];

  const months = Array.from({ length: 12 }, (_, m) => {
    const of = seen.filter((l) => l.date >= YEAR_START && Number(l.date.slice(5, 7)) === m + 1);
    return { m, average: of.reduce((n, l) => n + l.rating, 0) / Math.max(1, of.length), logs: of.sort((a, b) => b.rating - a.rating) };
  }).filter((x) => x.logs.length >= 8);

  const years = count(unique.filter((a) => a.year).map((a) => a.year));
  const commentsOn = count(s.comments.map((c) => c.logId));
  const talked = logs.map((log) => ({ log, n: commentsOn.find((c) => c.name === log.id)?.n ?? 0 })).sort((a, b) => b.n - a.n || (a.log.date < b.log.date ? 1 : -1))[0];

  const latest = (u: UserId) => new Map(s.logs.filter((l) => l.userId === u).sort((a, b) => (a.date < b.date ? -1 : 1)).map((l) => [l.albumId, l]));
  const theirs = latest(friendOf(s.me));
  const pairs = [...latest(s.me).values()].filter((l) => theirs.has(l.albumId)).map((mine) => {
    const other = theirs.get(mine.albumId)!;
    return { a: album(mine.albumId), mine, theirs: other, diff: Math.abs(mine.rating - other.rating) };
  });
  const known = pairs.filter((p) => !isHidden(s, p.theirs, s.me));

  return {
    logs, seen, albums: once.length, shown: shown.length, run: streak(s, who, today), longest: longestStreak(s, who),
    missed: missedDays(s, who, today).filter((d) => today < YEAR_START || d >= YEAR_START).length,
    average: seen.length ? seen.reduce((n, l) => n + l.rating, 0) / seen.length : null,
    genres: count(unique.flatMap((a) => genresOf(a))),
    artists: count(unique.map((a) => a.artist)).filter((x) => x.n > 1),
    ratings, decades,
    five: shown.filter((l) => l.rating === 5).reverse(),
    best: [...seen].sort((a, b) => b.rating - a.rating || (a.date < b.date ? 1 : -1))[0] ?? null,
    oldest: dated[0] ?? null, newest: dated[dated.length - 1] ?? null,
    month: months.length > 1 ? months.reduce((a, b) => (b.average > a.average ? b : a)) : null,
    year: years.length && years[0].n >= 4 ? { year: years[0].name, albums: unique.filter((a) => a.year === years[0].name) } : null,
    talked: talked?.n >= 3 ? talked : null,
    apart: known.filter((p) => p.diff >= 1).sort((a, b) => b.diff - a.diff || (a.mine.date < b.mine.date ? 1 : -1)),
    same: known.filter((p) => !p.diff).length, both: pairs.length,
    hours: Math.round(logs.reduce((n, l) => n + minutes(album(l.albumId)), 0) / 60),
    again: logs.filter((l) => l.relisten).length
  };
}

/** How fresh something is: 1 today, 0 two weeks later. */
export const fresh = (date: string, today: string) => {
  for (let i = 0; i < 14; i += 2) if (date >= addDays(today, -i)) return 1 - i / 14;
  return 0;
};
