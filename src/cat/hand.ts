import { Pen, type V } from './pen';

// How she writes: capitals, one stroke at a time, with the pen she's drawn with. No two letters come out the same.

/** On a square of 10 high, from the top: how wide it is, and its strokes. A stroke bends unless it says it doesn't. */
type Stroke = { p: V[]; straight?: boolean; dot?: boolean };
const s = (...p: V[]): Stroke => ({ p, straight: true });
const o = (...p: V[]): Stroke => ({ p });
const dot = (x: number, y: number): Stroke => ({ p: [[x, y], [x + 0.35, y + 0.4], [x + 0.5, y + 0.9]], dot: true });
const GLYPHS: Record<string, [w: number, ...Stroke[]]> = {
  A: [7.6, s([0, 10.2], [3.5, -0.4], [4.2, -0.2], [7.6, 10]), s([1, 6.8], [7, 6.2])],
  B: [6, s([0.6, -0.3], [0.4, 10.3]), o([-0.2, 0.2], [4.6, 0.2], [5, 3], [0.9, 4.9]), o([0.9, 4.8], [5.8, 5.6], [5.6, 9], [-0.3, 10])],
  C: [6.2, o([6.2, 1.9], [3.8, -0.2], [0.5, 2.9], [0.3, 7.2], [3.2, 10.2], [6.4, 8.4])],
  D: [6.6, s([0.7, -0.2], [0.4, 10.2]), o([-0.4, 0.3], [4.8, 1], [6.7, 5], [4.8, 9], [-0.3, 10.1])],
  E: [5.4, s([0.6, -0.2], [0.4, 10.1]), s([0.3, 0.3], [5.6, -0.3]), s([0.4, 5.1], [4.6, 4.5]), s([0.2, 10], [5.8, 9.4])],
  F: [5.2, s([0.7, -0.2], [0.4, 10.4]), s([0.2, 0.3], [5.7, -0.4]), s([0.5, 5.2], [4.4, 4.6])],
  G: [6.8, o([6.2, 1.6], [3.6, -0.3], [0.4, 3], [0.4, 7.4], [3.4, 10.2], [6.2, 8.8], [6.4, 5.8]), s([3.6, 5.9], [7.2, 5.4])],
  H: [6.4, s([0.5, -0.3], [0.4, 10.3]), s([6.3, 0], [5.9, 10.4]), s([0.2, 5.4], [6.4, 4.7])],
  I: [1.2, s([0.8, -0.2], [0.5, 10.2])],
  J: [4.6, o([4.5, -0.2], [4.6, 7], [2.7, 10.2], [-0.1, 8.2])],
  K: [6, s([0.6, -0.3], [0.4, 10.3]), s([5.8, -0.1], [0.7, 5.9]), s([1.8, 4.7], [6.3, 10.4])],
  L: [5, s([0.7, -0.3], [0.4, 10]), s([0.2, 9.9], [5.4, 9.4])],
  M: [8.2, s([0, 10.3], [1, -0.1], [4.1, 6.6], [7.2, -0.4], [8.3, 10.1])],
  N: [6.4, s([0.3, 10.3], [0.6, -0.2], [5.9, 10], [6.3, -0.5])],
  O: [7, o([4, -0.1], [0.6, 2.4], [0.4, 7.2], [3.4, 10.2], [6.8, 7.4], [6.7, 2.7], [3, -0.4])],
  P: [5.8, s([0.7, -0.1], [0.4, 10.4]), o([-0.2, 0.4], [4.8, 0], [5.8, 3], [4, 5.6], [0.4, 5.8])],
  Q: [7.2, o([4, -0.1], [0.6, 2.4], [0.4, 7.2], [3.4, 10.2], [6.8, 7.4], [6.7, 2.7], [3, -0.4]), s([4.2, 7], [7.8, 11.2])],
  R: [6.2, s([0.7, -0.1], [0.4, 10.3]), o([-0.2, 0.4], [4.8, 0], [5.6, 2.8], [4, 5.2], [0.4, 5.6]), s([2.3, 5.4], [6.5, 10.4])],
  S: [5.8, o([5.8, 1.5], [3.2, -0.3], [0.5, 2], [2.6, 4.6], [5.8, 7], [3.7, 10.1], [-0.1, 8.6])],
  T: [6.8, s([-0.1, 0.5], [7, -0.3]), s([3.6, 0], [3.3, 10.3])],
  U: [6.3, o([0.4, -0.2], [0.4, 6.6], [2.9, 10.2], [5.8, 7.6], [6.3, -0.4])],
  V: [6.6, s([-0.1, -0.1], [3.2, 10.3], [6.8, -0.4])],
  W: [9.2, s([-0.1, 0], [2.2, 10.2], [4.6, 3.2], [6.9, 10.3], [9.4, -0.4])],
  X: [6, s([0, -0.1], [6.2, 10.3]), s([6, -0.4], [-0.2, 10.1])],
  Y: [6.2, s([-0.1, -0.1], [3.2, 5.4]), s([6.4, -0.4], [2.2, 10.5])],
  Z: [6, s([0, 0.5], [6, -0.2], [-0.1, 10], [6.4, 9.5])],
  0: [5.4, o([3.2, -0.1], [0.4, 2.8], [0.5, 7.4], [2.8, 10.1], [5.3, 7.2], [5.2, 2.6], [2.4, -0.3])],
  1: [2.6, s([0, 2.4], [2.2, -0.2], [2.1, 10.3])],
  2: [5.6, o([0.2, 2.4], [2.6, -0.3], [5, 1.9], [3.6, 5.6], [-0.1, 9.9]), s([-0.2, 9.9], [5.9, 9.4])],
  3: [5.2, o([0.2, 0.9], [4, -0.2], [4.6, 2.9], [1.6, 4.7]), o([1.5, 4.7], [5.4, 5.7], [4.7, 9.5], [-0.2, 9.4])],
  4: [6, s([3.9, -0.2], [0, 7], [6.4, 6.4]), s([4.6, 3.6], [4.3, 10.5])],
  5: [5.5, s([5.4, -0.3], [1, 0.2], [0.7, 4.6]), o([0.6, 4.6], [4.2, 3.9], [5.6, 6.9], [3.6, 10], [-0.2, 8.9])],
  6: [5.4, o([4.8, -0.2], [1.3, 3.2], [0.4, 7.6], [2.8, 10.2], [5.4, 7.8], [3.4, 5.1], [0.7, 7.2])],
  7: [5.4, s([-0.1, 0.4], [5.7, -0.2], [1.8, 10.4])],
  8: [5.4, o([4.9, 1.7], [2.7, -0.3], [0.6, 2], [3, 4.8], [5.4, 7.6], [2.8, 10.2], [0.2, 7.8], [2.6, 4.9], [4.9, 2.4], [4.3, 0.6])],
  9: [5.2, o([5, 2.8], [2.7, 5.3], [0.3, 3], [2.4, -0.2], [5, 1.7], [4.8, 6], [3, 10.4])],
  '.': [0.8, dot(0.1, 9.2)],
  ',': [1, o([0.9, 9], [0.7, 10.6], [-0.3, 11.8])],
  '!': [1.4, s([0.9, -0.5], [0.5, 6.8]), dot(0.2, 9.2)],
  '?': [4.8, o([0.1, 2], [2.4, -0.3], [4.8, 1.8], [3.4, 4.4], [2.3, 7]), dot(2, 9.2)],
  '¡': [1.4, s([0.5, 3], [0.9, 10.4]), dot(0.4, 0.2)],
  '¿': [4.8, o([4.8, 8], [2.4, 10.4], [0, 8.2], [1.4, 5.6], [2.5, 3.2]), dot(2.4, 0.2)],
  "'": [0.8, s([0.7, -0.4], [0.3, 2.6])],
  '"': [2.6, s([0.6, -0.4], [0.3, 2.6]), s([2.6, -0.5], [2.2, 2.5])],
  '-': [3.6, s([0, 5.6], [3.7, 5.1])],
  ':': [0.9, dot(0.2, 3.2), dot(0.1, 8.6)],
  ';': [1, dot(0.3, 3.2), o([0.9, 8.4], [0.7, 10], [-0.3, 11.2])],
  '(': [2.6, o([2.7, -0.6], [0.4, 3], [0.4, 7.4], [2.8, 11])],
  ')': [2.6, o([-0.1, -0.6], [2.3, 3], [2.2, 7.4], [-0.2, 11])],
  '/': [4, s([4.2, -0.6], [-0.2, 11])],
  '&': [6.6, o([6.6, 10.3], [1.5, 2.8], [2.6, -0.2], [4.3, 1.6], [0.7, 6], [0.4, 8.8], [2.8, 10.2], [6.2, 5.8])],
  '+': [5, s([-0.1, 5.4], [5.2, 5]), s([2.7, 2.6], [2.4, 7.9])],
  '=': [4.8, s([0, 3.9], [4.9, 3.5]), s([0, 7], [4.8, 6.7])],
  '#': [6.4, s([2.6, 0.2], [1.2, 10.2]), s([5.2, 0], [4, 10]), s([-0.1, 3.6], [6.6, 3.2]), s([-0.2, 7.2], [6.3, 6.7])],
  '*': [4.4, s([0.2, 0.6], [4, 4.4]), s([4.2, 0.5], [0, 4.4]), s([2.2, -0.4], [2, 5.4])],
  '%': [6.6, s([6.4, -0.3], [0, 10.3]), o([1.7, 0], [0.2, 1.6], [1.6, 3.2], [3, 1.6], [1.4, 0]), o([5.2, 6.8], [3.8, 8.4], [5, 10], [6.6, 8.4], [5, 6.8])],
  '<': [4.8, s([4.8, 1.9], [0.1, 5.4], [5, 8.6])],
  '>': [4.8, s([0, 1.8], [4.9, 5.2], [-0.1, 8.7])],
  '…': [5.6, dot(0.1, 9.2), dot(2.5, 9.1), dot(5, 9.3)],
  '~': [5, o([0, 5.8], [1.4, 4.2], [3.2, 6], [5, 4.4])]
};
const SAME: Record<string, string> = { '’': "'", '‘': "'", '´': "'", '`': "'", '“': '"', '”': '"', '–': '-', '—': '-', _: '-', '[': '(', ']': ')', '\\': '/' };
/** What goes on top of a letter, or under it. */
const MARKS: Record<string, (w: number) => Stroke[]> = {
  '\u0301': (w) => [s([w / 2 + 1.6, -4], [w / 2 - 0.4, -1.9])],
  '\u0300': (w) => [s([w / 2 - 1.6, -4], [w / 2 + 0.4, -1.9])],
  '\u0302': (w) => [s([w / 2 - 1.8, -1.8], [w / 2, -4], [w / 2 + 1.8, -1.9])],
  '\u0303': (w) => [o([w / 2 - 2.4, -2], [w / 2 - 0.9, -3.4], [w / 2 + 0.7, -2.2], [w / 2 + 2.4, -3.4])],
  '\u0308': (w) => [dot(w / 2 - 1.9, -3.3), dot(w / 2 + 1.4, -3.5)],
  '\u030a': (w) => [o([w / 2 + 0.2, -4.6], [w / 2 - 1.3, -3.3], [w / 2, -1.9], [w / 2 + 1.4, -3.2], [w / 2 - 0.1, -4.6])],
  '\u0327': (w) => [o([w / 2, 10.4], [w / 2 + 1, 11.6], [w / 2 - 0.8, 12.6])]
};
const GAP = 2.1;
const SPACE = 7.4;
/** The same number for the same letter in the same place, from -1 to 1. */
const luck = (i: number, n: number) => { const v = Math.sin(i * 78.233 + n * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

interface Letter { x: number; w: number; strokes: Stroke[]; as?: string; i: number; }
interface Row { letters: Letter[]; w: number; from: number; to: number; }
export interface Text {
  rows: (Row & { y: number; z: number; x: number })[];
  /** Half of how wide the board has to be, and how high. */
  w: number; h: number;
}
const seg = new Intl.Segmenter();
let probe: CanvasRenderingContext2D | null = null;
function letter(ch: string, x: number, i: number): Letter {
  const [base, ...marks] = [...ch.toUpperCase().normalize('NFD')];
  const g = GLYPHS[SAME[base] ?? base];
  if (!g || ch.length > 2 + marks.length) {
    // Something she can't write, like a picture: she sticks it on.
    probe ??= document.createElement('canvas').getContext('2d')!;
    probe.font = '10.5px Inter, system-ui, sans-serif';
    return { x, w: Math.max(4, probe.measureText(ch).width), strokes: [], as: ch, i };
  }
  const [w, ...strokes] = g;
  return { x, w, strokes: [...strokes, ...marks.flatMap((m) => MARKS[m]?.(w) ?? [])], i };
}
const known = new Map<string, Text>();
/** Fits it on a board as wide as `wide`: the fewer words, the bigger. Every line is as wide as there's room for, more or less. */
export function layout(text: string, wide = 116): Text {
  const key = `${wide} ${text}`;
  const had = known.get(key);
  if (had) return had;
  // Word by word, and one that's longer than the board in pieces.
  const words: Row[] = [];
  let word: Row | null = null;
  let i = 0;
  for (const { segment: ch } of seg.segment(text)) {
    const at = i;
    i += ch.length;
    if (/^\s+$/.test(ch)) { if (word) words.push(word); word = null; continue; }
    word ??= { letters: [], w: 0, from: at, to: at };
    const l = letter(ch, word.w ? word.w + GAP : 0, at);
    if (l.x + l.w > wide * 1.2) { words.push(word); word = { letters: [], w: 0, from: at, to: at }; l.x = 0; }
    word.letters.push(l);
    word.w = l.x + l.w;
    word.to = i;
  }
  if (word) words.push(word);
  const full = words.reduce((n, w) => n + w.w + SPACE, 0);
  const most = full < 34 ? 2.1 : full < 105 ? 1.55 : full < 190 ? 1.2 : 1;
  const width = (a: number, b: number) => words.slice(a, b).reduce((n, w) => n + w.w + SPACE, -SPACE);
  // As many lines as it takes, and the lines as even as they get.
  let cuts: number[] = [];
  for (let n = 1; n <= words.length; n++) {
    const best: number[][] = [[0]];
    const from: number[][] = [];
    for (let k = 1; k <= n; k++) {
      best[k] = []; from[k] = [];
      for (let e = k; e <= words.length; e++) {
        best[k][e] = Infinity;
        for (let b = k - 1; b < e; b++) {
          const q = Math.max(best[k - 1]?.[b] ?? Infinity, width(b, e));
          if (q < best[k][e]) { best[k][e] = q; from[k][e] = b; }
        }
      }
    }
    if (best[n][words.length] * most > wide && n < words.length && n < 7) continue;
    cuts = [words.length];
    for (let k = n; k > 0; k--) cuts.unshift(from[k][cuts[0]]);
    break;
  }
  const rows: Text['rows'] = [];
  const widest = Math.max(12, ...cuts.slice(1).map((e, k) => width(cuts[k], e)));
  const z0 = Math.min(most, wide / widest);
  let y = 0;
  for (let k = 0; k + 1 < cuts.length; k++) {
    const letters: Letter[] = [];
    let x = 0;
    for (const w of words.slice(cuts[k], cuts[k + 1])) {
      for (const l of w.letters) letters.push({ ...l, x: l.x + x });
      x += w.w + SPACE;
    }
    const w = x - SPACE;
    // A short line gets bigger letters, and now and then she runs out of room.
    const z = Math.min(z0 * 1.42, (widest * z0) / w) * (1 + luck(k, text.length) * 0.03);
    const tall = letters.some((l) => l.strokes.some((q) => q.p.some((v) => v[1] < -1))) ? 3.4 * z : 0;
    y += tall;
    rows.push({ letters, w, from: words[cuts[k]].from, to: words[cuts[k + 1] - 1].to, y, z, x: -(w * z) / 2 + luck(k, 7) * 1.4 });
    y += 10 * z + 4.4;
  }
  const out = { rows, w: Math.max(17, ...rows.map((r) => (r.w * r.z) / 2)), h: Math.max(13, y - 4.4) };
  if (known.size > 60) known.clear();
  known.set(key, out);
  return out;
}
/** Writes it, `(0, 0)` in the middle of the top line's top. `caret` is how many letters in you are. */
export function write(pen: Pen, t: Text, ink: string, caret?: number) {
  const { c } = pen;
  let last: [number, number, number] | null = null;
  for (const [k, r] of t.rows.entries()) {
    for (const l of r.letters) {
      const small = 1 - 0.1 * (l.x / Math.max(60, r.w));
      const z = r.z * (1 + luck(l.i, k + 3) * 0.13);
      const [x, y] = [r.x + (l.x + l.w / 2) * r.z, r.y + 5 * r.z + luck(l.i, 5) * 0.95 * r.z];
      if (l.as) {
        pen.done();
        c.font = `${10.5 * r.z}px Inter, system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = ink;
        c.fillText(l.as, x, y + 0.5);
      } else {
        const a = luck(l.i, 9) * 0.15;
        const [ca, sa] = [Math.cos(a) * z, Math.sin(a) * z];
        const put = ([u, v]: V): V => { const [p, q] = [u - l.w / 2, (v - 5) * small]; return [x + p * ca - q * sa, y + p * sa + q * ca]; };
        pen.seed = 900 + ((l.i * 13) % 700);
        for (const q of l.strokes) pen.line(q.p.map(put), { w: (q.dot ? 2.3 : 1.65) * Math.min(1.5, r.z) * (1 + luck(l.i, 11) * 0.16), curve: !q.straight, shake: q.dot ? 0.08 : 0.3 * Math.min(1.5, r.z), over: q.dot ? 0 : 0.3, colour: ink });
      }
      if (caret !== undefined && l.i < caret) last = [r.x + (l.x + l.w) * r.z, r.y, r.z];
    }
  }
  if (caret === undefined) return;
  const [x, y, z] = last ?? [t.rows[0] ? t.rows[0].x - 8 : 0, t.rows[0]?.y ?? 0, t.rows[0]?.z ?? 1.2];
  pen.seed = 890;
  pen.line([[x + 2.6 * z, y - 0.8], [x + 2.4 * z, y + 10.8 * z]], { w: 1.5, curve: false, colour: '#e8341c', shake: 0.2 });
}
