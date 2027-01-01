import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Breakpoint } from '../data/media';
import { drawnAs, setSizeOf, useSizeOf } from '../data/sizes';
import { RESERVED } from '../data/store';
import type { Album } from '../data/types';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { openAlbum } from './Log';
import { calm, EASE, useLeaving } from './moves';

export interface Grid {
  n: number;
  pad: number;
  gap: number;
  cell: number;
}
/** How many covers go in a row, and how wide each one is. */
export function coverGrid(bp: Breakpoint, w: number, size = 108, across = 4): Grid {
  const pad = bp === 'phone' ? 16 : bp === 'desktop' ? 28 : 24;
  const gap = bp === 'phone' ? 7 : 8;
  const n = bp === 'phone' ? across : Math.max(2, Math.round((w - pad * 2 + gap) / (size + gap)));
  return { n, pad, gap, cell: (w - pad * 2 - gap * (n - 1)) / n };
}

// Wherever there are many, you decide how large they are: with the slider, or with two fingers. On a phone that's how many go
// next to each other, on anything larger how much larger or smaller they are than drawn.
const [LEAST, MOST] = [0.55, 2.6];
const ACROSS = 4;
drawnAs('covers', 1);
const fit = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));
/** The same, as large as you've set them. */
export function useCoverGrid(bp: Breakpoint, w: number, size = 108): Grid {
  const by = useSizeOf('covers') ?? 1;
  const across = useSizeOf('across') ?? ACROSS;
  return coverGrid(bp, w, size * by, across);
}

/** Smaller or larger covers: a button, and the slider comes out of it. Twice on that, and they're as drawn. */
export function CoverSize() {
  const by = useSizeOf('covers') ?? 1;
  const span = Math.log(MOST / LEAST);
  const [open, setOpen] = useState(false);
  const { it, leaving } = useLeaving(open, 160);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const on = new AbortController();
    window.addEventListener('pointerdown', (e) => !box.current?.contains(e.target as Node) && setOpen(false), { signal: on.signal, capture: true });
    window.addEventListener('hashchange', () => setOpen(false), { signal: on.signal });
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // or Messages closes as well
      setOpen(false);
    }, { signal: on.signal, capture: true });
    return () => on.abort();
  }, [open]);
  return (
    <div ref={box} className={`cover-size${open ? ' open' : ''}`}>
      {it && <input className={leaving ? 'leaving' : undefined} type="range" min={0} max={100} value={Math.round(Math.log(by / LEAST) / span * 100)} aria-label="How large the covers are" autoFocus
        onChange={(e) => setSizeOf('covers', LEAST * Math.exp(Number(e.target.value) / 100 * span))} onDoubleClick={() => setSizeOf('covers', undefined)} />}
      <button type="button" className="ib" aria-label="Cover size" title="Cover size" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="size" size={24} stroke={2} /></button>
    </div>
  );
}

/** Two fingers apart make them larger, together smaller. */
function usePinch(box: RefObject<HTMLElement | null>, { n }: Grid, phone: boolean) {
  const live = useRef({ n, by: 1, phone });
  const by = useSizeOf('covers') ?? 1;
  live.current = { n, by, phone };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let from: { apart: number; n: number; by: number } | null = null;
    const apart = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const down = (e: TouchEvent) => {
      from = e.touches.length === 2 ? { apart: Math.max(40, apart(e)), n: live.current.n, by: live.current.by } : null;
    };
    const move = (e: TouchEvent) => {
      if (!from || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const much = apart(e) / from.apart;
      if (live.current.phone) {
        const to = fit(Math.round(from.n / much), 2, 6);
        if (to !== live.current.n) setSizeOf('across', to === ACROSS ? undefined : to);
      } else setSizeOf('covers', fit(from.by * much, LEAST, MOST), false);
    };
    const up = () => {
      if (from && !live.current.phone) setSizeOf('covers', live.current.by);
      from = null;
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [box]);
}

/**
 * When more or fewer of them fit in a row, all the covers go to their new place instead of being there at once.
 * Where each one was follows from how many there were in a row: asking the browser would be too late.
 */
export function CoverGrid({ grid, rowGap = grid.gap, children }: { grid: Grid; rowGap?: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<{ n: number; step: number; row: number; cell: number } | null>(null);
  const on = useRef(new Map<Element, Animation>());
  usePinch(box, grid, grid.pad === 16);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el?.getClientRects().length || el.children.length <= grid.n) {
      was.current = null;
      return;
    }
    const all = el.children as HTMLCollectionOf<HTMLElement>;
    const now = { n: grid.n, step: grid.cell + grid.gap, row: all[grid.n].offsetTop - all[0].offsetTop, cell: grid.cell };
    const old = was.current;
    was.current = now;
    if (!old || old.n === now.n || calm()) return;
    const top = el.getBoundingClientRect().top;
    /** Which ones are on the screen, when there are `g.n` in a row. */
    const seen = (g: typeof now): [number, number] => [Math.max(0, Math.floor(-top / g.row) - 1) * g.n, (Math.ceil((window.innerHeight - top) / g.row) + 1) * g.n];
    const [a, b] = [seen(old), seen(now)];
    const last = Math.min(all.length, Math.max(a[1], b[1]), Math.min(a[0], b[0]) + 240);
    for (let i = Math.min(a[0], b[0]); i < last; i++) {
      const e = all[i];
      let x = (i % old.n) * old.step;
      let y = Math.floor(i / old.n) * old.row;
      let by = old.cell;
      // Still on its way from the time before: then it goes on from there.
      const before = on.current.get(e);
      if (before?.playState === 'running') {
        const m = new DOMMatrix(getComputedStyle(e).transform);
        x += m.e;
        y += m.f;
        by *= m.a;
      }
      before?.cancel();
      const move = e.animate([{ transform: `translate(${x - (i % now.n) * now.step}px, ${y - Math.floor(i / now.n) * now.row}px) scale(${by / now.cell})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 320, easing: EASE });
      on.current.set(e, move);
      move.onfinish = () => on.current.delete(e);
    }
  }, [grid.n, grid.cell, grid.gap]);
  return <div ref={box} className="covers" style={{ '--n': grid.n, gap: `${rowGap}px ${grid.gap}px`, padding: `0 ${grid.pad}px` } as CSSProperties}>{children}</div>;
}

export interface CoverItem {
  key: string;
  a: Album;
  under?: ReactNode;
  label?: string;
}

/** The reserve, all five of it in one row of `w` wide. */
export function fiveGrid(bp: Breakpoint, w: number) {
  const { pad, gap } = coverGrid(bp, w);
  return { n: RESERVED, pad, gap, cell: (w - pad * 2 - gap * (RESERVED - 1)) / RESERVED };
}
/** How large the stars under a cover can be. */
export const starsUnder = (cell: number, max: number) => Math.min(max, Math.floor(cell / 5 - 2));

/** Many albums: only their covers, with a line under each. Tapping one opens the album. `free`: places after them that nothing's in yet. */
export function Covers({ items, grid, slot, rowGap = 15, free = 0, onOpen }: { items: CoverItem[]; grid: Grid; slot: string; rowGap?: number; free?: number; onOpen?: (x: CoverItem) => void }) {
  return (
    <CoverGrid grid={grid} rowGap={rowGap}>
      {items.map((x) => (
        <button key={x.key} type="button" className="flat" aria-label={x.label ?? x.a.title} title={`${x.a.title}\n${x.a.artist}`} onClick={() => (onOpen ? onOpen(x) : openAlbum(x.a.id))}>
          <Cover album={x.a} px={grid.cell} slot={`${slot}-${x.key}`} />
          {x.under}
        </button>
      ))}
      {Array.from({ length: free }, (_, i) => <span key={i} className="free-tile" />)}
    </CoverGrid>
  );
}
