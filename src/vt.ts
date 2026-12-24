// The cover you tap grows into the cover on the page it opens, and shrinks back into its place when you go back.

import { fetchCover } from './data/pictures';

const NAME = 'cover-active';
interface Tapped {
  el: HTMLElement;
  album: string;
  /** Where on its page, as an album can be there twice (calendar and best rated, say). */
  slot: string;
}
let tapped: Tapped | null = null;
let active: Tapped | null = null;
/** What opened each page in the history, so going back finds the same cover again. */
const opened = new Map<number, Tapped | null>();

/** The cover under the pointer, or the one beside the words there. */
function coverAt(target: EventTarget | null): HTMLElement | null {
  for (let el = target as Element | null; el && el !== document.body && el.matches; el = el.parentElement) {
    if (el.matches('[data-album]')) return el as HTMLElement;
    const covers = el.querySelectorAll<HTMLElement>('[data-album]');
    if (covers.length) return covers.length === 1 ? covers[0] : null;
  }
  return null;
}
document.addEventListener('click', (e) => {
  const el = coverAt(e.target);
  tapped = el && { el, album: el.dataset.album!, slot: el.dataset.slot! };
}, true);

// Its big picture is fetched as soon as you point at it or put a finger on it, so it's there when the page opens.
const fetchFor = (target: EventTarget | null) => {
  const el = coverAt(target);
  if (el) fetchCover(el.dataset.album!);
};
document.addEventListener('pointerdown', (e) => fetchFor(e.target), { capture: true, passive: true });
let pointing = 0;
document.addEventListener('pointerover', (e) => {
  window.clearTimeout(pointing);
  if (e.pointerType === 'mouse') pointing = window.setTimeout(() => fetchFor(e.target), 60);
}, { capture: true, passive: true });

/** Resolves when the opened page's cover is sharp, or after a moment if the connection is slow. */
export async function coverReady() {
  const img = [...document.querySelectorAll<HTMLElement>('[data-slot="post"]')].find(seen)?.querySelector<HTMLImageElement>('img[data-opening]');
  if (img) await Promise.race([img.decode().catch(() => {}), new Promise((done) => setTimeout(done, 300))]);
}

/** A new page opens, as this entry in the history. */
export function opens(entry: number) {
  active = tapped;
  opened.set(entry, tapped);
  tapped = null;
}
/** Back or forward between this entry and the one before it. */
export const returns = (entry: number) => {
  active = opened.get(entry) ?? null;
};

const seen = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
};
const find = (album: string, slot: string) => [...document.querySelectorAll<HTMLElement>(`[data-album="${CSS.escape(album)}"][data-slot="${slot}"]`)].find(seen);

let named: HTMLElement | null = null;
/** The back arrow that lies on a page's cover. It's a layer of its own above the moving one, and fades (styles.css). */
let arrow: HTMLElement | null = null;
let moves: Animation[] = [];
/** Marks the cover that moves, the page's own or the one you tapped, and says where it is. */
export function markCover(own: boolean): DOMRect | null {
  unmarkCover();
  if (!active) return null;
  const { el, album, slot } = active;
  named = (own ? find(album, 'post') : el.isConnected && seen(el) ? el : find(album, slot)) ?? null;
  if (!named) return null;
  named.style.setProperty('view-transition-name', NAME);
  arrow = [...document.querySelectorAll<HTMLElement>('.bar.over, .back-box')].find(seen) ?? null;
  arrow?.style.setProperty('view-transition-name', 'cover-back');
  return named.getBoundingClientRect();
}
export function unmarkCover() {
  named?.style.removeProperty('view-transition-name');
  arrow?.style.removeProperty('view-transition-name');
  named = arrow = null;
  moves.forEach((m) => m.cancel());
  moves = [];
}

/** How much of the (square) picture a cover shows, when its place isn't square. */
const side = (r: DOMRect) => Math.max(r.width, r.height);

/**
 * The picture moves and grows as one piece, from its old place to its new one. That's only moving and scaling, which the
 * graphics card does by itself; sizing it would redraw the page for every frame. Where one of the places cuts off some
 * of the picture (a wide window), the cut opens or closes on the way.
 */
export function moveCover(from: DOMRect, to: DOMRect) {
  const root = document.documentElement;
  const k = side(to) / side(from);
  const [w, h] = [from.width * k, from.height * k]; // the old place, as large as the new one
  const how = { duration: 420, easing: 'cubic-bezier(.32, .72, 0, 1)', fill: 'both' } as const;
  moves = [root.animate(
    [{ transform: `translate(${from.left + (from.width - to.width / k) / 2}px, ${from.top + (from.height - to.height / k) / 2}px) scale(${1 / k})` }, { transform: `translate(${to.left}px, ${to.top}px) scale(1)` }],
    { ...how, pseudoElement: `::view-transition-group(${NAME})` }
  )];
  if (Math.abs(w - to.width) < 3 && Math.abs(h - to.height) < 3) return;
  root.dataset.cut = '';
  root.style.setProperty('--old-w', `${w}px`);
  root.style.setProperty('--old-h', `${h}px`);
  moves.push(root.animate([{ clipPath: `inset(${(to.height - h) / 2}px ${(to.width - w) / 2}px)` }, { clipPath: 'inset(0px 0px)' }], { ...how, pseudoElement: `::view-transition-image-pair(${NAME})` }));
}
