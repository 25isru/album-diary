import { AMBER } from './draw';
import { BLACK, CREAM, Pen, ring, type Ctx, type V } from './pen';
import { all, type Room } from './room';

// Her bowl, with her name on it. It stands on whatever is along the bottom of the screen: always on Today, and anywhere else
// only while something lands in it. Your album is the left half of it, your friend's is the right.

/** An album in the bowl: its id, and its picture. */
export interface Plate { id: string; src: string }
/** Her dinner as the app works it out (see data/dinner.ts), with the pictures. */
export interface Supper {
  date: string;
  bowl: [Plate | null, Plate | null];
  hungry: number;
  nobody: number;
  gone: boolean;
}
export interface Food { id: string; img: HTMLImageElement; left: number; low: number; there: boolean }
export type Side = 0 | 1;

/** How much of a cover she leaves. You can still see what it was. */
export const REST = 0.68;
const W = 132;
const H = 84;
/** Its middle, and where it stands, on its canvas. */
const X = 66;
const Y = 81;

/** Her name, by hand. */
const LETTERS: V[][] = [
  [[0, 0], [0.2, 10]], [[0, 0], [5.4, -0.4]], [[0.2, 4.8], [4.4, 4.6]],
  [[9, 0], [9.2, 10]],
  [[16.4, -0.2], [12.8, 2.4], [12.8, 7.6], [16.4, 10.2], [20, 7.4], [19.8, 2.4], [16.4, -0.2]],
  [[24, 10], [24, 0], [30, 10], [30, 0]],
  [[33.4, 10], [37, -0.2], [40.6, 10]], [[34.8, 6.6], [39.4, 6.4]]
];

function behind(c: Ctx, t: number, food: (Food | null)[]) {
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
function front(c: Ctx, t: number) {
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
/** Where she went. */
function prints(c: Ctx, from: number, to: number) {
  const pen = new Pen(c, 0, AMBER, 1);
  const way = Math.sign(to - from);
  for (let i = 0, x = from; way > 0 ? x < to : x > to; i++, x += way * 13) {
    pen.seed = 900 + i * 7;
    const y = i % 2 ? -4 : -9.5;
    pen.cut(ring(x, y, 2.5, 1.9, 7), AMBER, { edge: 1.3, shake: 0.35 });
    for (const [a, b] of [[2.4, -2.2], [3.7, 0], [2.4, 2.2]]) pen.cut(ring(x + way * a, y + b, 0.95, 0.85, 6), AMBER, { edge: 1, shake: 0.15 });
  }
}

export class Bowl {
  readonly root = document.createElement('div');
  private readonly inner = document.createElement('div');
  private readonly back = document.createElement('canvas');
  private readonly face = document.createElement('canvas');
  private trail: HTMLCanvasElement | null = null;
  food: [Food | null, Food | null] = [null, null];
  /** Its middle, and what it stands on, on the screen. */
  x = 0;
  y = 0;
  /** How big it's drawn. */
  z = 1;
  /** Should it be there, and how much of it is. */
  wanted = false;
  up = 0;
  /** How far she's pushed it. */
  off = 0;
  /** Is it on the page where it always is? */
  home = false;
  private shake = 0;
  private spin = 0;
  /** When it was last looked for, put, and drawn. */
  private t = 0;
  private looked = -1;
  private set = -1;
  private drew = -1;
  private stood = 0;
  private end = 0;
  private foot = 0;
  private flying = 0;
  private pushed = 0;
  /** She's in it. */
  taken = false;
  private readonly dpr = Math.min(3, window.devicePixelRatio || 1);

  constructor(private readonly room: Room) {
    this.root.className = 'cat-bowl';
    this.root.style.visibility = this.face.style.visibility = 'hidden';
    this.face.className = 'cat-bowl-face';
    this.back.className = 'cat-bowl-back';
    this.root.append(this.inner);
    this.inner.append(this.back);
    room.air.append(this.root, this.face);
  }
  /** `base`: how big a grown cat is here. */
  sized(base: number) {
    this.z = 0.76 * base;
    for (const v of [this.back, this.face]) {
      v.width = Math.round(W * this.z * this.dpr);
      v.height = Math.round(H * this.z * this.dpr);
      v.style.width = `${W * this.z}px`;
      v.style.height = `${H * this.z}px`;
    }
    this.root.style.width = `${W * this.z}px`;
    this.root.style.height = `${H * this.z}px`;
    this.draw();
  }

  /** It's all there, and she can get to it. */
  get stands() {
    return this.wanted && this.up > 0.98 && !this.flying;
  }
  get full() {
    return this.food.every((f) => f?.there);
  }
  /** Is there something to eat? Half a dinner isn't. */
  get due() {
    return this.full && this.food.some((f) => f!.left > REST + 0.01);
  }
  /** Something is on its way in. */
  get expecting() {
    return this.flying > 0;
  }
  /** Where one of its halves is on the screen. */
  half(side: Side) {
    return this.x + (side ? 21.5 : -21.5) * this.z;
  }
  /** Where she stands when she's in it. */
  get seat() {
    return this.y - 8 * this.z;
  }

  /** This is in it now. `eaten`: what she's had already. `quietly`: it was there when you opened the app. */
  fill(plates: [Plate | null, Plate | null], eaten: string[], quietly: boolean) {
    plates.forEach((p, i) => {
      const was = this.food[i];
      if (was?.id === p?.id) return;
      if (!p) {
        this.food[i] = null;
        this.draw();
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      const f: Food = { id: p.id, img, left: eaten.includes(p.id) ? REST : 1, low: 0, there: quietly };
      img.onload = () => this.draw();
      if (p.src) img.src = p.src;
      this.food[i] = f;
      if (!quietly) void this.serve(i as Side, f, p);
    });
    this.draw();
  }
  /** The cover comes off the page, or from above, and drops into its half. */
  private async serve(side: Side, f: Food, p: Plate) {
    this.flying++;
    try {
      // Not behind a popup, and not before the bowl is there.
      for (let i = 0; i < 400 && (this.room.busy() || this.up < 0.98); i++) await new Promise((r) => setTimeout(r, 60));
      if (!this.root.isConnected || this.food[side] !== f) return;
      if (!document.hidden && p.src) {
        const src = all(`.screen [data-album="${CSS.escape(p.id)}"]`).map((e) => (e.matches('.cover') ? e : e.querySelector<HTMLElement>('.cover') ?? e)).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 20 && r.top > -r.height * 0.5 && r.bottom < this.y)[0];
        const end = 39 * this.z;
        const from = src ? { x: src.left, y: src.top, w: src.width } : { x: this.half(side) - end, y: -end * 2.4, w: end * 2 };
        const img = f.img.cloneNode() as HTMLImageElement;
        img.className = 'cat-thing';
        Object.assign(img.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${from.w}px`, height: `${from.w}px`, transformOrigin: '0 0' });
        this.room.air.append(img);
        const dx = this.half(side) - end / 2 - from.x;
        const dy = this.y - 58 * this.z - from.y;
        const s = end / from.w;
        await img.animate([
          { transform: 'none', easing: 'cubic-bezier(.3, 0, .6, 1)' },
          { transform: `translate(${dx * 0.55}px, ${src ? Math.min(-18, dy * 0.1) : dy * 0.35}px) scale(${(1 + s) / 2.4}) rotate(${side ? 9 : -9}deg)`, offset: 0.42, easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${side ? 7 : -7}deg)` }
        ], { duration: 760 }).finished.catch(() => undefined);
        img.remove();
      }
      f.there = true;
      this.rattle(1);
      this.draw();
    } finally {
      this.flying--;
    }
  }
  rattle(k: number) {
    this.spin += k * 9;
  }
  push(by: number) {
    this.pushed += by;
  }
  empty() {
    this.food = [null, null];
    this.draw();
  }

  /** She's gone, this way. Nothing's left but her bowl. */
  left(way: -1 | 0 | 1) {
    this.trail?.remove();
    this.trail = null;
    if (!way) return;
    const v = document.createElement('canvas');
    v.className = 'cat-bowl-back';
    v.dataset.way = String(way);
    this.trail = v;
    this.room.air.prepend(v);
    this.footsteps();
  }
  private footsteps() {
    const v = this.trail;
    if (!v) return;
    const way = Number(v.dataset.way);
    const L = this.room.ground();
    const from = this.x + way * 58 * this.z;
    const to = way < 0 ? L.l : L.r;
    const wide = Math.max(1, Math.abs(to - from));
    const s = this.z / 0.76;
    v.width = Math.round(wide * this.dpr);
    v.height = Math.round(22 * s * this.dpr);
    Object.assign(v.style, { width: `${wide}px`, height: `${22 * s}px` });
    const c = v.getContext('2d')!;
    c.scale(this.dpr * s, this.dpr * s);
    c.translate(0, 20);
    const w = wide / s;
    prints(c, way < 0 ? w - 4 : 4, way < 0 ? 0 : w);
    v.style.transform = `translate3d(${Math.min(from, to)}px, ${this.y - 20 * s}px, 0)`;
  }

  tick(dt: number, base: number) {
    // What it stands on hardly ever moves. Looking for it every time would cost as much as drawing her.
    this.t += dt;
    if (this.stood < 0.6 || this.t - this.looked > 0.09) {
      this.looked = this.t;
      const L = this.room.ground();
      this.end = L.r;
      this.foot = this.room.foot(L);
    }
    const x = this.end - 96 * base + this.off;
    // It comes up with what it stands on, as she does.
    const by = this.foot - this.y;
    const y = this.up > 0 && Math.abs(by) > 0.5 && Math.abs(by) < 200 ? this.y + by * (1 - Math.exp(-dt * 20)) : this.foot;
    const moved = Math.abs(x - this.x) > 0.4 || Math.abs(y - this.y) > 0.4;
    this.x = x;
    this.y = y;
    this.stood = moved ? 0 : this.stood + dt;
    const to = this.wanted ? 1 : 0;
    const was = this.up;
    this.up += Math.max(-dt * 4, Math.min(dt * 4, to - this.up));
    if (this.pushed) {
      const by = Math.sign(this.pushed) * Math.min(Math.abs(this.pushed), dt * 150);
      this.pushed -= by;
      this.off += by;
    }
    if (!this.up && was) this.off = 0;
    // It rocks a little, and stands still again.
    this.spin += (-this.shake * 520 - this.spin * 13) * dt;
    this.shake += this.spin * dt;
    const rocks = Math.abs(this.shake) + Math.abs(this.spin) > 0.02;
    if (!this.up && !was) return;
    if (moved || rocks || was !== this.up || this.t - this.set > 0.5) this.put();
    if (moved && this.trail) this.footsteps();
    if (this.trail) this.trail.style.opacity = String(this.up);
    // The hand that drew it shivers, like hers.
    if (this.up > 0 && this.t - this.drew > 0.16) this.draw();
  }
  private put() {
    this.set = this.t;
    const { z } = this;
    const k = this.up * this.up * (3 - 2 * this.up);
    const down = (1 - k) * H * z;
    const seen = this.up > 0 ? '' : 'hidden';
    this.root.style.visibility = this.face.style.visibility = seen;
    this.root.style.transform = `translate3d(${(this.x - X * z).toFixed(1)}px, ${(this.y - Y * z).toFixed(1)}px, 0)`;
    const rock = `rotate(${(this.shake * 6).toFixed(2)}deg)`;
    this.inner.style.transform = `translate3d(0, ${down.toFixed(1)}px, 0) ${rock}`;
    this.face.style.transform = `translate3d(${(this.x - X * z).toFixed(1)}px, ${(this.y - Y * z + down).toFixed(1)}px, 0) ${rock}`;
    // Nothing of it shows under what it stands on.
    this.face.style.clipPath = down ? `inset(0 0 ${Math.min(H * z, down + 0.01).toFixed(1)}px 0)` : '';
    this.root.style.clipPath = `inset(-60px -20px ${((H - Y) * z - 1).toFixed(1)}px -20px)`;
    this.face.style.zIndex = this.taken ? '32' : '';
  }
  draw() {
    this.drew = this.t;
    const t = performance.now() / 1000;
    [this.back, this.face].forEach((v, i) => {
      const c = v.getContext('2d')!;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, v.width, v.height);
      c.setTransform(this.z * this.dpr, 0, 0, this.z * this.dpr, X * this.z * this.dpr, Y * this.z * this.dpr);
      if (i) front(c, t);
      else behind(c, t, this.food);
    });
  }
  remove() {
    this.root.remove();
    this.face.remove();
    this.trail?.remove();
  }
}
