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
  return `${toKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

export function dayOfYear(key: string): number {
  const d = parseKey(key);
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.round((d.getTime() - start.getTime()) / 86400000) + 1;
}

/** "Tue 12 Jan" */
export function fmtShort(key: string): string {
  const d = parseKey(key);
  return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
}

/** "Tue 12 January" */
export function fmtMedium(key: string): string {
  const d = parseKey(key);
  return `${WD[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Tuesday 12 January" */
export function fmtLong(key: string): string {
  const d = parseKey(key);
  return `${WD_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function weekdayShort(key: string): string {
  return WD[parseKey(key).getDay()];
}

/** "Today, 08:14" · "Yesterday, 22:40" · "Sun 10 Jan" */
export function fmtWhen(stamp: string, todayKey: string): string {
  const day = stamp.slice(0, 10);
  const time = stamp.slice(11, 16);
  if (day === todayKey) return `Today, ${time}`;
  if (day === addDays(todayKey, -1)) return `Yesterday, ${time}`;
  return fmtShort(day);
}

/** "25 min ago" style for recent things, otherwise fmtWhen. */
export function fmtAgo(stamp: string, now: Date, todayKey: string): string {
  const mins = Math.round((now.getTime() - parseStamp(stamp).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 6 * 60) return `${Math.floor(mins / 60)} h ago`;
  return fmtWhen(stamp, todayKey);
}

export function monthDays(year: number, month: number): string[] {
  const n = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`);
}

/** Monday-first offset of the first day of the month (0..6). */
export function mondayOffset(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}
