import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { isDesktop } from '../data/media';
import { settle } from '../data/keyboard';
import { byTouch } from '../data/pointer';
import { closeSheet, dismissToast, sheetOpen } from '../data/store';
import { backCloses } from '../router';
import { Icon } from './Icon';

/** True while a sheet plays its closing animation. */
export const SheetLeaving = createContext(false);

/** Open popups, the top one last: Escape closes that one. */
const stack: { close: () => unknown; back?: () => unknown; own?: boolean }[] = [];
backCloses(() => {
  const top = stack[stack.length - 1];
  if (!top || !(top.own || sheetOpen())) return false; // or already on its way out
  (top.back ?? top.close)();
  return true;
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close();
});

/** For something that covers part of a page: Escape and Back close it, like a popup. `on`: not when it's on its way out. */
export function useCloses(close: () => unknown, on = true) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!on) return;
    const me = { close: () => latest.current(), own: true };
    stack.push(me);
    return () => { stack.splice(stack.indexOf(me), 1); };
  }, [on]);
}
/** Is there anything open that Escape would close? */
export const anyOpen = () => stack.length > 0;

/** Ctrl+Enter (Cmd+Enter on a Mac) does what the popup's main button does, from anywhere in it. */
export function useCtrlEnter(run: () => void) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const level = stack.length;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      // Not again while the popup is closing, and not from one on top of it.
      if (!e.repeat && sheetOpen() && stack.length <= Math.max(1, level)) latest.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
export const CTRL_ENTER = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ Enter' : 'Ctrl+Enter';

/**
 * How big a popup is. On phones: `normal` is as tall as it needs, `tall` nearly the whole screen, and `full` and `side`
 * are pages of their own. On tablets and computers they're windows in the middle, and `side` is a panel by the menu.
 */
type SheetSize = 'normal' | 'tall' | 'full' | 'side';

/**
 * A popup. Close it with the ×, Escape, a click outside, by dragging the handle down (mouse or touch),
 * or on touch screens by swiping down anywhere once the content is scrolled to the top.
 * `onBack` goes back a step inside it: swiping right does that.
 * `onClose` can return false to stay open (it has something to ask first).
 */
export function Sheet({ label, title, children, size = 'normal', className = '', style, onBack, onClose = closeSheet }: {
  label: string; title?: ReactNode; children: ReactNode; size?: SheetSize; className?: string; style?: CSSProperties; onBack?: () => void; onClose?: () => unknown;
}) {
  const ref = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const drag = useRef<{ t: number; dy: number } | null>(null);
  const leaving = useContext(SheetLeaving);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const me = { close: () => closeRef.current(), back: () => (backRef.current ?? closeRef.current)() };
    if (!ref.current?.contains(prev)) ref.current?.focus({ preventScroll: true });
    stack.push(me);
    dismissToast(); // it would lie across the popup
    document.documentElement.classList.add('locked');
    return () => {
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) {
        document.documentElement.classList.remove('locked');
        settle();
      }
      // Back to where you were, but not into a text field on a phone: that would bring its keyboard up again.
      if (!(prev?.matches('input, textarea') && byTouch())) prev?.focus?.({ preventScroll: true });
    };
  }, []);

  // --- dragging, shared by the handle and touch swipes ---
  const begin = () => {
    drag.current = { t: performance.now(), dy: 0 };
    if (ref.current) ref.current.dataset.in = ''; // it has arrived: letting go mustn't play the entrance again
    ref.current?.classList.add('dragging');
    ref.current?.classList.remove('settle');
  };
  const moveTo = (raw: number) => {
    const d = drag.current;
    if (!d || !ref.current) return;
    d.dy = raw > 0 ? raw : raw / 6;
    ref.current.style.transform = `translateY(${d.dy}px)`;
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0.2, 1 - Math.max(0, d.dy) / 500));
  };
  const finish = (stay = false) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !ref.current) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    ref.current.classList.remove('dragging');
    if (!stay && (d.dy > 110 || (v > 0.6 && d.dy > 24)) && closeRef.current() !== false) return;
    ref.current.classList.add('settle');
    ref.current.style.transform = '';
    if (scrim.current) scrim.current.style.opacity = '';
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  const backRef = useRef(onBack);
  backRef.current = onBack;

  // Popup scrollbars show while scrolling, then fade.
  const fade = useRef(0);
  const onScroll = (e: { target: EventTarget }) => {
    const el = e.target as HTMLElement;
    el.classList.add('scrolling');
    window.clearTimeout(fade.current);
    fade.current = window.setTimeout(() => el.classList.remove('scrolling'), 900);
  };

  // Handle: works with a mouse, a pen or a finger.
  const startY = useRef(0);
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    startY.current = e.clientY;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // pointer already gone
    }
    begin();
  };
  const onMove = (e: PointerEvent) => {
    if (drag.current) moveTo(e.clientY - startY.current);
  };
  const onUp = () => finish();

  // Swipe down anywhere on the sheet (touch only), once whatever is under the finger is
  // scrolled to the top. Swiping up still scrolls the content as usual. Swiping right goes back a step.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let t: { x0: number; y0: number; x: number; y: number; at: number; down: boolean; back: boolean; on: 'down' | 'back' | null; edge: HTMLElement | null; moved: boolean } | null = null;
    const step = () => el.querySelector<HTMLElement>('.log-step');
    const start = (e: TouchEvent) => {
      t = null;
      if (e.touches.length !== 1 || isDesktop()) return;
      const target = e.target as HTMLElement;
      const { clientX: x, clientY: y } = e.touches[0];
      // From the very edge, the iPhone would leave the page behind the popup instead. Taps there still count, see end().
      const edge = x < 28 && e.cancelable ? target : null;
      if (edge) e.preventDefault();
      if (target.closest('.sheet-handle, [data-no-swipe]')) {
        if (edge) t = { x0: x, y0: y, x, y, at: e.timeStamp, down: false, back: false, on: null, edge, moved: false };
        return;
      }
      let down = !target.closest('input, textarea, select');
      for (let n: HTMLElement | null = target; down && n && n !== el; n = n.parentElement) down = n.scrollTop <= 0;
      // Not while moving the cursor in a field, or sliding a finger along the stars.
      const back = !!backRef.current && target !== document.activeElement && !target.closest('.star-input');
      if (down || back || edge) t = { x0: x, y0: y, x, y, at: e.timeStamp, down, back, on: null, edge, moved: false };
    };
    const move = (e: TouchEvent) => {
      if (!t) return;
      const dx = e.touches[0].clientX - t.x0;
      const dy = e.touches[0].clientY - t.y0;
      // It started as a pull down, but it's a swipe back after all.
      if (t.on === 'down' && t.back && dx > 20 && dx > dy) {
        finishRef.current(true);
        t.on = 'back';
        t.x = t.x0;
      }
      if (!t.on) {
        // A thumb swipes in an arc that often starts up or down, so wait until it's clear where it's going.
        if (Math.hypot(dx, dy) < 10) return;
        t.moved = true;
        if (t.back && dx > 0 && dx > Math.abs(dy)) t.on = 'back';
        else if (t.down && dy > Math.abs(dx)) {
          t.on = 'down';
          begin();
        } else {
          // Scrolling the content. A swipe can still turn out to go sideways, early on.
          if (!t.back || dx < -10 || Math.abs(dy) > 36) t = null;
          return;
        }
        t.x = t.x0 + dx;
        t.y = t.y0 + dy;
      }
      if (e.cancelable) e.preventDefault();
      if (t.on === 'down') {
        moveTo(e.touches[0].clientY - t.y);
        return;
      }
      const s = step();
      const x = Math.max(0, e.touches[0].clientX - t.x);
      if (!s) return;
      s.style.transition = 'none';
      s.style.transform = `translateX(${x}px)`;
      s.style.opacity = String(Math.max(0.2, 1 - x / el.clientWidth));
    };
    const end = (e: TouchEvent) => {
      const was = t;
      t = null;
      if (!was) return;
      if (was.on === 'down') {
        finishRef.current();
        return;
      }
      if (!was.on) {
        if (was.edge && e.type === 'touchend' && !was.moved) was.edge.matches('input, textarea') ? was.edge.focus() : was.edge.click();
        return;
      }
      const s = step();
      const x = (e.changedTouches[0]?.clientX ?? was.x0) - was.x0;
      const go = e.type === 'touchend' && (x > 80 || (x > 24 && x / Math.max(1, e.timeStamp - was.at) > 0.2));
      if (!s) {
        if (go) backRef.current?.();
        return;
      }
      s.style.transition = `transform ${go ? '.12s ease-out' : '.24s cubic-bezier(.2, .9, .25, 1)'}, opacity .12s`;
      s.style.transform = go ? `translateX(${el.clientWidth}px)` : '';
      s.style.opacity = go ? '0' : '';
      if (go) window.setTimeout(() => {
        backRef.current?.();
        // It stayed (it has something to ask first): put the step back.
        window.setTimeout(() => {
          if (s.isConnected) s.style.transform = s.style.opacity = '';
        }, 60);
      }, 110);
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, []);

  return (
    <>
      <div ref={scrim} className={`scrim ${size}${leaving ? ' leaving' : ''}`} onClick={() => void onClose()} />
      <div className={`sheet-wrap ${size}`}>
        <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} style={style}
          className={`sheet ${size} ${className}${leaving ? ' leaving' : ''}`} onScrollCapture={onScroll}>
          <div className="sheet-handle" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <span className="grabber" aria-hidden="true" />
          </div>
          {title !== undefined && (
            <div className="sheet-top">
              <h2 className="h-24">{title}</h2>
              <button type="button" className="ib" aria-label="Close" onClick={() => void onClose()}><Icon name="x" /></button>
            </div>
          )}
          {children}
        </section>
      </div>
    </>
  );
}

/** A popup on top of another one. It's kept while it slides away, and lives outside the one below, so they don't share touches. */
export function OnTop({ children }: { children: ReactNode }) {
  const last = useRef<ReactNode>(null);
  const [, rerender] = useState(0);
  const below = useContext(SheetLeaving);
  if (children) last.current = children;
  const open = !!children;
  useEffect(() => {
    if (open || !last.current) return;
    const t = window.setTimeout(() => {
      last.current = null;
      rerender((n) => n + 1);
    }, 220);
    return () => window.clearTimeout(t);
  }, [open]);
  if (!last.current) return null;
  return createPortal(<div className="on-top"><SheetLeaving.Provider value={!open || below}>{last.current}</SheetLeaving.Provider></div>, document.querySelector('.app')!);
}

/** A small menu by what opened it, on tablets and computers. */
/** `up`: it opens upwards from `y`, for a control low on the screen. `whole`: it rather covers its button than scrolls. */
export function Menu({ label, x, y, up, whole, width = 280, children, onClose = closeSheet }: { label: string; x: number; y: number; up?: boolean; whole?: boolean; width?: number; children: ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number; max: number } | null>(null);
  const leaving = useContext(SheetLeaving);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useLayoutEffect(() => {
    const el = ref.current!;
    const h = el.offsetHeight;
    const room = window.innerHeight - 12;
    // A long list scrolls under its button rather than sliding up over it, as long as there's a fair part of it to see.
    const top = y + h > room && (whole || room - y < 300) ? Math.max(12, room - h) : y;
    const left = Math.min(x, document.documentElement.clientWidth - width - 12);
    // Its lower edge stays put, so it grows upwards when what's in it arrives.
    setAt(up ? { left, bottom: window.innerHeight - y, max: Math.min(400, y - 12) } : { left, top, max: Math.min(560, room - top) });
  }, [x, y, up, whole, width]);
  // Where the arrow keys start: what's chosen now, or the first one. Only once it has its place: nothing hidden takes the focus.
  const placed = !!at;
  useLayoutEffect(() => {
    const el = ref.current!;
    if (placed && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[aria-checked="true"], [aria-pressed="true"]') ?? el.querySelector<HTMLElement>('button:not(:disabled)'))?.focus({ preventScroll: true });
  }, [placed]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const me = { close: () => closeRef.current() };
    stack.push(me);
    return () => {
      stack.splice(stack.indexOf(me), 1);
      if (prev && document.contains(prev) && !prev.closest('.menu')) prev.focus({ preventScroll: true });
    };
  }, []);
  return (
    <>
      <div className="menu-off" onClick={onClose} />
      <div ref={ref} role="dialog" aria-label={label} className={`menu${leaving ? ' leaving' : ''}`} style={{ width, left: at?.left ?? x, top: at ? at.top : y, bottom: at?.bottom, maxHeight: at?.max, visibility: at ? undefined : 'hidden' }}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')];
          all[(all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
        }}>
        {children}
      </div>
    </>
  );
}
