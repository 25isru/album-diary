// The demo: Rotation as it could look on any day of 2027, with albums from both of you up to then. Settings turns it on,
// and the slider at the bottom moves it through the year. It's made up on this device each time the app opens. Nothing is
// read from Firestore or written to it (but for how the app is used, see usage.ts), so your real logs are untouched, and anything you change in it is gone the next time.
import { addDays, daysBetween, parseKey, toKey, YEAR_END, YEAR_START } from './dates';

const KEY = 'rotation-demo';
const DAY = 'rotation-demo-day';
const START = '2027-06-30';
const saved = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Is the demo on? Set for as long as the page is open: switching starts the app again, so the two never mix. */
export const demo = saved(KEY) === '1';

/** The day it is in the demo. */
let day = saved(DAY) ?? START;
if (toKey(parseKey(day)) !== day || day < YEAR_START || day > YEAR_END) day = START;
export const demoDay = (): string => day;
/** Only the date. What there is on that day comes from store.ts, `moveDemo`. */
export function setDemoDay(key: string) {
  day = key;
  try {
    localStorage.setItem(DAY, key);
  } catch {
    /* then it starts in June again */
  }
}
/** The days of the year as numbers, for the slider. */
export const LAST_DAY = daysBetween(YEAR_START, YEAR_END);
export const dayAt = (n: number): string => addDays(YEAR_START, Math.max(0, Math.min(LAST_DAY, Math.round(n))));
export const dayNumber = (key: string): number => daysBetween(YEAR_START, key);

export function forgetDemo() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(DAY);
  } catch {
    /* storage blocked: it was never on */
  }
}

export function setDemo(on: boolean, open = '#/today') {
  forgetDemo();
  try {
    if (on) localStorage.setItem(KEY, '1');
  } catch {
    return; // storage blocked: there's no way to remember it
  }
  history.replaceState(history.state, '', `${location.pathname}${location.search}${open}`);
  location.reload();
}

/** The time it is in the app: now, or this time of day on the demo's day. */
export function clock(): Date {
  const d = new Date();
  if (demo) {
    const [y, m, n] = day.split('-').map(Number);
    d.setFullYear(y, m - 1, n);
  }
  return d;
}
