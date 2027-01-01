// Drag a cover onto another place. Mouse: press and move. Touch: press and hold, then move.
// Places are marked with data-drag-id. The cover you hold follows the pointer, a bit bigger, and after
// the drop everything that moved slides to its new place.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTakes } from './takes';

export interface DragSwapOptions {
  /** Can what's at `from` be dropped on `to`? */
  canDrop: (from: string, to: string) => boolean;
  /** Does it. Returns where the cover you dropped is now, and where the one it took the place of went. */
  onDrop: (from: string, to: string) => { mine: string; theirs?: string };
  /** Takes albums from other panels: which place is this one at? */
  from?: (albumId: string) => string;
}

export interface DragState {
  id: string;
  over: string | null;
}

const HOLD_MS = 300; // touch: how long to hold before the cover lifts
const MOUSE_SLOP = 5;
const TOUCH_SLOP = 10; // touch: moving further than this before the hold ends means scrolling
const EASE = 'cubic-bezier(.2, .9, .25, 1)';

/** What a drop changes already goes to its place from here. */
let dropping = false;
export const isDropping = () => dropping;

/** Those you can see: the tabs behind a page stay loaded, with places of their own. */
const places = (which = '') => [...document.querySelectorAll<HTMLElement>(`[data-drag-id${which}]`)].filter((el) => el.getClientRects().length);
const placeOf = (id: string) => places(`="${CSS.escape(id)}"`)[0];
/** The grid and the reserve as a whole have no cover of their own, only their albums do. `log`: the one in the popup to log it. */
const coverAt = (id: string) => (id === 'log' ? document.querySelector<HTMLElement>('.log-art .cover') : id === 'none' || id === 'any' || id === 'reserve' ? null : placeOf(id)?.querySelector<HTMLElement>('.cover') ?? null);

export function useDragSwap(opts: DragSwapOptions) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  /** The nearest place that takes it: an album in a grid can be a place itself, and so can the grid around it. */
  const under = (id: string, x: number, y: number): string | null => {
    let el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drag-id]');
    while (el && el.dataset.dragId !== id && !optsRef.current.canDrop(id, el.dataset.dragId!)) el = el.parentElement?.closest<HTMLElement>('[data-drag-id]');
    const to = el?.dataset.dragId;
    return to && to !== id ? to : null;
  };

  /** Lets go of it there, or back where it was. */
  const land = (id: string, to: string | null, g: HTMLElement) => {
    if (!to) {
      flushSync(() => setDrag(null)); // back where it came from
      flyTo(g, coverAt(id));
      return;
    }
    const other = coverAt(to);
    const otherAt = other?.getBoundingClientRect();
    const otherCopy = other && otherAt ? copyOf(other, otherAt.width) : null;
    if (otherCopy && otherAt) otherCopy.style.transform = `translate3d(${otherAt.left}px, ${otherAt.top}px, 0)`;
    const before = new Map<string, DOMRect>();
    places().forEach((el) => before.set(el.dataset.dragId!, el.getBoundingClientRect()));
    let now: ReturnType<DragSwapOptions['onDrop']>;
    dropping = true;
    flushSync(() => {
      setDrag(null);
      now = optsRef.current.onDrop(id, to);
    });
    dropping = false;
    // Everything else that moves because of it slides into place.
    places().forEach((el) => {
      const key = el.dataset.dragId!;
      const was = before.get(key);
      if (!was || key === now.mine || key === now.theirs) return;
      const is = el.getBoundingClientRect();
      const dx = was.left - is.left;
      const dy = was.top - is.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 360, easing: EASE });
    });
    flyTo(g, coverAt(now!.mine));
    if (otherCopy) flyTo(otherCopy, now!.theirs ? coverAt(now!.theirs) : null);
  };

  const onPointerDown = (id: string) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || stop.current) return;
    const cover = coverAt(id);
    if (!cover) return;
    const touch = e.pointerType !== 'mouse';
    const pid = e.pointerId;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let x = x0;
    let y = y0;
    let lifted = false;
    let over: string | null = null;
    let ghost: HTMLElement | null = null;
    let offX = 0;
    let offY = 0;
    let raf = 0;
    let hold = 0;

    const place = () => {
      if (ghost) ghost.style.transform = `translate3d(${x - offX}px, ${y - offY}px, 0)`;
    };

    const findTarget = () => {
      const next = under(id, x, y);
      if (next === over) return;
      over = next;
      setDrag({ id, over });
    };

    // Scroll the page when the pointer nears the top or bottom edge. Some pages scroll in a frame of their own.
    const frame = cover.closest<HTMLElement>('.frame-scroll');
    const scrolled = () => (frame ? frame.scrollTop : window.scrollY);
    const tick = () => {
      const edge = 96;
      // A place pinned along the bottom takes that edge, so scrolling starts above it.
      const dock = document.querySelector<HTMLElement>('[data-drag-dock]');
      const beside = !dock || x < dock.offsetLeft || x > dock.offsetLeft + dock.offsetWidth;
      const bottom = beside ? window.innerHeight - (touch ? 90 : 0) : dock.offsetTop;
      let dy = 0;
      if (y < edge) dy = -Math.ceil(((edge - y) / edge) * 16);
      else if (y > bottom - edge && (beside || y < bottom)) dy = Math.ceil(((y - (bottom - edge)) / edge) * 16);
      if (dy) {
        const before = scrolled();
        (frame ?? window).scrollBy(0, dy);
        if (scrolled() !== before) findTarget();
      }
      raf = requestAnimationFrame(tick);
    };

    const lift = () => {
      lifted = true;
      window.getSelection()?.removeAllRanges();
      const r = cover.getBoundingClientRect();
      const size = Math.round(Math.max(r.width * 1.15, Math.min(r.width * 1.4, r.width + 22)));
      offX = Math.min(1, Math.max(0, (x - r.left) / r.width)) * size;
      offY = Math.min(1, Math.max(0, (y - r.top) / r.height)) * size;
      ghost = copyOf(cover, size);
      ghost.classList.add('held');
      document.documentElement.classList.add('is-dragging');
      navigator.vibrate?.(10);
      place();
      setDrag({ id, over: null });
      raf = requestAnimationFrame(tick);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      x = ev.clientX;
      y = ev.clientY;
      if (!lifted) {
        const d = Math.hypot(x - x0, y - y0);
        if (touch) {
          if (d > TOUCH_SLOP) end(); // a scroll, not a hold
          return;
        }
        if (d < MOUSE_SLOP) return;
        lift();
      }
      place();
      findTarget();
    };

    // While a cover is lifted on touch, the page mustn't scroll under the finger.
    const noScroll = (ev: TouchEvent) => {
      if (lifted) ev.preventDefault();
    };
    const no = (ev: Event) => ev.preventDefault();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && lifted) {
        ev.stopPropagation();
        over = null;
        finish();
      }
    };

    const end = () => {
      window.clearTimeout(hold);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('touchmove', noScroll);
      document.removeEventListener('contextmenu', no);
      document.removeEventListener('selectstart', no);
      document.documentElement.classList.remove('is-dragging');
      stop.current = null;
    };

    const finish = () => {
      const to = over;
      const g = ghost;
      end();
      if (!g) return;
      // The click that follows pointerup would open the album; this drag wasn't a click.
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);

      land(id, to, g);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      if (lifted) finish();
      else end();
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      over = null;
      if (lifted) finish();
      else end();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    // Dragging would otherwise select text across the page and leave a highlight behind.
    document.addEventListener('selectstart', no);
    if (touch) {
      document.addEventListener('touchmove', noScroll, { passive: false });
      document.addEventListener('contextmenu', no);
      hold = window.setTimeout(lift, HOLD_MS);
    }
    stop.current = () => {
      ghost?.remove();
      end();
    };
  };

  // One that's carried here from another panel. `from`: the place it has here already, or the one for what's new.
  const live = useRef<string | null>(null);
  useTakes({
    over: (albumId, x, y) => {
      const id = optsRef.current.from?.(albumId);
      if (!id) return false;
      const over = (live.current = under(id, x, y));
      setDrag((was) => (was?.id === id && was.over === over ? was : { id, over }));
      return true;
    },
    out: () => setDrag(null),
    take: (albumId, g) => land(optsRef.current.from!(albumId), live.current, g)
  });

  return { drag, onPointerDown };
}

/** A copy of a cover that floats over the page. */
export function copyOf(cover: HTMLElement, size: number): HTMLElement {
  const g = cover.cloneNode(true) as HTMLElement;
  g.removeAttribute('data-album');
  g.className = 'cover drag-ghost';
  g.style.cssText = `width: ${size}px; height: ${size}px`;
  document.body.appendChild(g);
  return g;
}

/** Slide a copy to the real cover's place, then show the real one. With nowhere to go, it fades. `rides`: what the real one is in, when that's still on its way up. */
export function flyTo(g: HTMLElement, real: HTMLElement | null, rides?: HTMLElement) {
  const from = g.style.transform;
  g.classList.remove('held');
  const done = (a: Animation) => {
    a.onfinish = a.oncancel = () => {
      if (real) real.style.visibility = '';
      g.remove();
    };
  };
  if (!real) return done(g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }));
  real.style.visibility = 'hidden';
  const to = real.getBoundingClientRect();
  // Where that's going to be, not where it is.
  if (rides) to.y += (rides.offsetParent?.getBoundingClientRect().top ?? 0) + rides.offsetTop - rides.getBoundingClientRect().top;
  done(g.animate([{ transform: from }, { transform: `translate3d(${to.left}px, ${to.top}px, 0) scale(${to.width / g.offsetWidth})` }], { duration: 380, easing: EASE, fill: 'forwards' }));
}
