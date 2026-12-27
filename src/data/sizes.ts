import { useSyncExternalStore } from 'react';

// What you pulled to another size, on this device: a phone and a computer have nothing in common there.
// What isn't in here is as it was drawn.
const KEY = 'rotation-sizes';
let all: Record<string, number> = {};
try {
  const was: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  if (was && typeof was === 'object') all = Object.fromEntries(Object.entries(was).filter(([, n]) => Number.isFinite(n)));
} catch { /* storage blocked, or something else is in there */ }

const seen = new Set<() => void>();
const watch = (cb: () => void) => {
  seen.add(cb);
  return () => {
    seen.delete(cb);
  };
};

export const sizeOf = (key: string): number | undefined => all[key];
export const useSizeOf = (key: string): number | undefined => useSyncExternalStore(watch, () => all[key]);
/** `keep`: not while it's still being pulled. Without a size it goes back to how it was drawn. */
export function setSizeOf(key: string, size: number | undefined, keep = true) {
  const { [key]: _, ...rest } = all;
  all = size === undefined ? rest : { ...rest, [key]: size };
  seen.forEach((f) => f());
  if (!keep) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage blocked: next time it's as it was */ }
}
