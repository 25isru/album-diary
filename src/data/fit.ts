// Titles are as big as their place allows. Album titles run from "Low" to forty words, so each one is measured
// (in the title font) and set in the largest size that fits its lines.

const FONT = "'Bricolage Grotesque'";
let ctx: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
let loaded = false;
const fontLoaded = () => (loaded ||= document.fonts.check(`700 100px ${FONT}`));

/** Width of a word per px, in the title font. The font draws its letters narrower the larger they are set. */
function wide(word: string, size: number): number {
  const at = Math.min(100, Math.max(12, size));
  const key = `${at} ${word}`;
  let w = widths.get(key);
  if (w === undefined) {
    ctx ??= document.createElement('canvas').getContext('2d')!;
    ctx.font = `700 ${at}px ${FONT}, Inter, sans-serif`;
    w = ctx.measureText(word).width / at;
    // Before the font has loaded this is a guess, so it isn't kept.
    if (fontLoaded()) widths.set(key, w);
  }
  return w;
}

function linesAt(words: string[], size: number, width: number, track: number): number {
  const space = (0.25 + track) * size;
  width -= 0.03 * size + 0.5; // what .title leaves free on the right
  let lines = 1;
  let x = 0;
  for (const word of words) {
    const w = (wide(word, size) + track * word.length) * size;
    if (w > width) return Infinity;
    if (x && x + space + w > width) {
      lines++;
      x = w;
    } else x += (x ? space : 0) + w;
  }
  return lines;
}

/** How wide it is on one line, in the font for text. */
export function lineWidth(text: string, size: number, weight = 600): number {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.font = `${weight} ${size}px Inter, sans-serif`;
  return ctx.measureText(text).width;
}

/** Is there room for it on one line, in the font for text? */
export const fitsLine = (text: string, size: number, width: number) => lineWidth(text, size) <= width;

/** The largest size from `max` down to `min` at which `text` fits a box of `width` by `height`. */
export function fitBox(text: string, width: number, height: number, max: number, min: number, lh: number, track: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  const sizes: number[] = [];
  for (let s = max; s > min; s -= s > 40 ? 2 : 1) sizes.push(s);
  // Halve what's left each time: every size tried is measured, and that's slow.
  let lo = 0;
  let hi = sizes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (linesAt(words, sizes[mid], width - 2, track) * Math.round(sizes[mid] * lh) <= height + 1) hi = mid;
    else lo = mid + 1;
  }
  return sizes[lo] ?? min;
}

/** How many lines it takes at a size (Infinity if a word is wider than the space). */
export const linesOf = (text: string, width: number, size: number, track = -0.03) => linesAt(text.split(/\s+/).filter(Boolean), size, width - 2, track);

export interface Fitted {
  size: number;
  /** Line height in px. */
  line: number;
  lines: number;
}
/** A title in a box, and how much of the box it takes. `one`: rather one line than a larger size on more, down to this size. */
export function fitTitle(text: string, w: number, h: number, max: number, { min = 15, one = 0, lh = 1.06, track = -0.03 } = {}): Fitted {
  let size = one ? fitBox(text, w, Math.round(max * lh), max, one, lh, track) : 0;
  if (!one || linesOf(text, w, size, track) > 1) size = fitBox(text, w, h, max, min, lh, track);
  const line = Math.round(size * lh);
  return { size, line, lines: Math.min(Math.max(1, Math.floor((h + 1) / line)), linesOf(text, w, size, track)) };
}

/** A few words as large as a box takes them, broken where that makes them largest. Never "Slaps a" with "bit" under it. */
export function fitLines(text: string, w: number, h: number, max: number, min: number, lh: number, track: number): { size: number; lines: string[] } {
  const words = text.split(/\s+/).filter(Boolean);
  const width = (line: string[], size: number) => line.reduce((n, x) => n + (wide(x, size) + track * x.length) * size, 0) + (line.length - 1) * (0.25 + track) * size;
  /** Into `k` lines with the longest one as short as it can be. */
  const split = (from: string[], k: number, size: number): string[][] => {
    if (k === 1 || from.length < 2) return [from];
    const longest = (ls: string[][]) => Math.max(...ls.map((l) => width(l, size)));
    return from.slice(1).map((_, i) => [from.slice(0, i + 1), ...split(from.slice(i + 1), k - 1, size)]).reduce((a, b) => (longest(b) < longest(a) ? b : a));
  };
  for (let size = max; ; size -= size > 40 ? 2 : 1) {
    for (let k = 1; k <= Math.min(words.length, 4); k++) {
      if (size > min && Math.round(size * lh) * k > h + 1) break;
      const lines = split(words, k, size);
      if (lines.every((l) => width(l, size) <= w - 2)) return { size, lines: lines.map((l) => l.join(' ')) };
    }
    if (size <= min) return { size: min, lines: [text] };
  }
}

/** What someone wrote, in a box: the largest size from `max` to 16 that fits it, or as many lines as there's room for. */
export function fitText(text: string, w: number, h: number, max: number, min = 16): Fitted {
  const needs = (s: number) => Math.ceil((text.length * s * 0.505) / w + (text.length * s * 0.505 > w ? 0.35 : 0));
  let size = max;
  while (size > min && needs(size) * Math.round(size * 1.44) > h) size--;
  const line = Math.round(size * 1.44);
  return { size, line, lines: Math.max(1, Math.min(needs(size) + 1, Math.floor(h / line))) };
}
