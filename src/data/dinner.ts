// Fiona's dinner. Nobody feeds her: an album you log is your half of the bowl that day, and one from your friend is the
// other half. Everything about it follows from the logs, so it's the same on both phones and nothing has to be saved.
import { addDays, daysBetween, YEAR_END, YEAR_START } from './dates';
import type { Log } from './types';

export interface Dinner {
  /** The day it's for. */
  date: string;
  /** What's in the bowl today: your album, and your friend's. */
  bowl: [string | null, string | null];
  /** How many days in a row, up to yesterday, she didn't get both halves. */
  hungry: number;
  /** And how many of those nobody logged anything at all. */
  nobody: number;
  /** She left. She comes back once each of you has logged something since. */
  gone: boolean;
}

/** After this many days without a single album. */
export const LEAVES = 3;
/** Before this day of her life she can't walk yet, let alone run away. */
const CRAWLS = 6;

type Meal = Pick<Log, 'userId' | 'date' | 'albumId' | 'createdAt'>;
export interface Eater {
  id: string;
  /** When they joined: before that nothing was expected of them. */
  joined: string;
}

/** `null` while there's no dinner: before the year starts, before there are two of you, and once the year is over. She stays. */
export function dinner(logs: Meal[], me: Eater, friend: Eater, today: string): Dinner | null {
  const from = [YEAR_START, me.joined.slice(0, 10), friend.joined.slice(0, 10)].sort()[2];
  if (today < from || today > YEAR_END) return null;
  const days = new Map<string, [Meal | null, Meal | null]>();
  /** When each album of each of you got to her: when it was logged, or if that was ahead of time, when its day came. */
  const came: [string[], string[]] = [[], []];
  for (const l of logs) {
    if (l.userId !== me.id && l.userId !== friend.id) continue;
    const i = l.userId === me.id ? 0 : 1;
    const day: [Meal | null, Meal | null] = days.get(l.date) ?? [null, null];
    day[i] ??= l;
    days.set(l.date, day);
    if (l.date <= today) came[i].push(l.createdAt > `${l.date}T` ? l.createdAt : `${l.date}T00:00:00`);
  }
  const on = (d: string) => days.get(d) ?? [null, null];

  // Filling in a day makes it as if it had always been there. But that she left, and when, isn't undone by it.
  let gone = '';
  let since = from;
  const back = (after: string) => {
    const first = came.map((t) => t.filter((x) => x >= after).sort()[0]);
    return first[0] && first[1] ? (first[0] > first[1] ? first[0] : first[1]).slice(0, 10) : '';
  };
  for (let d = from; d <= today; d = addDays(d, 1)) {
    if (gone) {
      const home = back(gone);
      if (!home || home > d) continue;
      gone = '';
      since = home;
    }
    const start = `${d}T00:00:00`;
    if (daysBetween(YEAR_START, d) < CRAWLS || daysBetween(since, d) < LEAVES) continue;
    // At midnight, with what was there by then.
    let empty = 0;
    while (empty < LEAVES && !on(addDays(d, -1 - empty)).some((l) => l && l.createdAt < start)) empty++;
    if (empty < LEAVES) continue;
    const home = back(start);
    if (home && home <= d) since = home;
    else gone = start;
  }

  let hungry = 0;
  let nobody = 0;
  for (let d = addDays(today, -1); d >= from && !on(d).every(Boolean); d = addDays(d, -1)) {
    if (hungry === nobody && !on(d).some(Boolean)) nobody++;
    hungry++;
  }
  const bowl = on(today).map((l) => l?.albumId ?? null) as Dinner['bowl'];
  return { date: today, bowl, hungry, nobody, gone: !!gone };
}
