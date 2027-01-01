import { useSyncExternalStore } from 'react';

// What you pulled to another size, on this device: a phone and a computer have nothing in common there.
// What isn't in here is as it was drawn. Every pull can be taken back with Ctrl+Z, and done again with Ctrl+Y.
const KEY = 'rotation-sizes';
let all: Record<string, number> = {};
try {
  const was: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  if (was && typeof was === 'object') all = Object.fromEntries(Object.entries(was).filter(([, n]) => Number.isFinite(n)));
} catch { /* storage blocked, or something else is in there */ }

const seen = new Map<string, Set<() => void>>();
const ways = new Map<string, (cb: () => void) => () => void>();
const watch = (key: string) => {
  let way = ways.get(key);
  if (!way) {
    const on = new Set<() => void>();
    seen.set(key, on);
    ways.set(key, (way = (cb) => {
      on.add(cb);
      return () => void on.delete(cb);
    }));
  }
  return way;
};
const put = (key: string, size: number | undefined) => {
  const { [key]: _, ...rest } = all;
  all = size === undefined ? rest : { ...rest, [key]: size };
  seen.get(key)?.forEach((f) => f());
};
/** What it was before the one that's going on now, as it's kept. */
let kept = all;
const keep = () => {
  kept = all;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage blocked: next time it's as it was */ }
};

export const sizeOf = (key: string): number | undefined => all[key];
export const useSizeOf = (key: string): number | undefined => useSyncExternalStore(watch(key), () => all[key]);
/** `done`: not while it's still being pulled. Without a size it goes back to how it was drawn. `quiet`: nothing to take back. */
export function setSizeOf(key: string, size: number | undefined, done: boolean | 'quiet' = true) {
  arrive();
  const was = kept[key];
  // Back to how it was drawn, it goes there.
  if (size === undefined && done === true && all[key] !== undefined) glide(key, undefined);
  else put(key, size);
  if (!done) return;
  if (done !== 'quiet' && was !== size) {
    const last = past.at(-1);
    // A slider, or an arrow key held down: one go.
    if (last?.key === key && Date.now() - last.at < 700) Object.assign(last, { now: size, at: Date.now() });
    else past.push({ key, was, now: size, at: Date.now() });
    if (past.length > 200) past.shift();
    ahead.length = 0;
  }
  if (size !== undefined) keep();
}

interface Step { key: string; was?: number; now?: number; at: number; /** Something else than a size: it does this itself. */ go?: (back: boolean) => void }
const past: Step[] = [];
const ahead: Step[] = [];
/** Is it on the screen? What's on a tab behind this one, or in a popup that's closed, isn't taken back where you can't see it. */
let here = (key: string) => !!seen.get(key)?.size;
/** The menu and Messages say so themselves. */
export const alsoHere = (f: (key: string) => boolean) => {
  const was = here;
  here = (key) => was(key) || f(key);
};
/** When the last one was that can be taken back. */
export const lastStep = () => past[newest(past)]?.at ?? 0;
const newest = (list: Step[]) => {
  let i = list.length - 1;
  while (i >= 0 && !here(list[i].key)) i--;
  return i;
};
/** Takes the last one back, or does it again. */
export function step(back: boolean): boolean {
  const list = back ? past : ahead;
  const i = newest(list);
  if (i < 0) return false;
  const [s] = list.splice(i, 1);
  (back ? ahead : past).push(s);
  if (s.go) s.go(back);
  else glide(s.key, back ? s.was : s.now);
  return true;
}
/** Something else that can be taken back the same way, done just now. */
export function didStep(key: string, go: (back: boolean) => void) {
  past.push({ key, at: Date.now(), go });
  if (past.length > 200) past.shift();
  ahead.length = 0;
}

// How large it is when you haven't pulled it, as whoever draws it says: it can only go back there if it knows where that is.
const drawn: Record<string, number> = {};
export const drawnAs = (key: string, size: number) => {
  drawn[key] = size;
};
const told = new Set<() => void>();
/** While something goes back by itself. */
export const onStep = (f: () => void) => void told.add(f);

let going = 0;
/** If something else comes in between, it's there at once. */
let arrive = () => {};
function glide(key: string, to: number | undefined) {
  arrive();
  const from = all[key] ?? drawn[key];
  const end = to ?? drawn[key];
  const there = () => {
    cancelAnimationFrame(going);
    arrive = () => {};
    put(key, to);
    keep();
    told.forEach((f) => f());
  };
  // The menu finds its own way (media.ts), and covers next to each other can only be counted.
  if (drawn[key] === undefined || from === undefined || end === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return there();
  arrive = there;
  const start = performance.now();
  const on = (t: number) => {
    const k = Math.min(1, Math.max(0, t - start) / 220);
    if (k === 1) return there();
    put(key, from + (end - from) * (1 - (1 - k) ** 3));
    told.forEach((f) => f());
    going = requestAnimationFrame(on);
  };
  going = requestAnimationFrame(on);
}
