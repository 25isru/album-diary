import { Component, createRef, useEffect, useRef, useState, type ReactNode } from 'react';
import { copyOf, flyTo, isDropping } from './useDragSwap';

// Nothing on the screen just stops being there. What goes away you see go, what comes you see come, and what was around it
// moves over. All of it is only position and opacity, so a phone does it without the page's help.

export const EASE = 'cubic-bezier(.2, .9, .25, 1)';
const AWAY = 'cubic-bezier(.4, 0, 1, 1)';
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What there is, or what there was for as long as it takes to leave. `leaving`: it's on its way out. */
export function useLeaving<T>(now: T | null | undefined | false, ms = 200): { it: T | null; leaving: boolean } {
  const last = useRef<T | null>(null);
  const [, again] = useState(0);
  if (now) last.current = now;
  const gone = !now && last.current !== null;
  useEffect(() => {
    if (!gone) return;
    const t = window.setTimeout(() => {
      last.current = null;
      again((n) => n + 1);
    }, calm() ? 0 : ms);
    return () => window.clearTimeout(t);
  }, [gone, ms]);
  return { it: now || last.current, leaving: gone };
}

type Places = Map<HTMLElement, DOMRect>;
/** Where everything in there is, as far as you can see it. */
function places(box: HTMLElement): Places {
  const at: Places = new Map();
  const h = window.innerHeight;
  for (const e of box.children) {
    if ((e as HTMLElement).dataset.gone !== undefined) continue;
    const r = e.getBoundingClientRect();
    if (r.height && r.bottom > -h / 2 && r.top < h * 1.5) at.set(e as HTMLElement, r);
  }
  return at;
}
/** Each one's own movement, so the next one starts from where it is and not from where it was going. */
const going = new WeakMap<Element, Animation>();
export function move(e: HTMLElement, from: Keyframe, how: KeyframeAnimationOptions = {}) {
  going.get(e)?.cancel();
  const a = e.animate([from, { transform: 'none', ...(from.opacity !== undefined && { opacity: 1 }) }], { duration: 280, easing: EASE, ...how });
  going.set(e, a);
  return a;
}
/** It isn't in the page any more. This puts it back where it was, only to look at, until it's out of sight. */
export function leave(e: HTMLElement, was: DOMRect, box: HTMLElement, to: Keyframe, how: KeyframeAnimationOptions = {}) {
  going.get(e)?.cancel();
  const o = box.getBoundingClientRect();
  e.dataset.gone = '';
  e.inert = true;
  Object.assign(e.style, { position: 'absolute', margin: '0', boxSizing: 'border-box', width: `${was.width}px`, height: `${was.height}px`, left: `${was.left - o.left - box.clientLeft}px`, top: `${was.top - o.top - box.clientTop}px`, pointerEvents: 'none' });
  box.append(e);
  const a = e.animate([{}, to], { duration: 180, easing: AWAY, fill: 'forwards', ...how });
  a.onfinish = a.oncancel = () => e.remove();
}

interface MovesProps {
  /** Only when this changes does it look. */
  of: unknown;
  children: ReactNode;
  className?: string;
  box?: { current: HTMLDivElement | null };
  /** Once it has changed, before anything moves: for putting the scrolling right. */
  first?: (was: Places) => void;
  /** Something new after the last one comes up from below it, like a message does. */
  rises?: boolean;
  /** Small things that jump into place. Also the first one. */
  pops?: boolean;
  busy?: boolean;
}
/** A list where things come, go and change places. The styles have to make it `position: relative`. */
export class Moves extends Component<MovesProps> {
  private own = createRef<HTMLDivElement>();
  private get box() { return (this.props.box ?? this.own).current; }
  override getSnapshotBeforeUpdate(prev: MovesProps): Places | null {
    return prev.of !== this.props.of && this.box?.getClientRects().length ? places(this.box) : null;
  }
  override componentDidUpdate(_: MovesProps, __: unknown, was: Places | null) {
    const box = this.box;
    if (!was || !box) return;
    for (const e of box.children) going.get(e)?.cancel();
    this.props.first?.(was);
    if (calm() || (!was.size && !this.props.pops)) return;
    const last = [...was.keys()].filter((e) => e.parentNode === box).at(-1);
    let after = false;
    // Measured all at once, and only then moved: otherwise every one would be laid out again.
    const now = [...box.children].filter((e) => (e as HTMLElement).dataset.gone === undefined).map((e) => [e as HTMLElement, e.getBoundingClientRect()] as const);
    const h = window.innerHeight;
    for (const [e, r] of now) {
      const from = was.get(e);
      if (e === last) after = true;
      const seen = r.height && r.bottom > 0 && r.top < h;
      if (from) {
        const [x, y] = [from.left - r.left, from.top - r.top];
        if ((seen || (from.bottom > 0 && from.top < h)) && Math.hypot(x, y) > 0.5) move(e, { transform: `translate(${x}px, ${y}px)` });
      } else if (!seen) continue;
      else if (this.props.pops) move(e, { opacity: 0, transform: 'scale(.3) rotate(-16deg)' }, { duration: 340, easing: 'cubic-bezier(.2, 1.7, .4, 1)' });
      else move(e, this.props.rises && after ? { transform: `translateY(${Math.min(r.height + 14, 240)}px)` } : { opacity: 0, transform: 'scale(.94)' });
    }
    for (const [e, r] of was) if (e.parentNode !== box) leave(e, r, box, { opacity: 0, transform: 'scale(.92)' });
  }
  override render() {
    const { className, children, busy } = this.props;
    return <div ref={this.props.box ?? this.own} className={className} aria-busy={busy || undefined}>{children}</div>;
  }
}

/** Measures something right before the page changes, and gets to do something with it right after. */
export class Around<T> extends Component<{ of: unknown; before: () => T; after: (was: T) => void }> {
  override getSnapshotBeforeUpdate(prev: { of: unknown }): { was: T } | null {
    return prev.of !== this.props.of ? { was: this.props.before() } : null;
  }
  override componentDidUpdate(_: unknown, __: unknown, got: { was: T } | null) {
    if (got) this.props.after(got.was);
  }
  override render() {
    return null;
  }
}

interface Lay { page: HTMLElement; at: Map<HTMLElement, { r: DOMRect; in: HTMLElement }>; covers: Map<string, { e: HTMLElement; r: DOMRect }[]> }
/** Everything on a page that can move, and the covers in it. Only what you can see, or nearly. */
function lay(page: HTMLElement, what: string): Lay {
  const all: Lay = { page, at: new Map(), covers: new Map() };
  const h = window.innerHeight;
  for (const e of page.querySelectorAll<HTMLElement>(what)) {
    if (e.dataset.gone !== undefined || e.closest('[data-gone]')) continue;
    const r = e.getBoundingClientRect();
    if (!r.height || r.bottom < -h / 2 || r.top > h * 1.5) continue;
    all.at.set(e, { r, in: e.parentElement! });
    for (const c of e.querySelectorAll<HTMLElement>('.cover[data-album]')) {
      const id = c.dataset.album!;
      all.covers.set(id, [...(all.covers.get(id) ?? []), { e: c, r: c.getBoundingClientRect() }]);
    }
  }
  return all;
}
/**
 * For a page with more on it than one list: what comes, goes or makes room when `of` changes. An album that goes from one
 * place to another goes there. `what` are the pieces that move as one. `swap`: they take each other's place, so the old one
 * lies over the new one until it's gone.
 */
export function Settles({ of, what, swap }: { of: string; what: string; swap?: boolean }) {
  const here = useRef<HTMLElement>(null);
  return (
    <>
      <i ref={here} hidden />
      <Around of={of} before={() => {
        const page = here.current?.closest<HTMLElement>('.page');
        return page?.getClientRects().length && !isDropping() && !calm() ? lay(page, what) : null;
      }} after={(was) => {
        if (!was?.page.isConnected) return;
        const now = lay(was.page, what);
        const flown = new Set<HTMLElement>();
        for (const [id, before] of was.covers) {
          const from = before.find((c) => !c.e.isConnected);
          const to = from && now.covers.get(id)?.filter((c) => !before.some((b) => b.e === c.e)).sort((a, b) => b.r.width - a.r.width)[0];
          if (!from || !to) continue;
          const size = Math.max(from.r.width, to.r.width);
          const ghost = copyOf(from.e, size);
          ghost.style.transform = `translate3d(${from.r.left}px, ${from.r.top}px, 0) scale(${from.r.width / size})`;
          flyTo(ghost, to.e);
          from.e.style.visibility = 'hidden';
          flown.add(from.e).add(to.e);
        }
        const carried = (e: HTMLElement) => [...flown].some((c) => e.contains(c));
        for (const [e, { r }] of now.at) {
          const from = was.at.get(e)?.r;
          if (from) {
            const [x, y] = [from.left - r.left, from.top - r.top];
            if (Math.hypot(x, y) > 0.5) move(e, { transform: `translate(${x}px, ${y}px)` }, { duration: 320 });
          } else if (swap) for (const c of e.children) c.animate({ opacity: [0, 1] }, { duration: 180, delay: 90, fill: 'backwards' });
          else if (!carried(e)) move(e, { opacity: 0, transform: 'scale(.94)' });
        }
        for (const [e, { r, in: box }] of was.at) {
          if (e.isConnected || (!swap && carried(e))) continue;
          // Its words are gone before the new ones come: only the colours run into each other.
          if (swap) for (const c of e.children) c.animate({ opacity: [1, 0] }, { duration: 100, fill: 'forwards' });
          const over = !box.isConnected ? was.page : getComputedStyle(box).position === 'static' ? (box.offsetParent as HTMLElement | null) ?? was.page : box;
          leave(e, r, over, swap ? { opacity: 0 } : { opacity: 0, transform: 'scale(.94)' }, swap ? { duration: 260, easing: 'ease-out' } : { duration: 130 });
        }
      }} />
    </>
  );
}

// A cover that's on its way: from where you tapped it, or let go of it, to where it comes up next.
let flying: { ghost: HTMLElement; at: number } | null = null;
/** This one is about to go. `size`: how large it gets, or was, so it's sharp. */
export function takesOff(cover: Element | null | undefined, size: number) {
  flying?.ghost.remove();
  flying = null;
  const r = cover?.getBoundingClientRect();
  if (!r?.width || calm()) return;
  const ghost = copyOf(cover as HTMLElement, size);
  ghost.style.transform = `translate3d(${r.left}px, ${r.top}px, 0) scale(${r.width / size})`;
  carries(ghost);
}
/** One that was in your hand already. */
export function carries(ghost: HTMLElement) {
  const mine = (flying = { ghost, at: performance.now() });
  // Nothing came of it.
  window.setTimeout(() => {
    if (flying !== mine) return;
    flying = null;
    ghost.remove();
  }, 400);
}
/** Is one on its way here? Then it's yours. */
export function lands(): HTMLElement | null {
  const g = flying?.ghost ?? null;
  flying = null;
  return g;
}
