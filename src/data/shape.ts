// A panel can have any shape. What's in it goes by that, and not only by how wide it is: whole covers, and what belongs to
// them on the side where there's room.

import { useSize } from './media';

/**
 * `strip` and `rail`: pulled shut, along the bottom or along a side. `low`: much wider than it's high. `small`: a small
 * square. `tall`: like a phone. `large`: everything fits.
 */
export type Shape = 'strip' | 'rail' | 'low' | 'small' | 'tall' | 'large';
export const shapeOf = (w: number, h: number): Shape => (
  h < 150 ? 'strip' : w < 200 ? 'rail' : h < 350 && w - h > 220 ? 'low' : w < 560 && h < 480 ? 'small' : w < 560 || w < h * 0.78 ? 'tall' : 'large'
);

/** Shut, its buttons have a place of their own: at the end of a strip, and on top of a rail. */
export const TOOLS = { strip: 40, rail: 34 };
/** What shape a panel has, and how much room there is in it. */
export function usePane(): { w: number; h: number; shape: Shape } {
  const { w, h } = useSize();
  const shape = shapeOf(w, h);
  return shape === 'strip' ? { w: w - TOOLS.strip, h, shape } : shape === 'rail' ? { w, h: h - TOOLS.rail, shape } : { w, h, shape };
}

/** Cells in a row that fill it exactly, each about `want` wide. */
export function cells(w: number, want: number, gap: number, least = 1): { n: number; c: number } {
  const n = Math.max(least, Math.round((w + gap) / (want + gap)));
  return { n, c: (w - gap * (n - 1)) / n };
}
