import { AMBER, RED } from './draw';
import { BLACK, CREAM, Pen, ring, type Ctx } from './pen';

// What it brings along. Cut out of paper, and drawn on by the same hand as the cat.

const BOX = '#c9a06a';
const KRAFT = '#a57f4e';

const holding = (c: Ctx, t: number) => {
  const pen = new Pen(c, t, BLACK, 1.3);
  pen.seed = 500;
  return pen;
};

export function balloon(c: Ctx, t: number) {
  const pen = holding(c, t);
  const x = 15 + Math.sin(t * 1.7) * 4;
  pen.wire([[13, -38], [11, -52], [12.6, -66], [x, -82]], 1.3, CREAM);
  pen.cut([[x - 3.4, -79.6], [x + 3.2, -80], [x, -86]], RED);
  pen.cut([[x, -83], [x - 10, -90], [x - 15.4, -101], [x - 13, -112], [x - 4, -119], [x + 6, -118.4], [x + 14, -111], [x + 15.4, -100], [x + 10, -90]], RED, { curve: true, shake: 0.5 });
  pen.line([[x - 9.6, -101], [x - 9, -108], [x - 4.4, -113]], { colour: CREAM, w: 2 });
  pen.scribble([x + 3, -91], [x + 10.4, -99], 3, 2);
}

export function umbrella(c: Ctx, t: number) {
  const pen = holding(c, t);
  c.save();
  c.translate(11, -36);
  c.rotate(Math.sin(t * 2.2) * 0.09);
  pen.wire([[0, 0], [0.4, -24], [0, -50]], 2, CREAM, { shake: 0.3 });
  pen.cut([[-31, -45], [-26, -57], [-15, -65.5], [0, -68.6], [15, -65.5], [26, -57], [31, -45], [23.2, -50], [15.5, -45.4], [7.8, -50], [0, -45.4], [-7.8, -50], [-15.5, -45.4], [-23.2, -50]], RED, { shake: 0.5 });
  for (const s of [-1, 1]) pen.line([[s * 1.6, -66], [s * 11, -58], [s * 15.4, -47]], { gaps: [[0.55, 0.62]] });
  pen.wire([[0, -68], [0.4, -73]], 1.6, CREAM, { shake: 0.2 });
  c.restore();
}

/** `deep` is how far down the hook hangs. */
export const fishing = (deep: () => number, bent: () => number) => (c: Ctx, t: number) => {
  const pen = holding(c, t);
  const b = bent();
  const end = deep();
  pen.wire([[9, -16], [22, -31 + b * 2], [34, -41 + b * 6], [45, -42 + b * 14]], 2, CREAM, { shake: 0.4 });
  pen.wire([[45, -42 + b * 14], [45, end]], 1, CREAM, { shake: 0.25 });
};

export function board(c: Ctx, t: number) {
  const pen = holding(c, t);
  for (const x of [-15, 15]) pen.cut(ring(x, -2.7, 2.7, 2.7, 8), CREAM, { edge: 1.6, shake: 0.2 });
  for (const x of [-15, 15]) pen.tick(x - Math.cos(t * 30) * 1.3, -2.7 - Math.sin(t * 30) * 1.3, Math.cos(t * 30) * 2.6, Math.sin(t * 30) * 2.6, 0.9);
  pen.cut([[-27, -10.4], [-21, -8.6], [21, -8.6], [27, -10.4], [25, -5], [-25, -5]], RED);
  pen.tick(-14, -6.6, 9, -0.2, 1);
  pen.tick(3, -6.8, 13, 0.2, 1);
}
board.low = true;

/** A carton over it, with two eyes in the handle. */
export const carton = (up: () => number, eyes: () => { open: number; x: number }) => Object.assign((c: Ctx, t: number) => {
  const pen = holding(c, t);
  const y = -up();
  c.save();
  c.translate(0, y);
  // Its paws, under the edge of it.
  if (y < -1) for (const x of [-11, -4, 7, 14]) {
    pen.cut([[x - 3, -y], [x - 2.6, -y - 6], [x + 2.4, -y - 6], [x + 5, -y - 3.4], [x + 5.4, -y]], BLACK, { edge: 0.6, shake: 0.1 });
    pen.line([[x - 1.8, -y - 5], [x - 2, -y - 1.2], [x + 1.4, -y - 1], [x + 4, -y - 1.2], [x + 3.6, -y - 2.8], [x + 1.4, -y - 4.6]], { colour: AMBER, w: 1.3, shake: 0.2 });
  }
  // Its flaps stand open, and one side is in the shade.
  for (const [x0, x1, out] of [[-29, -8, -13], [29, 8, 13]]) pen.cut([[x0, -40], [x0 + out, -52], [x1 + out, -55], [x1, -40]], KRAFT, { shake: 0.5 });
  pen.cut([[-29, -41], [29, -41], [29, -1], [-29, -1]], BOX, { shake: 0.5 });
  pen.cut([[19.6, -40.6], [28.6, -40.8], [28.6, -1.4], [19.6, -1.4]], KRAFT, { edge: 0 });
  pen.line([[19.4, -40], [19.2, -20], [19.6, -2]], { gaps: [[0.6, 0.68]], w: 1.6 });
  // This way up.
  for (const x of [-21, -15]) {
    pen.tick(x, -5, 0, -7, 1.2);
    pen.line([[x - 1.9, -10], [x, -12.4], [x + 1.9, -10]], { w: 1.2, shake: 0.15, curve: false });
  }
  pen.tick(2, -7, 12, -0.6, 1.2);
  pen.tick(4, -10, 9, -0.4, 1.2);
  pen.cut([[-21, -30.6], [-17, -32.4], [6, -32.6], [11, -29.6], [11.2, -21.6], [7, -18.6], [-16, -18.4], [-21.4, -21.4]], BLACK, { edge: 0 });
  const e = eyes();
  if (e.open > 0.05) {
    for (const x of [-12.4, 2.4]) {
      const at = x + e.x * 2;
      pen.cut(ring(at, -25.4, 3.9, 4.9 * e.open, 10), AMBER, { edge: 0, shake: 0.15 });
      if (e.open > 0.5) {
        pen.cut(ring(at - 1.1 + e.x, -27.1, 1.4, 1.5, 8), BLACK, { edge: 0, shake: 0.05 });
        pen.cut(ring(at + 1.4, -23.2, 0.7, 0.7, 7), BLACK, { edge: 0, shake: 0.05 });
      }
    }
  }
  c.restore();
}, { low: true });

const NS = 'http://www.w3.org/2000/svg';
export function svg(w: number, h: number, inner: string): HTMLElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.innerHTML = inner;
  return s as unknown as HTMLElement;
}
/** Wavering, but standing still. */
const pen = (d: string, colour: string, w: number, black = w + 3) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${BLACK}" stroke-width="${black}"/><path d="${d}" stroke="${colour}" stroke-width="${w}"/></g>`;
export const yarn = () => svg(24, 24, `<path d="M12.2 1.8C18 1.5 22.4 6 22.2 12.2 22 18 17.6 22.4 11.8 22.2 6 22 1.7 17.6 1.8 11.8 2 6 6.4 2 12.2 1.8Z" fill="${CREAM}" stroke="${BLACK}" stroke-width="2.2"/><path d="M4.6 8.8Q12 5.7 18.7 17M3.2 13.3Q11.2 10.2 14.8 20.8M8.8 3.6Q17.3 6.7 20.3 14.2M6 17.5Q9 15.5 10.5 19.5M13 4Q18.5 6 19.8 9.8" fill="none" stroke="${BLACK}" stroke-width="1.3" stroke-linecap="round"/>`);
export const flake = () => svg(10, 10, `<path d="M5 1.5V8.5M2 3.2L8 6.8M8 3.2L2 6.8" fill="none" stroke="${CREAM}" stroke-width="1.3" stroke-linecap="round"/>`);
export const moth = () => svg(24, 18, `<g stroke="${BLACK}" stroke-width="1.5" stroke-linejoin="round"><path d="M12 9L4 1.4 1.6 6.4 5 10.3Z" fill="${CREAM}"/><path d="M12 9L20.4 1.8 22.3 6 19 10.5Z" fill="${CREAM}"/><path d="M12 9L5.6 11 6.6 16.2 10.6 14.6Z" fill="#cfccc6"/><path d="M12 9L18.6 11.3 17 16.4 13.4 14.4Z" fill="#cfccc6"/><path d="M11.7 5.5L12.2 13M11.6 5.5L9.8 2.6M12 5.5L13.8 2.4M5.5 4.5L7.3 6.5M18.7 4.8L16.7 6.7" fill="none" stroke-linecap="round" stroke-width="1.2"/></g>`);
export const claws = () => svg(40, 34, [4, 14, 24].map((x) => [[6.4, BLACK], [2.6, CREAM]].map(([w, c]) => `<path d="M${x + 9} 3Q${x + 7} 18 ${x} 31" pathLength="1" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')).join(''));
/** A whole arm of a much bigger cat, the paw up. */
export const arm = (h: number) => {
  const side = (x: number, out: number, from: number) => `M${x} ${from}Q${x + out} ${from + 40} ${x - out * 0.6} ${from + 90}T${x + out * 0.4} ${h + 20}`;
  const fur = [70, 120, 185, 250].filter((y) => y < h - 20).map((y, i) => (i % 2 ? `M66 ${y}l-7 6M67 ${y + 9}l-6 7` : `M30 ${y}l7 6M29 ${y + 9}l6 7`)).join('');
  return svg(96, h, `<path d="M20 ${h + 20}L25 52 10 48 6 26 26 4H69L90 24 86 48 71 52 76 ${h + 20}Z" fill="${BLACK}" stroke="${BLACK}" stroke-width="5" stroke-linejoin="round"/>${pen(`${side(28, -3, 56)}${side(68, 3, 60)}M26 53C15 51 11 44 11.5 34 12 22 20 11 31 9.5 36 8.6 39 10 41 12M44 11C50 6.5 59 7 64 11M67 12C78 13 85 23 85 33 85 44 80 50 70 53M41 12L39 25M65 12L61 25${fur}`, AMBER, 3.4, 0)}`);
};
/** What it finds down there besides records. */
export const catchOf = (star: boolean) => star
  ? svg(24, 24, `<path d="M12 1.7L15 8.7 22.5 9.3 16.8 14.5 18.6 22 12 18 5.3 22.1 7 14.4 1.4 9.5 8.9 8.6Z" fill="${AMBER}" stroke="${BLACK}" stroke-width="2.2" stroke-linejoin="round"/>`)
  : svg(30, 30, `<path d="M9 3.2L18.8 2.8 19 16C24 16.2 28.3 18 28 23L27.6 27 8.2 27.2Z" fill="#8f8d92" stroke="${BLACK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M8.6 23.2L27.5 22.8M12.5 7H18.5M13 10.5H18.6" fill="none" stroke="${BLACK}" stroke-width="1.5" stroke-linecap="round"/>`);
