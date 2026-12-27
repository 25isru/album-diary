import { useState, type ReactNode } from 'react';
import { setSizeOf, useSizeOf } from '../data/sizes';

/**
 * The line between two parts of the app: pull it. Twice on it, and it's as it was drawn.
 * `size`: how wide the part is that it belongs to, on its left, or on its `right`.
 */
export function Edge({ size, range: [least, most], right, label, at, className = '', onPull, onReset }: {
  size: number; range: [number, number]; right?: boolean; label: string; at?: number; className?: string; onPull: (px: number, done: boolean) => void; onReset: () => void;
}) {
  const [on, setOn] = useState(false);
  const fit = (px: number) => Math.round(Math.min(most, Math.max(least, px)));
  const grab = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    const root = document.documentElement;
    const start = e.clientX;
    let x = start;
    let raf = 0;
    const now = () => fit(size + (right ? start - x : x - start));
    el.setPointerCapture(e.pointerId);
    root.classList.add('is-sizing');
    setOn(true);
    const move = (m: PointerEvent) => {
      x = m.clientX;
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        onPull(now(), false);
      });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', move);
      root.classList.remove('is-sizing');
      setOn(false);
      if (x !== start) onPull(now(), true);
    }, { once: true });
  };
  return <div className={`edge ${className}${on ? ' on' : ''}`} style={at === undefined ? undefined : { left: at }} role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={Math.round(size)} aria-valuemin={least} aria-valuemax={most} tabIndex={0}
    onPointerDown={grab} onDoubleClick={onReset} onKeyDown={(e) => {
      const by = right ? -24 : 24;
      const to = { ArrowLeft: size - by, ArrowRight: size + by, Home: least, End: most }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      onPull(fit(to), true);
    }} />;
}

/** Whoever goes by the window hears that the page is divided another way: the cat may be standing there. */
const moved = () => window.dispatchEvent(new Event('resize'));

/**
 * A page `w` wide in two parts: how wide the left one is, and the line between them. Every page with the same `key` is
 * divided the same way. `drawn`: how wide it is before you pull it, or else half. `least`: what each side needs.
 */
export function useSplit(key: string, w: number, label: string, least: [number, number] = [380, 380], drawn = Math.floor(w / 2)): [left: number, line: ReactNode] {
  const share = useSizeOf(key);
  const [from, to] = [least[0], w - least[1]];
  // Too narrow for a choice.
  if (to < from + 40) return [drawn, null];
  const left = share === undefined ? drawn : Math.round(Math.min(to, Math.max(from, w * share)));
  const pull = (px: number, done: boolean) => {
    setSizeOf(key, px / w, done);
    moved();
  };
  return [left, <Edge key="line" size={left} at={left} range={[from, to]} label={label} onPull={pull} onReset={() => { setSizeOf(key, undefined); moved(); }} />];
}
