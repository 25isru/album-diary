import { useSyncExternalStore } from 'react';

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
export const useCat = () => useSyncExternalStore((l) => {
  listeners.add(l);
  return () => listeners.delete(l);
}, () => on);
