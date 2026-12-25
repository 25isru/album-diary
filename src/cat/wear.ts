// Everything she can put on. Cut out of paper by the same hand, in the few colours the rest of her has. Each one is drawn from
// where it sits: a hat from between her ears, glasses from the middle of her face, a collar from under her chin.
import { AMBER, RED } from './draw';
import { BLACK, CREAM, Pen, ring, spin, type V } from './pen';

const STRAW = '#c9a06a';
const GREY = '#77757c';
const TIN = '#a9a8ad';

export type Place = 'hat' | 'head' | 'face' | 'under' | 'ear' | 'mouth' | 'neck';
interface Look {
  t: number;
  /** Which way her head faces, from -1 to 1, and the side of it that shows. */
  f: number;
  way: number;
  /** How far her face has moved across her head. */
  look: number;
}
interface Garment {
  /** Where it's drawn from. `head`: from the middle of it, whichever way she looks. `under`: on her face, but her eyes go on top. */
  at: Place;
  draw: (pen: Pen, x: Look) => void;
}

const both = (f: (s: number) => void) => [-1, 1].forEach(f);
/** A flower of five petals that don't match. */
const flower = (pen: Pen, x: number, y: number, r: number, colour: string, heart: string) => {
  pen.cut(Array.from({ length: 10 }, (_, i): V => {
    const a = (i * Math.PI) / 5 + x;
    const q = i % 2 ? r * 0.62 : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  }), colour, { edge: 1.2, curve: true, shake: 0.3 });
  pen.cut(ring(x, y, r * 0.34, r * 0.34, 6), heart, { edge: 0, shake: 0.1 });
};
const star = (x: number, y: number, r: number, turn = 0): V[] => Array.from({ length: 10 }, (_, i): V => {
  const a = (i * Math.PI) / 5 - Math.PI / 2 + turn;
  const q = i % 2 ? r * 0.5 : r;
  return [x + Math.cos(a) * q, y + Math.sin(a) * q];
});

export const GARMENTS: Record<string, Garment> = {
  // --- between her ears
  santa: { at: 'hat', draw: (pen, { t, f }) => {
    const w = Math.sin(t * 2.4) * 1.1;
    const tip: V = [14.6 * f + w, -5.4];
    // The end of it has folded over.
    pen.cut([[-9.6, 0], [2 * f - 2.6, -17.6], [5.4 * f + 1.6, -17.6], [9.6, 0]], RED);
    pen.cut([[3 * f - 2.4, -17.6], [6 * f + 1.6, -17.4], [tip[0] + 1.8, tip[1] - 2], [tip[0] - 2.4, tip[1]]], RED, { edge: 1 });
    pen.tick(-3.4, -5, 2.4 * f + 1, -7, 1.1, BLACK);
    pen.tick(0.6, -4.6, 1.8 * f + 0.6, -5, 1.1, BLACK);
    pen.cut([[tip[0] - 3.8, tip[1] - 1], [tip[0] - 1, tip[1] - 3.8], [tip[0] + 3, tip[1] - 2.6], [tip[0] + 3.8, tip[1] + 1.6], [tip[0] + 0.4, tip[1] + 4], [tip[0] - 3.2, tip[1] + 2.6]], CREAM);
    pen.cut([[-12.4, -2.6], [11.8, -3.6], [12.6, 2], [-11.6, 3]], CREAM);
    pen.scribble([-10, 0.6], [10.4, -0.2], 7, 1.6, 0.9, BLACK);
  } },
  party: { at: 'hat', draw: (pen) => {
    pen.cut([[-8, 0], [0.6, -20], [8, 0]], CREAM);
    for (const y of [-2.4, -7.6, -12.8]) pen.scribble([-6.4 - y * 0.36, y], [6.4 + y * 0.36, y - 1], 3, 2, 1.5, RED);
    for (const a of [-60, -20, 20, 60]) pen.wire([[0.6, -20], spin([0.6, -26], [0.6, -20], a)], 1.4, AMBER, { shake: 0.2 });
  } },
  beanie: { at: 'hat', draw: (pen) => {
    pen.cut([[-12.6, 0], [-11.6, -9], [-5.4, -15], [4.6, -15.4], [11.4, -9.4], [12.6, 0]], RED);
    for (const q of [-7, -1, 5]) pen.tick(q, -12.4 + Math.abs(q) * 0.3, 0.6, 7.4, 1.2, BLACK);
    pen.cut([[-14, -4], [13.6, -4.6], [14, 2.4], [-13.6, 3]], CREAM);
    for (const q of [-10, -5.4, -0.8, 3.8, 8.4]) pen.tick(q, -2.6, 0.4, 4, 1, BLACK);
  } },
  cowboy: { at: 'hat', draw: (pen) => {
    pen.cut([[-9.4, -1], [-9.8, -13], [-5, -17.4], [0, -14], [5, -17.6], [9.8, -12.6], [9.4, -1]], STRAW);
    pen.cut([[-24, -5.4], [-15, -1.6], [0, -0.4], [15, -1.8], [24, -6], [19, 2.8], [0, 5], [-19, 3.2]], STRAW);
    pen.line([[-8.8, -4.4], [0, -3], [8.8, -4.8]], { colour: RED, w: 2.6, shake: 0.2 });
    pen.tick(0, -13, 0.4, 5, 1.1, BLACK);
  } },
  crown: { at: 'hat', draw: (pen) => {
    pen.cut([[-11, 2], [-13.4, -12.6], [-6.4, -6.4], [0.4, -16.4], [6.6, -6.6], [13.4, -13], [11, 2]], CREAM, { shake: 0.3 });
    for (const [q, r] of [[-6, -1.6], [0.2, -2.4], [6.2, -1.8]]) pen.cut(ring(q, r, 1.7, 1.9, 7), RED, { edge: 0, shake: 0.2 });
  } },
  beret: { at: 'hat', draw: (pen, { way }) => {
    pen.cut([[-12 - way * 2, 1], [-16 - way * 2, -5], [-9, -12], [3, -13], [14 - way * 2, -9], [16 - way * 2, -3.4], [11, 1.6]], RED, { curve: true });
    pen.wire([[-1, -12], [0.4, -16.4]], 1.8, RED, { shake: 0.2 });
    pen.line([[-12, -4.6], [-6, -8.6], [1, -9.4]], { w: 1.2, colour: BLACK });
  } },
  bow: { at: 'hat', draw: (pen, { way }) => {
    pen.cut([[way * 9, -0.6], [way * 0.6, -8.4], [-way * 0.8, 3.4]], RED);
    pen.cut([[way * 9, -0.6], [way * 19, -6.6], [way * 17.4, 6]], RED);
    pen.cut(ring(way * 9.4, -0.6, 2.9, 3.1, 8), CREAM, { edge: 1.6 });
  } },
  // A cat's ears, for a cat.
  ears: { at: 'hat', draw: (pen) => {
    both((s) => {
      pen.cut([[s * 9.6, -2.4], [s * 9.4, -17.4], [s * 0.8, -5.4]], CREAM);
      pen.cut([[s * 7.8, -5.6], [s * 7.8, -12.6], [s * 3.4, -6.8]], RED, { edge: 0, shake: 0.2 });
    });
    pen.wire([[-12.4, 2], [-8, -2.6], [0, -4.4], [8, -2.8], [12.4, 1.8]], 2.6, RED, { shake: 0.25 });
  } },
  horns: { at: 'hat', draw: (pen) => both((s) => {
    pen.cut([[s * 3, 2], [s * 3.4, -5], [s * 9, -9.4], [s * 14.6, -10], [s * 16.6, -14.4], [s * 15.4, -23], [s * 23, -14], [s * 21.4, -4], [s * 14.6, 0.6], [s * 9.4, 3.4]], CREAM, { curve: true, shake: 0.3 });
    for (const [x, y, dx, dy] of [[7.4, -6.6, 1.6, 6.4], [12.4, -8, 1.8, 6], [17, -9.6, 4.4, 2.6]]) pen.tick(s * x, y, s * dx, dy, 1.1, BLACK);
  }) },
  bucket: { at: 'hat', draw: (pen) => {
    pen.cut([[-9.4, -3], [-7.4, -13.6], [7, -14.2], [9.4, -3.4]], CREAM);
    pen.cut([[-10.4, -5], [10.2, -5.6], [17.6, 3], [0, 5.6], [-17.4, 3.8]], CREAM);
    pen.line([[-9, -5.2], [0, -3.8], [9, -5.6]], { colour: RED, w: 2.4, shake: 0.2 });
    pen.line([[-13, 1], [0, 3], [13, 0.6]], { colour: BLACK, w: 0.9, shake: 0.3, gaps: [[0.3, 0.36], [0.7, 0.75]] });
  } },
  tophat: { at: 'hat', draw: (pen) => {
    pen.cut([[-7.8, -1], [-9, -22], [9.4, -22.8], [8, -1]], GREY);
    pen.cut([[-8, -3.4], [8, -4], [8.2, -8.6], [-8.3, -8]], RED, { edge: 1 });
    pen.cut([[-15.4, -2.4], [15, -3.4], [15.6, 1.4], [-15, 2.4]], GREY);
    pen.tick(-5, -19.4, 0.4, 8, 1.2, CREAM);
  } },
  // Still with the tag on.
  cap: { at: 'hat', draw: (pen, { way, t }) => {
    const w = Math.sin(t * 2.7) * 1.2;
    pen.wire([[-way * 9.6, -4], [-way * 13.6, -2.4], [-way * 15 + w * 0.5, 0]], 0.9, CREAM, { shake: 0.2 });
    pen.cut([[-way * 12.8 + w, 0], [-way * 17.8 + w, 0.4], [-way * 17.4 + w, 8], [-way * 12.6 + w, 7.6]], CREAM, { edge: 1.4 });
    pen.cut([[-10.4, 0.6], [-9.8, -8], [-3.4, -12.8], [4.4, -12.6], [10, -7.6], [10.4, 0]], RED);
    pen.cut([[way * 5, -3], [way * 20, -2], [way * 21.4, 1.8], [way * 6, 2.6]], RED);
    pen.line([[0, -12], [way * 2, -7], [way * 2.4, -1]], { colour: BLACK, w: 1 });
    pen.cut(ring(0.2, -13, 1.5, 1.3, 7), CREAM, { edge: 1 });
  } },
  nightcap: { at: 'hat', draw: (pen, { t, f, way }) => {
    const w = Math.sin(t * 1.4) * 1.6;
    const tip: V = [way * (13 + 8 * Math.abs(f)) + w, 4];
    pen.cut([[-10, 1], [-3.6, -13], [way * 5, -16.6], [tip[0] + way, tip[1] - 4], [tip[0] - way * 2.6, tip[1] - 1.4], [way * 5.6, -8], [10, 0.6]], CREAM);
    for (const [a, b] of [[[-7, -4.6], [7.6, -4.4]], [[-4.6, -9.6], [way * 6 + 2, -9.8]]] as [V, V][]) pen.line([a, b], { colour: RED, w: 2.2, shake: 0.2 });
    pen.tick(way * 9.4, -11.6, way * 2, 3.4, 2, RED);
    pen.cut(ring(tip[0] + way * 0.4, tip[1] + 1, 3.6, 3.6, 9), RED);
    pen.cut([[-12, -2.6], [11.6, -3], [12.2, 2.2], [-11.8, 2.8]], RED);
  } },
  sunhat: { at: 'hat', draw: (pen) => {
    pen.cut([[-9, -2], [-8, -10.6], [0, -14.6], [8, -11], [9, -2.4]], STRAW, { curve: true });
    pen.cut([[-23, -0.6], [-12, -4.4], [0, -5.4], [12, -4.8], [23, -1.4], [14, 4], [0, 5.4], [-14, 4.4]], STRAW, { curve: true });
    pen.line([[-8.8, -4.6], [0, -3], [8.8, -5]], { colour: RED, w: 2.8, shake: 0.2 });
    for (const [x, y] of [[-15, 0.4], [-7, 2.4], [2, 2.8], [11, 1.4]]) pen.tick(x, y, 4, 0.2, 0.9, BLACK);
  } },
  flowers: { at: 'hat', draw: (pen) => {
    pen.wire([[-13, 2.6], [-8, -2], [0, -3.8], [8, -2.2], [13, 2.4]], 1.8, STRAW, { shake: 0.3 });
    for (const [x, y, r, k] of [[-12.4, 0.6, 4.2, 0], [-4, -4.6, 4, 0], [4.8, -4.6, 4.3, 1], [-8.4, -3, 4.4, 1], [12.4, 0.4, 4, 1], [8.8, -3.4, 4, 0], [0.4, -5.2, 4.4, 0]]) flower(pen, x, y, r, k ? RED : CREAM, AMBER);
  } },
  witch: { at: 'hat', draw: (pen, { t, way }) => {
    const w = Math.sin(t * 1.9) * 0.8;
    pen.cut([[-8.6, -1], [-4.4, -14], [way * 2 - 1, -21], [way * 9 + w, -25.6], [way * 5 + w, -18.6], [5.4, -12], [8.8, -1.4]], GREY);
    pen.cut([[-8.6, -2], [8.6, -2.6], [7.4, -6.8], [-7.2, -6.4]], RED, { edge: 1 });
    pen.cut([[-20, 0], [-9, -3.4], [9, -3.8], [20, -0.8], [11, 3.6], [-11, 4]], GREY, { curve: true });
    pen.line([[-5.4, -10], [way * 1, -13.6]], { colour: BLACK, w: 1 });
  } },
  // --- around her head
  phones: { at: 'head', draw: (pen) => {
    pen.wire([[-17, -1], [-14.6, -9.5], [-8, -14.4], [0, -15.6], [8, -14.2], [14.4, -9.7], [17, -1]], 2.8, CREAM);
    both((s) => {
      pen.cut([[s * 13.8, -4.6], [s * 18, -6.4], [s * 20.8, -3.6], [s * 21, 4.4], [s * 18, 7.4], [s * 13.8, 5.4]], CREAM);
      for (const y of [-2.4, 0.8, 4]) pen.tick(s * 15.4, y, s * 3.6, -0.6, 1, BLACK);
    });
  } },
  muffs: { at: 'head', draw: (pen) => {
    pen.wire([[-17, -1], [-14.6, -9.5], [-8, -14.4], [0, -15.6], [8, -14.2], [14.4, -9.7], [17, -1]], 2.4, GREY);
    both((s) => {
      pen.cut(ring(s * 17.4, 0.8, 5.6, 7, 13).map(([a, b], i): V => (i % 2 ? [a, b] : [s * 17.4 + (a - s * 17.4) * 1.24, 0.8 + (b - 0.8) * 1.2])), RED, { shake: 0.4 });
      for (const [a, b] of [[-1.4, -2.6], [1.6, -0.6], [-1, 2.8]]) pen.tick(s * 17.4 + a, 0.8 + b, 1.6, 1.4, 1.1, BLACK);
    });
  } },
  sweatband: { at: 'head', draw: (pen) => {
    pen.cut([[-15.4, -9.6], [-6, -11.6], [6, -11.6], [15.4, -9.6], [17, -4.8], [7, -6.6], [-7, -6.6], [-17, -4.8]], CREAM);
    pen.line([[-15.6, -7.4], [-6, -9], [6, -9], [15.8, -7.2]], { colour: RED, w: 1.8, shake: 0.2 });
  } },
  // --- on her face
  shades: { at: 'face', draw: (pen, { look }) => {
    // The edge of them in cream, or they'd be black on black.
    pen.cut([[-17.5, -5.2], [17.5, -5.4], [15.6, 4.4], [5 + look, 5.4], [2 + look, -0.8], [-2 + look, -0.8], [-5 + look, 5.4], [-15.8, 4.6]], CREAM, { edge: 1 });
    both((s) => {
      pen.cut(([[2.9, -3.6], [15.4, -3.8], [14, 3], [5.6, 3.8]] as V[]).map(([u, v]): V => [s * u + look * 0.8, v]), BLACK, { edge: 0 });
      pen.tick(s * 9 + look - 2, 1.6, 2.6, -4, pen.w, CREAM);
      pen.tick(s * 9 + look + 1, 1.4, 1.5, -2.3, pen.w * 0.8, CREAM);
    });
  } },
  round: { at: 'face', draw: (pen, { look }) => {
    pen.wire([[-1.8 + look, -1.4], [look, -2.4], [1.8 + look, -1.4]], 1.5, CREAM, { shake: 0.2 });
    both((s) => {
      const x = s * 8 + look * 0.9;
      pen.spot(x, 0.2, 6, 6, 'rgba(232, 52, 28, 0.42)');
      pen.wire([...ring(x, 0.2, 6.2, 6.3, 12), [x + 6.2, 0.2]], 1.5, CREAM, { shake: 0.25 });
      pen.wire([[x + s * 6.2, -1], [s * 17.6, -2.4]], 1.3, CREAM, { shake: 0.2 });
    });
  } },
  stars: { at: 'face', draw: (pen, { look }) => {
    pen.wire([[-3 + look, 0], [3 + look, 0]], 2, CREAM, { shake: 0.2 });
    both((s) => {
      const x = s * 8.6 + look * 0.9;
      pen.cut(star(x, 0.6, 9.4, s * 0.1), CREAM, { edge: 1.6, shake: 0.25 });
      pen.cut(star(x, 0.6, 6.4, s * 0.1), BLACK, { edge: 0, shake: 0.2 });
      pen.tick(x - 1.6, 1.8, 2, -3, pen.w, CREAM);
    });
  } },
  bolt: { at: 'under', draw: (pen, { look, way }) => {
    const x = way * 7.4 + look * 0.8;
    pen.cut(([[-3.4, -11.6], [4.4, -11], [2.8, -4.6], [7.4, -4], [-2.4, 11.4], [-0.8, 1.6], [-6, 1.2]] as V[]).map(([a, b]): V => [x + way * a, b]), RED, { edge: 0.8, shake: 0.25 });
  } },
  // --- in the ear that hasn't been in a fight
  pin: { at: 'ear', draw: (pen) => {
    pen.wire([[-7, 5.4], [6.4, -5.2]], 1.4, CREAM, { shake: 0.15 });
    pen.wire([[-7, 5.4], [-9.4, 8.4], [-6, 9.4], [-4.4, 6.6], [8.6, -1.6]], 1.4, CREAM, { shake: 0.15 });
    pen.cut([[4.2, -5.6], [8.4, -8.6], [12.2, -3.4], [8, -0.2]], CREAM, { edge: 1.3, shake: 0.15 });
  } },
  straw: { at: 'mouth', draw: (pen, { way, t }) => {
    const w = Math.sin(t * 3) * 0.7;
    pen.wire([[0, 0], [way * 7, 1.4], [way * 14, -1.4 + w]], 1.3, STRAW, { shake: 0.2 });
    for (const q of [0, 1, 2]) both((s) => pen.tick(way * (13 + q * 2.2), -1.2 + w - q * 0.9, way * 2.4, s * 1.7 - 0.9, 1.4, STRAW));
  } },
  // --- under her chin
  scarf: { at: 'neck', draw: (pen, { t, way }) => {
    const w = Math.sin(t * 2.2) * 0.8;
    pen.cut([[way * 3, 2], [way * 8.6, 1], [way * 9.6 + w, 15], [way * 4.4 + w, 16.4]], RED, { edge: 1.6 });
    for (const q of [5.4, 7, 8.6]) pen.tick(way * q + w, 13.4, 0.2, 3, 1.1, CREAM);
    pen.cut([[-12, -3.4], [12, -3.4], [11, 3.2], [0, 5.6], [-11, 3.2]], RED, { edge: 1.6 });
    for (const q of [-7, -1.6, 4]) pen.tick(q, -0.6, 1.6, 4, 1.2, CREAM);
  } },
  collar: { at: 'neck', draw: (pen) => {
    for (const q of [-8.6, -4.2, 0.4, 5, 9.2]) pen.cut([[q - 2, 2 + (5 - Math.abs(q)) * 0.22], [q + 2, 2 + (5 - Math.abs(q)) * 0.22], [q * 1.12, 8.6 + (5 - Math.abs(q)) * 0.24]], CREAM, { edge: 1.1, shake: 0.15 });
    pen.wire([[-11, -1], [-5, 2.2], [0, 3], [5, 2.2], [11, -1]], 3.2, GREY, { shake: 0.25 });
  } },
  bell: { at: 'neck', draw: (pen, { t, way }) => {
    const w = Math.sin(t * 2.2) * 0.3;
    pen.wire([[-11, -1], [-5, 2], [0, 2.8], [5, 2], [11, -1]], 2.4, RED, { shake: 0.25 });
    pen.cut(ring(way + w, 6.4, 3.3, 3.3, 9), CREAM, { edge: 1.3, shake: 0.2 });
    pen.tick(way + w - 2, 7, 4, 0, 1, BLACK);
  } },
  tie: { at: 'neck', draw: (pen, { t }) => {
    const w = Math.sin(t * 2.2) * 0.8;
    pen.cut([[-1.6, 3], [1.8, 3], [3.4 + w, 15], [0.4 + w, 18.6], [-2.8 + w, 15]], RED, { edge: 1.4 });
    pen.cut([[-2.6, -0.6], [2.8, -0.6], [1.8, 4], [-1.6, 4]], RED, { edge: 1.4 });
    pen.tick(-1.4 + w * 0.5, 9.8, 3.4, -1.6, 1.1, CREAM);
  } },
  bowtie: { at: 'neck', draw: (pen) => {
    both((s) => {
      pen.cut([[s * 0.6, 2.8], [s * 10, -2], [s * 9.4, 7.8]], RED, { edge: 1.4 });
      pen.tick(s * 3.6, 2.8, s * 3.4, 0.2, 1, BLACK);
    });
    pen.cut([[-2, 0.6], [2, 0.4], [2.2, 5], [-2, 5.2]], CREAM, { edge: 1.2 });
  } },
  whistle: { at: 'neck', draw: (pen, { t, way }) => {
    const w = Math.sin(t * 2.2) * 0.7;
    pen.wire([[-10, -2], [-4, 4], [way + w, 8.4], [5, 3.6], [10, -2]], 1.4, RED, { shake: 0.25 });
    pen.cut([[way * 1.4 + w, 8], [way * 10.6 + w, 7.4], [way * 10.6 + w, 11], [way * 3.6 + w, 11.6]], CREAM, { edge: 1.3, shake: 0.2 });
    pen.cut(ring(way * 0.6 + w, 11.4, 3.7, 3.7, 9), CREAM, { edge: 1.3, shake: 0.2 });
    pen.spot(way * 0.6 + w, 11.4, 1.3, 1.3, BLACK);
  } },
  medal: { at: 'neck', draw: (pen, { t }) => {
    const w = Math.sin(t * 2.2) * 0.6;
    both((s) => pen.cut([[s * 6.6, -2.4], [s * 10.4, -1.6], [s * 1.8 + w, 9.6], [-s * 0.8 + w, 8.4]], RED, { edge: 1.1, shake: 0.2 }));
    pen.cut(ring(w, 12, 5, 5, 11), CREAM, { edge: 1.4, shake: 0.2 });
    pen.cut(star(w, 12.2, 3, 0.1), BLACK, { edge: 0, shake: 0.15 });
  } },
  rosette: { at: 'neck', draw: (pen, { t, way }) => {
    const x = way * 4;
    const w = Math.sin(t * 2.2) * 0.4;
    for (const s of [-1, 1]) pen.cut([[x - 2 + s * 1.6, 8], [x + 2 + s * 1.6, 8], [x + 3 * s + 2 + w, 18.4], [x + 3 * s + w, 16.4], [x + 3 * s - 2 + w, 18]], RED, { edge: 1.2, shake: 0.2 });
    pen.cut(ring(x, 5.4, 6.2, 6.2, 16).map(([a, b], i): V => (i % 2 ? [a, b] : [x + (a - x) * 0.82, 5.4 + (b - 5.4) * 0.82])), RED, { edge: 1.3, shake: 0.2 });
    pen.cut(ring(x, 5.4, 3.3, 3.3, 9), CREAM, { edge: 0, shake: 0.2 });
    pen.line([[x - 1, 4.4], [x + 0.3, 3.4], [x + 0.2, 7.4]], { colour: BLACK, w: 1.2, curve: false, shake: 0.1 });
  } },

  // --- for one day only
  apple: { at: 'hat', draw: (pen, { way }) => {
    pen.wire([[0, -13], [way * 0.8, -17.6]], 1.5, STRAW, { shake: 0.2 });
    pen.cut([[way * 1, -16.4], [way * 5, -19.8], [way * 7.6, -17]], CREAM, { edge: 1.2, curve: true });
    pen.cut([[0, -12.4], [-4.4, -14.4], [-9, -10.6], [-8.4, -3], [-3.6, 1.8], [0, 0.6], [3.8, 1.6], [8.4, -3.4], [8.8, -10.8], [4.2, -14.6]], RED, { curve: true });
    pen.line([[-6, -8.8], [-5.2, -11.2], [-3.4, -12]], { colour: CREAM, w: 1.4, shake: 0.15 });
  } },
  // Peeled, with her inside.
  banana: { at: 'hat', draw: (pen, { way, t }) => {
    const y = '#ffe14d';
    const sway = Math.sin(t * 2.2) * 0.5;
    pen.cut([[-3, -7], [-11, -6], [-18.6, 1], [-20 + sway, 11.4], [-14.8, 4.6], [-7.4, 0.4]], y, { curve: true });
    pen.cut([[3, -7], [11, -6], [18.6, 1], [20 + sway, 11.4], [14.8, 4.6], [7.4, 0.4]], y, { curve: true });
    pen.cut([[-7, -5], [-5 + way, 3.6], [way * 1.6, 9.4 + sway], [5 + way, 3.4], [7, -5]], y, { curve: true });
    pen.cut([[-8, -4], [-5, -9.4], [-1.8, -11.6], [-2.6 + way * 2, -18.4], [2.2 + way * 2.4, -18.8], [2.2, -11.6], [5.4, -9.2], [8, -4], [0, -1.6]], y, { curve: true });
    pen.cut([[-3 + way * 2, -17.8], [-2.6 + way * 2.2, -20.4], [2.2 + way * 2.4, -20.6], [2.6 + way * 2.4, -18.2]], BLACK, { edge: 0.6 });
    for (const s of [-1, 1]) pen.line([[s * 8.6, -2.6], [s * 14.4, 1], [s * 17.2, 5.4]], { w: 0.9, shake: 0.2 });
    pen.line([[-1, -8.6], [-0.4, -4]], { w: 0.9, shake: 0.2 });
  } },
  dome: { at: 'hat', draw: (pen) => {
    for (const [w, y] of [[13.6, 2], [10.8, -3.4], [8, -8.6], [5.2, -13.6]]) pen.cut([[-w, y], [-w * 0.94, y - 6], [w * 0.94, y - 6.4], [w, y - 0.4]], RED, { shake: 0.25 });
  } },
  hair: { at: 'head', draw: (pen) => {
    // Nobody has combed this since 1982.
    const out: V[] = [[-17, 3], [-24, -1], [-18.6, -4.6], [-26, -11], [-17.6, -11.4], [-21, -21], [-12, -16.6], [-12.4, -27.6], [-4.4, -18.6], [0.8, -29], [4.6, -18.8], [13, -27], [12.6, -16.4], [21.6, -20.4], [17.8, -11], [26, -10], [18.8, -4], [24, -0.4], [17, 3], [13, -6], [0, -9.6], [-13, -6]];
    pen.cut(out, BLACK, { edge: 1.6, shake: 0.5 });
    pen.line(out.slice(0, 19), { curve: false, shake: 0.6 });
    for (const [x, y, dx, dy] of [[-14, -8, -5, -6], [-9, -10.6, -2, -8], [-3, -11.6, 0.4, -7], [4, -11.6, 1, -8], [9.6, -10.4, 3.4, -7], [14, -7.6, 5, -4]]) pen.tick(x, y, dx, dy);
  } },
  mask: { at: 'under', draw: (pen, { look }) => {
    pen.cut([[-17, -8.8], [0, -10.6], [17, -8.8], [18, 0], [15, 5.6], [5 + look, 4], [2.6 + look, 8], [-2.6 + look, 8], [-5 + look, 4], [-15, 5.6], [-18, 0]], TIN, { edge: 1, shake: 0.25 });
    pen.line([[look, -9.6], [look, -3]], { colour: BLACK, w: 1, shake: 0.2 });
    both((s) => pen.spot(s * 14.4, -5.4, 0.9, 0.9, BLACK));
  } },
  helmet: { at: 'head', draw: (pen, { look, t }) => {
    pen.cut([[-17.4, 2], [-16.6, -8], [-9, -13.6], [9, -13.8], [16.8, -8], [17.6, 2], [13, 11.4], [-13, 11.6]], TIN, { curve: true });
    pen.cut([[-15 + look, -6.4], [15 + look, -6.6], [15.6 + look, 3.4], [9 + look, 6.8], [-9 + look, 7], [-15.6 + look, 3.6]], BLACK, { edge: 0, shake: 0.25 });
    // What it's thinking.
    for (let i = 0; i < 7; i++) {
      const h = 1.4 + Math.abs(Math.sin(t * 5 + i * 1.7)) * 3.6;
      pen.cut([[-10.6 + i * 3.4 + look, -h], [-8.8 + i * 3.4 + look, -h], [-8.8 + i * 3.4 + look, h * 0.8], [-10.6 + i * 3.4 + look, h * 0.8]], i % 3 ? AMBER : RED, { edge: 0, shake: 0.1 });
    }
  } },
  swan: { at: 'neck', draw: (pen, { way, t }) => {
    const w = Math.sin(t * 1.8) * 0.5;
    // Round her neck, and its head on her chest.
    for (const [x, y] of [[-13, -1], [-9.4, 2.4], [-4.6, 4.2]]) pen.cut([[way * (x - 3.4), y - 4], [way * (x + 4), y - 4.4], [way * (x + 2), y + 4.4], [way * (x - 2.4), y + 5.4]], CREAM, { edge: 1.3, curve: true, shake: 0.4 });
    pen.wire([[-way * 11, -2], [-way * 3, 3.4], [way * 6, 3.2], [way * 11.6, 6.6], [way * 10 + w, 13], [way * 5 + w, 15]], 4.6, CREAM, { shake: 0.3 });
    pen.cut([[way * 2.4 + w, 13.4], [-way * 4 + w, 18.2], [way * 3 + w, 17.6]], RED, { edge: 1.3, shake: 0.15 });
    pen.cut(ring(way * 4.4 + w, 15.2, 3.9, 3.3, 8), CREAM, { edge: 1.3, shake: 0.2 });
    pen.spot(way * 3.8 + w, 14.6, 0.9, 0.9, BLACK);
  } }
};

/** Where it sits, and so what it takes the place of. */
const SPOT: Record<Place, string> = { hat: 'top', head: 'top', face: 'face', under: 'face', ear: 'ear', mouth: 'mouth', neck: 'neck' };
/** One in each place, the last one mentioned. */
export function worn(ids: readonly string[]): string[] {
  const by = new Map<string, string>();
  for (const id of ids) if (GARMENTS[id]) by.set(SPOT[GARMENTS[id].at], id);
  return [...by.values()];
}
