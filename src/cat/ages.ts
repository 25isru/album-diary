import { GROWN, type Build } from './draw';

// How she grows up. She was born on 1 January 2027, and is as old as the year. Until then she's the cat she'll be in July.

const WHAT = ['size', 'head', 'ear', 'eye', 'len', 'leg', 'body', 'limb', 'foot', 'tail', 'bush', 'ruff', 'open'] as const;
/** The day of the year, and what she's like then. A kitten changes by the week, a cat by the season: close together first, further and further apart after. */
const AGES: [number, ...number[]][] = [
  // day  size  head  ear   eye   len   leg   body  limb  foot  tail  bush  ruff  open
  [0,     0.49, 1.5,  0.2,  0.96, 0.66, 0.2,  0.88, 0.96, 0.78, 0.24, 0.74, 0,    0],
  [4,     0.52, 1.49, 0.24, 1,    0.67, 0.25, 0.87, 0.95, 0.8,  0.27, 0.75, 0,    0],
  [9,     0.56, 1.47, 0.34, 1.08, 0.68, 0.33, 0.86, 0.94, 0.85, 0.31, 0.76, 0,    1],
  [24,    0.64, 1.4,  0.56, 1.12, 0.72, 0.52, 0.84, 0.91, 0.96, 0.42, 0.78, 0,    1],
  [45,    0.73, 1.28, 0.8,  1.1,  0.79, 0.76, 0.84, 0.87, 1.07, 0.59, 0.8,  0,    1],
  [73,    0.81, 1.14, 1,    1.06, 0.87, 1.06, 0.84, 0.82, 1.13, 0.83, 0.82, 0,    1],
  [105,   0.88, 1.04, 1.14, 1.03, 0.93, 1.3,  0.83, 0.79, 1.15, 1.09, 0.84, 0,    1],
  [150,   0.95, 1,    1.1,  1.01, 0.97, 1.2,  0.88, 0.87, 1.08, 1.1,  0.9,  0,    1],
  [196,   1,    1,    1.02, 1,    1,    1.03, 0.99, 1,    1,    1,    1.02, 0,    1],
  [245,   1.04, 1.01, 0.98, 0.99, 1.02, 1,    1.05, 1.04, 1.03, 1.03, 1.18, 0.2,  1],
  [291,   1.09, 1.02, 0.95, 0.98, 1.04, 0.98, 1.13, 1.09, 1.06, 1.07, 1.42, 0.55, 1],
  [364,   1.16, 1.03, 0.92, 0.97, 1.08, 0.96, 1.22, 1.16, 1.1,  1.12, 1.75, 1,    1]
];
const LAST = AGES[AGES.length - 1][0];
/** How fast something changes at each of those days, so that it never stops or jumps there, and never goes too far. */
const SPEED = WHAT.map((_, q) => {
  const d = AGES.slice(1).map((b, i) => (b[q + 1] - AGES[i][q + 1]) / (b[0] - AGES[i][0]));
  return AGES.map((_, i) => {
    if (!i || i === AGES.length - 1) return d[Math.min(i, d.length - 1)];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
});

/** Not born yet. */
export const BEFORE = -1;
export const BORN = '2027-01-01';
const UTC = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
/** How many days old she is on this date. After the year she stays as she is. */
export function ageOn(key: string): number {
  const day = Math.round((UTC(key) - UTC(BORN)) / 864e5);
  return day < 0 ? BEFORE : Math.min(LAST, day);
}

export function buildAt(day: number): Build {
  if (day < 0) return GROWN;
  const i = Math.min(AGES.length - 2, AGES.filter((a) => a[0] <= day).length - 1);
  const long = AGES[i + 1][0] - AGES[i][0];
  const k = Math.min(1, (day - AGES[i][0]) / long);
  // A ring for every season that's over, and the last one before Christmas.
  const out: Build = { ...GROWN, torn: day >= 182, rings: day >= 350 ? 4 : [90, 181, 273].filter((d) => day >= d).length };
  WHAT.forEach((w, q) => {
    const a = AGES[i][q + 1];
    const b = AGES[i + 1][q + 1];
    out[w] = a + (b - a) * k * k * (3 - 2 * k) + long * k * (1 - k) * (SPEED[q][i] * (1 - k) - SPEED[q][i + 1] * k);
  });
  return out;
}

/** The days when something changes about what she can do: she sees, she walks without falling over, she jumps like a cat, her legs fit her. */
export const SEES = 6;
export const WALKS = 40;
export const JUMPS = 73;
export const FITS = 160;
