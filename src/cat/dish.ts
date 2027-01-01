import { BLACK, CREAM, Pen, type Ctx, type V } from './pen';

// Her bowl, only drawn: what it does on the page is in bowl.ts.

/** An album that's in it. `left`: how much of it there still is. */
export interface Food { id: string; img: HTMLImageElement; left: number; low: number; there: boolean }
/** How much of a cover she leaves. You can still see what it was. */
export const REST = 0.68;

/** Her name, by hand. */
const LETTERS: V[][] = [
  [[0, 0], [0.2, 10]], [[0, 0], [5.4, -0.4]], [[0.2, 4.8], [4.4, 4.6]],
  [[9, 0], [9.2, 10]],
  [[16.4, -0.2], [12.8, 2.4], [12.8, 7.6], [16.4, 10.2], [20, 7.4], [19.8, 2.4], [16.4, -0.2]],
  [[24, 10], [24, 0], [30, 10], [30, 0]],
  [[33.4, 10], [37, -0.2], [40.6, 10]], [[34.8, 6.6], [39.4, 6.4]]
];

/** Its back, and what's in it. */
export function behind(c: Ctx, t: number, food: (Food | null)[]) {
  const pen = new Pen(c, t, BLACK, 1.5);
  pen.seed = 700;
  pen.cut([[-50, -30], [-46, -34], [46, -34], [50, -30], [40, -27], [-40, -27]], '#8b8a86', { edge: 1.4 });
  food.forEach((f, i) => {
    if (!f?.there || f.left <= 0.02) return;
    const side = i ? 1 : -1;
    c.save();
    c.translate(side * 21.5, -24 + f.low);
    c.rotate((side * 7 * Math.PI) / 180);
    c.beginPath();
    // Eaten from the top, in bites.
    const top = -34 + (1 - f.left) * 36;
    c.moveTo(-19.5, 14 - f.low);
    if (f.left > 0.98) {
      c.lineTo(-19.5, -34);
      c.lineTo(19.5, -34);
    } else {
      c.lineTo(-19.5, top + 3);
      for (let k = 0; k < 4; k++) c.arc(-19.5 + 4.9 + k * 9.75, top + (k % 2 ? 1 : 4), 4.9, Math.PI, 0, true);
    }
    c.lineTo(19.5, 14 - f.low);
    c.closePath();
    c.lineWidth = 3;
    c.strokeStyle = BLACK;
    c.stroke();
    c.clip();
    c.fillStyle = '#48484e';
    c.fillRect(-20, -35, 40, 50);
    if (f.img.complete && f.img.naturalWidth) c.drawImage(f.img, -19.5, -34, 39, 39);
    c.restore();
  });
}
/** Its side with her name on it. */
export function front(c: Ctx, t: number) {
  const pen = new Pen(c, t, BLACK, 1.5);
  pen.seed = 720;
  pen.cut([[-51, -30], [-44, -27.4], [0, -26.6], [44, -27.4], [51, -30], [42, -2], [38, 0], [-38, 0], [-42, -2]], CREAM);
  // Half of it each: it has been broken, and glued.
  pen.line([[2.4, -26], [-1, -20.6], [1.6, -17]], { w: 1.1, curve: false });
  pen.seed = 740;
  c.save();
  c.translate(-27.6, -15.6);
  c.scale(1.36, 1.02);
  for (const l of LETTERS) pen.line(l, { w: 2.1, curve: l.length > 5, shake: 0.3 });
  c.restore();
}
/** All of it, standing still, `(0, 0)` in the middle of its foot. */
export function drawBowl(c: Ctx, t: number, food: (Food | null)[]) {
  behind(c, t, food);
  front(c, t);
}
