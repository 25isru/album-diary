// Drag one row onto another to swap them. Mouse: press and move. Touch: press and hold, then move.
// Rows are marked with data-drag-id; the row being dragged follows the pointer as a lifted copy,
// and after the drop both rows fly to their new places.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';

export interface DragSwapOptions {
  /** Can the row `from` be dropped on the row `to`? */
  canDrop: (from: string, to: string) => boolean;
  /** Badge on the lifted row while it's over `to`: what will happen. */
  badge: (from: string, to: string) => { text: string; icon: string };
  onDrop: (from: string, to: string) => void;
  /**
   * Slots: ids name fixed places (calendar days) and the contents move between them.
   * Otherwise ids name the items themselves (list rows), which move around.
   */
  slots?: boolean;
  /** Targets that don't swap but open something (a picker): the lifted row fades away into them. */
  opensSomething?: (to: string) => boolean;
  /** Slots only: does this place hold something (that will move to the other place)? */
  occupied?: (id: string) => boolean;
}

export interface DragState {
  id: string;
  over: string | null;
}

const svg = (d: string) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/** Icons for the badge on a lifted row. */
export const BADGE_CAL = svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>');
export const BADGE_CAL_X = svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4"/>');

const HOLD_MS = 300; // touch: how long to hold before the row lifts
const MOUSE_SLOP = 5;
const TOUCH_SLOP = 10; // touch: moving further than this before the hold ends means scrolling
const EASE = 'cubic-bezier(.2, .9, .25, 1)';

const rowOf = (id: string) => document.querySelector<HTMLElement>(`[data-drag-id="${CSS.escape(id)}"]`);

export function useDragSwap(opts: DragSwapOptions) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const onPointerDown = (id: string) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || stop.current) return;
    const row = rowOf(id);
    if (!row) return;
    const touch = e.pointerType !== 'mouse';
    const pid = e.pointerId;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let x = x0;
    let y = y0;
    let lifted = false;
    let over: string | null = null;
    let ghost: HTMLElement | null = null;
    let badge: HTMLElement | null = null;
    let offX = 0;
    const noSelect = (ev: Event) => ev.preventDefault();
    let offY = 0;
    let raf = 0;
    let hold = 0;

    const place = () => {
      if (ghost) ghost.style.transform = `translate3d(${x - offX}px, ${y - offY}px, 0)`;
    };

    const findTarget = () => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drag-id]');
      const to = el?.dataset.dragId ?? null;
      const next = to && to !== id && optsRef.current.canDrop(id, to) ? to : null;
      if (next === over) return;
      over = next;
      setDrag({ id, over });
      if (badge) {
        if (next) {
          const b = optsRef.current.badge(id, next);
          badge.innerHTML = `${b.icon}<span></span>`;
          badge.lastElementChild!.textContent = b.text;
        }
        badge.classList.toggle('on', !!next);
      }
    };

    // Scroll the page when the pointer nears the top or bottom edge.
    const tick = () => {
      const edge = 96;
      const bottom = window.innerHeight - (touch ? 120 : 0);
      let dy = 0;
      if (y < edge) dy = -Math.ceil(((edge - y) / edge) * 16);
      else if (y > bottom - edge) dy = Math.ceil(((y - (bottom - edge)) / edge) * 16);
      if (dy) {
        const before = window.scrollY;
        window.scrollBy(0, dy);
        if (window.scrollY !== before) findTarget();
      }
      raf = requestAnimationFrame(tick);
    };

    const lift = () => {
      lifted = true;
      window.getSelection()?.removeAllRanges();
      const r = row.getBoundingClientRect();
      offX = x - r.left;
      offY = y - r.top;
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.style.width = `${r.width}px`;
      ghost.style.height = `${r.height}px`;
      const copy = cloneRow(row, 'drag-card');
      badge = document.createElement('span');
      badge.className = 'drag-badge';
      copy.appendChild(badge);
      ghost.appendChild(copy);
      document.body.appendChild(ghost);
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

    // While a row is lifted on touch, the page mustn't scroll under the finger.
    const noScroll = (ev: TouchEvent) => {
      if (lifted) ev.preventDefault();
    };
    const noMenu = (ev: Event) => ev.preventDefault();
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
      document.removeEventListener('contextmenu', noMenu);
      document.removeEventListener('selectstart', noSelect);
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

      if (!to) {
        // Back where it came from.
        flushSync(() => setDrag(null));
        flyTo(g, row.getBoundingClientRect(), row);
        return;
      }
      if (optsRef.current.opensSomething?.(to)) {
        flushSync(() => setDrag(null));
        const fade = g.animate([{ opacity: 1, transform: g.style.transform }, { opacity: 0, transform: `${g.style.transform} scale(.92)` }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
        fade.onfinish = fade.oncancel = () => g.remove();
        optsRef.current.onDrop(id, to);
        return;
      }
      const ghostAt = { x: x - offX, y: y - offY };
      const otherFrom = rowOf(to)?.getBoundingClientRect();
      const { slots = false, occupied } = optsRef.current;
      const toHadSomething = slots ? (occupied ? occupied(to) : true) : true;
      // Everything else that moves because of the swap slides into place.
      const before = new Map<string, DOMRect>();
      document.querySelectorAll<HTMLElement>('[data-drag-id]').forEach((el) => before.set(el.dataset.dragId!, el.getBoundingClientRect()));
      flushSync(() => {
        setDrag(null);
        optsRef.current.onDrop(id, to);
      });
      if (!slots) document.querySelectorAll<HTMLElement>('[data-drag-id]').forEach((el) => {
        const key = el.dataset.dragId!;
        if (key === id || key === to) return;
        const was = before.get(key);
        if (!was) return;
        const now = el.getBoundingClientRect();
        const dy = was.top - now.top;
        const dx = was.left - now.left;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 360, easing: EASE });
      });
      // Both rows fly from where they were to where they are now, already showing their new days.
      // Rows move with their item; with slots, what was dragged now sits at `to` and the other thing at `id`.
      const mine = rowOf(slots ? to : id);
      const theirs = toHadSomething ? rowOf(slots ? id : to) : null;
      if (mine) flyTo(copyOf(mine, ghostAt.x, ghostAt.y, true), mine.getBoundingClientRect(), mine);
      g.remove();
      if (theirs && otherFrom) flyTo(copyOf(theirs, otherFrom.left, otherFrom.top, false), theirs.getBoundingClientRect(), theirs);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      if (!lifted) return end();
      finish();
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
    document.addEventListener('selectstart', noSelect);
    if (touch) {
      document.addEventListener('touchmove', noScroll, { passive: false });
      document.addEventListener('contextmenu', noMenu);
      hold = window.setTimeout(lift, HOLD_MS);
    }
    stop.current = () => {
      ghost?.remove();
      end();
    };
  };

  return { drag, onPointerDown };
}

/** A fixed copy of a row at (x, y); `held` keeps it lifted, as if still in the hand. */
function copyOf(row: HTMLElement, x: number, y: number, held: boolean): HTMLElement {
  const r = row.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'drag-ghost';
  g.style.width = `${r.width}px`;
  g.style.height = `${r.height}px`;
  g.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  const copy = cloneRow(row, held ? 'drag-card held' : 'drag-card flat');
  g.appendChild(copy);
  document.body.appendChild(g);
  return g;
}

/** A copy of a row for dragging or flying: same look, no ids, no drag state. */
function cloneRow(row: HTMLElement, cls: string): HTMLElement {
  const copy = row.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-drag-id');
  copy.removeAttribute('id');
  copy.classList.remove('drag-src', 'drop-over');
  copy.classList.add(...cls.split(' '));
  copy.querySelectorAll<HTMLElement>('[style]').forEach((el) => { el.style.viewTransitionName = ''; });
  copy.querySelectorAll('.drop-swap').forEach((el) => el.remove());
  return copy;
}

/** Slide a copy to a row's place, then show the real row. */
function flyTo(g: HTMLElement, to: DOMRect, real: HTMLElement | null) {
  if (real) real.style.visibility = 'hidden';
  g.classList.add('landing');
  const from = g.style.transform;
  const dest = `translate3d(${to.left}px, ${to.top}px, 0)`;
  const anim = g.animate([{ transform: from }, { transform: dest }], { duration: 380, easing: EASE, fill: 'forwards' });
  anim.onfinish = anim.oncancel = () => {
    if (real) real.style.visibility = '';
    g.remove();
  };
}
