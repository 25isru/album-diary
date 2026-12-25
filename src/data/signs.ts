import type { Sign, State } from './types';
import { PER_SIGN, type Hoard } from './unlocks';

// Signs: every seven dinners in a row, each of you gets one. You write on it, Fiona takes it to the other phone, holds it
// up there, and then it's on the wall for good. One you don't use stays yours.

/** This much fits on a piece of cardboard. */
export const LONGEST = 60;

/** How many you have left. */
export const signsLeft = (s: State, h: Hoard): number => Math.max(0, h.signs - s.signs.filter((x) => x.userId === s.me).length);
/** How many more dinners in a row until the next one. */
export const untilSign = (h: Hoard): number => PER_SIGN - (h.run % PER_SIGN);
const byAge = (a: Sign, b: Sign) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);
/** What Fiona still has for you, the oldest first. */
export const forYou = (s: State): Sign[] => s.signs.filter((x) => x.userId !== s.me && !x.seen && !x.down).sort(byAge);
/** Everything on the wall, the latest first. */
export const onWall = (s: State): Sign[] => s.signs.filter((x) => !x.down).sort((a, b) => byAge(b, a));
