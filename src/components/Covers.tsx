import type { CSSProperties, ReactNode } from 'react';
import type { Breakpoint } from '../data/media';
import { RESERVED } from '../data/store';
import type { Album } from '../data/types';
import { Cover } from './Cover';
import { openAlbum } from './Log';

/** How many covers go in a row, and how wide each one is. */
export function coverGrid(bp: Breakpoint, w: number, size = 108) {
  const pad = bp === 'phone' ? 16 : bp === 'desktop' ? 28 : 24;
  const gap = bp === 'phone' ? 7 : 8;
  const n = bp === 'phone' ? 4 : Math.max(2, Math.round((w - pad * 2 + gap) / (size + gap)));
  return { n, pad, gap, cell: (w - pad * 2 - gap * (n - 1)) / n };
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

/** Many albums: only their covers, with a line under each. Tapping one opens the album. */
export function Covers({ items, grid, slot, rowGap = 15, onOpen }: { items: CoverItem[]; grid: ReturnType<typeof coverGrid>; slot: string; rowGap?: number; onOpen?: (x: CoverItem) => void }) {
  return (
    <div className="covers" style={{ '--n': grid.n, gap: `${rowGap}px ${grid.gap}px`, padding: `0 ${grid.pad}px` } as CSSProperties}>
      {items.map((x) => (
        <button key={x.key} type="button" className="flat" aria-label={x.label ?? x.a.title} title={`${x.a.title}\n${x.a.artist}`} onClick={() => (onOpen ? onOpen(x) : openAlbum(x.a.id))}>
          <Cover album={x.a} px={grid.cell} slot={`${slot}-${x.key}`} />
          {x.under}
        </button>
      ))}
    </div>
  );
}
