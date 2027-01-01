import { useSyncExternalStore } from 'react';
import { demo } from './demo';
import { nowStamp } from './store';
import type { Mood } from './types';

// What you were writing when you went on to something else. Only on this device, one for each album, until it's logged.

export interface Unfinished { albumId: string; /** It's a log you were changing. */ editId?: string; rating: number; review: string; fav: string; mood: Mood[]; relisten: boolean; day: string | null; at: string }

const KEY = demo ? 'rotation-demo-drafts' : 'rotation-drafts';
const first = (): Unfinished[] => {
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(was) ? was : [];
  } catch {
    return [];
  }
};
let all = first();
const told = new Set<() => void>();
function set(to: Unfinished[]) {
  all = to;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage blocked: it's kept until you close the app */ }
  told.forEach((f) => f());
}
const same = (x: Unfinished, albumId: string, editId?: string) => (editId ? x.editId === editId : !x.editId && x.albumId === albumId);

export const unfinished = (albumId: string, editId?: string) => all.find((x) => same(x, albumId, editId));
/** The last one first. */
export const keepUnfinished = (x: Omit<Unfinished, 'at'>) => set([{ ...x, at: nowStamp() }, ...all.filter((y) => !same(y, x.albumId, x.editId))].slice(0, 12));
export const dropUnfinished = (albumId: string, editId?: string) => { if (unfinished(albumId, editId)) set(all.filter((x) => !same(x, albumId, editId))); };
export const useUnfinished = (): Unfinished[] => useSyncExternalStore((f) => {
  told.add(f);
  return () => void told.delete(f);
}, () => all);
