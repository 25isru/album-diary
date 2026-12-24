import { AMBER, RED } from './draw';

// What it brings along. Same rules as the cat: flat, one black edge.

type Ctx = CanvasRenderingContext2D;
const BLACK = '#0b0b0c';
const CREAM = '#f4f3f1';
const BOX = '#c9a06a';
const KRAFT = '#a57f4e';

function shape(c: Ctx, fill: string, path: () => void, edge = 4.6) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  path();
  c.lineWidth = edge;
  c.strokeStyle = BLACK;
  c.stroke();
  c.fillStyle = fill;
  c.fill();
}
function rod(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, colour: string) {
  c.lineCap = 'round';
  for (const [width, stroke] of [[w + 4.2, BLACK], [w, colour]] as const) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

export function balloon(c: Ctx, t: number) {
  const x = 15 + Math.sin(t * 1.7) * 4;
  c.lineCap = 'round';
  for (const [w, s] of [[3.6, BLACK], [1.3, CREAM]] as const) {
    c.beginPath();
    c.moveTo(13, -38);
    c.quadraticCurveTo(11, -62, x, -82);
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke();
  }
  shape(c, RED, () => {
    c.moveTo(x - 3, -80);
    c.lineTo(x + 3, -80);
    c.lineTo(x, -85);
    c.closePath();
  });
  shape(c, RED, () => c.ellipse(x, -101, 15.5, 18, 0, 0, 7));
  c.beginPath();
  c.ellipse(x - 6, -108, 2.4, 4.4, 0.5, 0, 7);
  c.fillStyle = CREAM;
  c.fill();
}

export function umbrella(c: Ctx, t: number) {
  c.save();
  c.translate(11, -36);
  c.rotate(Math.sin(t * 2.2) * 0.09);
  rod(c, 0, 0, 0, -50, 2, CREAM);
  shape(c, RED, () => {
    c.moveTo(-31, -46);
    c.bezierCurveTo(-29, -74, 29, -74, 31, -46);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo(31 - 7.75 - i * 15.5, -53, 31 - 15.5 * (i + 1), -46);
    c.closePath();
  });
  c.beginPath();
  c.moveTo(-15.5, -46);
  c.quadraticCurveTo(-13, -62, 0, -67);
  c.quadraticCurveTo(13, -62, 15.5, -46);
  c.lineWidth = 2;
  c.strokeStyle = BLACK;
  c.stroke();
  c.restore();
}

/** `deep` is how far down the hook hangs. */
export const fishing = (deep: () => number, bent: () => number) => (c: Ctx) => {
  const b = bent();
  c.lineCap = 'round';
  for (const [w, s] of [[5.6, BLACK], [2, CREAM]] as const) {
    c.beginPath();
    c.moveTo(9, -16);
    c.quadraticCurveTo(32, -44 + b * 4, 45, -42 + b * 14);
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke();
  }
  for (const [w, s] of [[3.4, BLACK], [1.1, CREAM]] as const) {
    c.beginPath();
    c.moveTo(45, -42 + b * 14);
    c.lineTo(45, deep());
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke();
  }
};

export function board(c: Ctx, t: number) {
  shape(c, RED, () => c.roundRect(-25, -8.4, 50, 3.4, 1.7));
  for (const x of [-15, 15]) {
    shape(c, CREAM, () => c.arc(x, -2.6, 2.6, 0, 7), 3.6);
    c.beginPath();
    c.arc(x + Math.cos(t * 30) * 1.2, -2.6 + Math.sin(t * 30) * 1.2, 0.8, 0, 7);
    c.fillStyle = BLACK;
    c.fill();
  }
}

/** A carton over it, with two eyes in the handle. */
export const carton = (up: () => number, eyes: () => { open: number; x: number }) => (c: Ctx) => {
  const y = -up();
  c.save();
  c.translate(0, y);
  if (y < -1) for (const x of [-11, -4, 7, 14]) shape(c, AMBER, () => c.ellipse(x, -y - 2.4, 4, 2.6, 0, 0, 7), 3.8);
  // Its flaps stand open, and one side is in the shade.
  for (const [x0, x1, out] of [[-29, -8, -13], [29, 8, 13]]) shape(c, KRAFT, () => {
    c.moveTo(x0, -40);
    c.lineTo(x0 + out, -52);
    c.lineTo(x1 + out, -55);
    c.lineTo(x1, -40);
    c.closePath();
  });
  shape(c, BOX, () => c.roundRect(-29, -41, 58, 40, 1));
  c.fillStyle = KRAFT;
  c.fillRect(19, -41, 10, 40);
  c.beginPath();
  c.moveTo(19, -39);
  c.lineTo(19, -3);
  c.lineWidth = 1.8;
  c.strokeStyle = BLACK;
  c.stroke();
  c.beginPath();
  c.roundRect(-22, -31, 33, 12, 6);
  c.fillStyle = BLACK;
  c.fill();
  const e = eyes();
  if (e.open > 0.05) {
    for (const x of [-13, 2]) {
      c.beginPath();
      c.ellipse(x + e.x * 2.5, -25, 4, 4.4 * e.open, 0, 0, 7);
      c.fillStyle = AMBER;
      c.fill();
      c.beginPath();
      c.ellipse(x + e.x * 4, -25, 1.7, 3.3 * e.open, 0, 0, 7);
      c.fillStyle = BLACK;
      c.fill();
    }
  }
  c.restore();
};

const NS = 'http://www.w3.org/2000/svg';
export function svg(w: number, h: number, inner: string): HTMLElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.innerHTML = inner;
  return s as unknown as HTMLElement;
}
export const yarn = () => svg(24, 24, `<circle cx="12" cy="12" r="10.4" fill="${CREAM}" stroke="${BLACK}" stroke-width="2.4"/><path d="M4.5 8.5Q12 6 18.5 17M3 13.5Q11 10 15 21M9 3.5Q17 7 20.5 14" fill="none" stroke="${BLACK}" stroke-width="1.5" stroke-linecap="round"/>`);
export const flake = () => svg(10, 10, `<circle cx="5" cy="5" r="4" fill="${CREAM}"/>`);
export const moth = () => svg(24, 18, `<g stroke="${BLACK}" stroke-width="1.8"><path d="M12 9C8 0 1 1 2 6C2.5 10 8 11 12 9Z" fill="${CREAM}"/><path d="M12 9C16 0 23 1 22 6C21.5 10 16 11 12 9Z" fill="${CREAM}"/><path d="M12 9C9 11 5 12 6 15C8 17.5 12 14 12 9C12 14 16 17.5 18 15C19 12 15 11 12 9Z" fill="#cfccc6"/></g>`);
export const claws = () => svg(40, 34, [4, 14, 24].map((x) => [[6.4, BLACK], [2.6, CREAM]].map(([w, c]) => `<path d="M${x + 9} 3Q${x + 7} 18 ${x} 31" pathLength="1" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')).join(''));
/** A whole arm of a much bigger cat, the paw up. */
export const arm = (h: number) => svg(96, h, `<path d="M20 ${h + 20}V40C20 8 76 8 76 40V${h + 20}" fill="${AMBER}" stroke="${BLACK}" stroke-width="6"/><path d="M48 6C76 6 90 24 88 42C86 60 70 64 48 64S10 60 8 42C6 24 20 6 48 6Z" fill="${AMBER}" stroke="${BLACK}" stroke-width="6"/><path d="M35 10V26M61 10V26" stroke="${BLACK}" stroke-width="4.5" stroke-linecap="round"/>${[96, 128, 160].map((y) => `<path d="M24 ${y}H50" stroke="#dc8d14" stroke-width="10" stroke-linecap="round"/>`).join('')}`);
