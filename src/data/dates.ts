// Dates are handled as local "YYYY-MM-DD" keys and local ISO-like stamps
// ("YYYY-MM-DDTHH:MM"), since both users are in the same time zone.

export const YEAR = 2027;
export const YEAR_START = `${YEAR}-01-01`;
export const YEAR_END = `${YEAR}-12-31`;

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = MONTHS.map((m) => m.slice(0, 3));

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toStamp(d: Date): string {
  return `${toKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function parseStamp(stamp: string): Date {
  const d = parseKey(stamp);
  const t = stamp.slice(11, 16);
  if (t) {
    const [h, mi] = t.split(':').map(Number);
    d.setHours(h, mi);
  }
  return d;
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Whole days from a to b (b later = positive). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
}

export function dayOfYear(key: string): number {
  const d = parseKey(key);
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.round((d.getTime() - start.getTime()) / 86400000) + 1;
}

/** "Tue 12 January" */
export function fmtShort(key: string): string {
  const d = parseKey(key);
  return `${WD[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "12 Jan" */
export function fmtTiny(key: string): string {
  const d = parseKey(key);
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/** "12 January" */
export function fmtDay(key: string): string {
  const d = parseKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Tuesday 12 January" */
export function fmtLong(key: string): string {
  const d = parseKey(key);
  return `${WD_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function weekdayShort(key: string): string {
  return WD[parseKey(key).getDay()];
}

export const weekdayLong = (key: string): string => WD_LONG[parseKey(key).getDay()];

/** "yesterday", "Monday" for the past week, otherwise "12 January". Capital only where it's a name. */
export function relDay(key: string, todayKey: string): string {
  const ago = daysBetween(key, todayKey);
  return ago === 0 ? 'today' : ago === 1 ? 'yesterday' : ago > 1 && ago < 7 ? weekdayLong(key) : fmtDay(key);
}

/** When something was logged, and the day it's for if that's another one: "today, 21:51", "yesterday, for 28 June". */
export function logWhen(createdAt: string, date: string, todayKey: string): string {
  const day = createdAt.slice(0, 10);
  return `${relDay(day, todayKey)}, ${day === date ? createdAt.slice(11, 16) : `for ${relDay(date, todayKey)}`}`;
}

/** For notifications: "21:51" today, then "Yesterday", "Monday", "12 January". */
export function sinceWhen(stamp: string, todayKey: string): string {
  const day = stamp.slice(0, 10);
  if (day === todayKey) return stamp.slice(11, 16);
  const s = relDay(day, todayKey);
  return s[0].toUpperCase() + s.slice(1);
}

export function monthDays(year: number, month: number): string[] {
  const n = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`);
}

/** Monday-first offset of the first day of the month (0..6). */
export function mondayOffset(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}
