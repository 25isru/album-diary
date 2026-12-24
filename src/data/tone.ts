import type { CSSProperties } from 'react';

// Every album has one colour: the one that stands out most on its cover, as it is on the cover. A block about one
// album is filled with it, and everything on the block is black or white, whichever reads best.

/** Colours worked out another way before this version are worked out again. */
export const TONE_VERSION = 2;
/** Until an album's cover has loaded. */
export const NEUTRAL = '#2c2c2f';
export const AMBER = '#ffb52e';

type RGB = [number, number, number];
const DARK: RGB = [17, 17, 18];
const LIGHT: RGB = [255, 255, 255];

const toHex = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const toRGB = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v * (1 - t) + b[i] * t) as RGB;
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** A cover's 12 main colours and how much of it each one takes up. */
function palette(px: Uint8ClampedArray): { c: RGB; share: number }[] {
  const all: RGB[] = [];
  for (let i = 0; i < px.length; i += 4) all.push([px[i], px[i + 1], px[i + 2]]);
  const range = (box: RGB[]) => [0, 1, 2]
    .map((ch) => {
      let lo = 255;
      let hi = 0;
      for (const p of box) {
        if (p[ch] < lo) lo = p[ch];
        if (p[ch] > hi) hi = p[ch];
      }
      return { ch, span: hi - lo };
    })
    .sort((a, b) => b.span - a.span)[0];
  const boxes = [all];
  while (boxes.length < 12) {
    // Split the box with the most in it, across the colour it varies most in.
    const next = boxes.map((b, i) => ({ i, n: b.length, r: range(b) })).filter((x) => x.r.span > 0 && x.n > 1).sort((a, b) => b.n - a.n)[0];
    if (!next) break;
    const box = boxes[next.i].sort((a, b) => a[next.r.ch] - b[next.r.ch]);
    const half = box.length >> 1;
    boxes.splice(next.i, 1, box.slice(0, half), box.slice(half));
  }
  return boxes.map((b) => ({ c: [0, 1, 2].map((ch) => b.reduce((s, p) => s + p[ch], 0) / b.length) as RGB, share: b.length / all.length }));
}

const chroma = (c: RGB) => (Math.max(...c) - Math.min(...c)) / 255;
const lightness = (c: RGB) => (Math.max(...c) + Math.min(...c)) / 510;

/** The colour of a cover. Vivid ones count for more; a cover without any gets near-white or near-black. */
export function toneOf(img: CanvasImageSource): string {
  const n = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, n, n);
  const best = palette(ctx.getImageData(0, 0, n, n).data)
    .map((x) => ({ c: x.c, score: x.share ** 0.55 * (0.12 + chroma(x.c) * 1.6) }))
    .sort((a, b) => b.score - a.score)[0].c;
  if (chroma(best) < 0.09) return lightness(best) > 0.6 ? toHex([236, 233, 226]) : toHex([44, 44, 47]);
  // Keep the hue; pull very dark, very pale and very grey ones in a little.
  const [r, g, b] = best.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d / (l <= 0.5 ? max + min : 2 - max - min);
  const h = (max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  const L = Math.min(0.72, Math.max(0.3, l));
  const S = Math.min(1, Math.max(s * 1.15, 0.38));
  const q = L < 0.5 ? L * (1 + S) : L + S - L * S;
  const p = 2 * L - q;
  const at = (t: number) => {
    const k = ((t % 1) + 1) % 1;
    return k < 1 / 6 ? p + (q - p) * 6 * k : k < 1 / 2 ? q : k < 2 / 3 ? p + (q - p) * (2 / 3 - k) * 6 : p;
  };
  return toHex([at(h + 1 / 3), at(h), at(h - 1 / 3)].map((v) => v * 255) as RGB);
}

export interface Tone {
  /** The colour itself. */
  c: string;
  /** What's written on it. */
  ink: string;
  /** Artists, times and the like: softer, but still easy to read. */
  soft: string;
  /** Lines between things. */
  rule: string;
  /** The comment line: the same colour, a shade away. */
  band: string;
}

const tones = new Map<string, Tone>();
export function tone(c: string): Tone {
  let t = tones.get(c);
  if (t) return t;
  const bg = toRGB(c);
  const dark = contrast(bg, DARK) >= contrast(bg, LIGHT) * 0.9;
  const ink = dark ? DARK : LIGHT;
  const soft = [0.72, 0.8, 0.88, 0.95, 1].map((k) => mix(bg, ink, k)).find((x) => contrast(x, bg) >= 4.5) ?? ink;
  t = { c, ink: toHex(ink), soft: toHex(soft), rule: `${toHex(ink)}33`, band: toHex(dark ? mix(bg, LIGHT, 0.26) : mix(bg, [0, 0, 0], 0.24)) };
  tones.set(c, t);
  return t;
}

/** Fills whatever has the class "tone" with a colour, and sets what goes on it. */
export function toneVars(c: string): CSSProperties {
  const t = tone(c);
  return { '--c': t.c, '--ink': t.ink, '--soft': t.soft, '--rule': t.rule, '--band': t.band } as CSSProperties;
}
