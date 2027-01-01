import { useEffect, useRef } from 'react';
import { usePanel } from '../data/inPanel';

/** Messages takes a cover you let go on it, and Listen later puts it where you let go (they say so themselves). */
export interface Takes {
  /** It's over this now. Says whether it can be let go here. */
  over: (albumId: string, x: number, y: number) => boolean;
  out: () => void;
  /** Where the cover goes, if it isn't the one that takes it from here. */
  take: (albumId: string, ghost: HTMLElement) => void;
}
export const takers = new Map<number, Takes>();
/** From a page in a panel: covers from elsewhere can be let go here. */
export function useTakes(takes: Takes) {
  const p = usePanel();
  const now = useRef(takes);
  now.current = takes;
  useEffect(() => {
    if (!p) return;
    takers.set(p.id, { over: (a, x, y) => now.current.over(a, x, y), out: () => now.current.out(), take: (a, g) => now.current.take(a, g) });
    return () => void takers.delete(p.id);
  }, [p?.id]);
}
