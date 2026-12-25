import { useSyncExternalStore } from 'react';
import type { Mood } from './types';

// Whether the cat may be in the app. Kept on this device.

const KEY = 'rotation-cat';
let on = true;
try {
  on = localStorage.getItem(KEY) !== '0';
} catch { /* it stays */ }
const listeners = new Set<() => void>();

export function setCat(yes: boolean) {
  on = yes;
  try {
    localStorage.setItem(KEY, yes ? '1' : '0');
  } catch { /* until you close the app */ }
  listeners.forEach((l) => l());
}
// You just said how an album felt. She does it.
let feel: ((mood: Mood[]) => void) | null = null;
export const onFelt = (f: typeof feel) => { feel = f; };
export const felt = (mood: Mood[]) => feel?.(mood);

export const useCat = () => useSyncExternalStore((l) => {
  listeners.add(l);
  return () => listeners.delete(l);
}, () => on);
