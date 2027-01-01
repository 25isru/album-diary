import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { byPanels, show } from '../router';
import { demo } from './demo';
import { canDock, type Breakpoint } from './media';
import { alsoHere, didStep } from './sizes';

// On a computer, several pages next to each other: split the window, put any page anywhere, pull the lines between them.
// For now only in the demo. Which ones there are is a tree: a panel, or two of those beside or above each other.

export interface Panel { id: number }
export interface Split { id: number; dir: 'row' | 'col'; at: number; a: Tree; b: Tree }
export type Tree = Panel | Split;
export interface Box { x: number; y: number; w: number; h: number }
export type Side = 'left' | 'right' | 'top' | 'bottom' | 'middle';
/** Where something goes: on a side of a panel or in its middle, or along a side of the whole window (`on` is null). */
export interface Place { on: number | null; side: Side }

/** What a page needs to look right. */
export const [LEAST_W, LEAST_H] = [340, 260];
const TALK = '/messages';
const TALK_W = 360;

const isSplit = (t: Tree): t is Split => 'dir' in t;
const ids = (t: Tree): number[] => (isSplit(t) ? [...ids(t.a), ...ids(t.b)] : [t.id]);

// ---------------------------------------------------------------------------
// What's where
// ---------------------------------------------------------------------------

const least = (t: Tree, dir: Split['dir']): number => {
  if (!isSplit(t)) return dir === 'row' ? LEAST_W : LEAST_H;
  const [a, b] = [least(t.a, dir), least(t.b, dir)];
  return t.dir === dir ? a + b : Math.max(a, b);
};
/** How much of it goes to the first one, and from where to where you can pull that. */
const divide = (t: Split, all: number): [at: number, from: number, to: number] => {
  const [a, b] = [least(t.a, t.dir), least(t.b, t.dir)];
  if (a + b > all) return [Math.round((all * a) / (a + b)), 0, 0];
  return [Math.round(Math.min(all - b, Math.max(a, all * t.at))), a, all - b];
};
export interface Line { split: Split; box: Box; at: number; from: number; to: number }
/** Where every panel is, and every line between them. */
export function laidOut(t: Tree, box: Box, boxes = new Map<number, Box>(), lines: Line[] = []): { boxes: Map<number, Box>; lines: Line[] } {
  if (!isSplit(t)) boxes.set(t.id, box);
  else {
    const row = t.dir === 'row';
    const [at, from, to] = divide(t, row ? box.w : box.h);
    lines.push({ split: t, box, at, from, to });
    laidOut(t.a, row ? { ...box, w: at } : { ...box, h: at }, boxes, lines);
    laidOut(t.b, row ? { ...box, x: box.x + at, w: box.w - at } : { ...box, y: box.y + at, h: box.h - at }, boxes, lines);
  }
  return { boxes, lines };
}
/** The pages were drawn for a window with a menu in it. This is how wide they are without that. */
export const kindOf = (w: number): Breakpoint => (w >= 868 ? 'desktop' : w >= 560 ? 'tablet' : 'phone');

const without = (t: Tree, id: number): Tree | null => {
  if (!isSplit(t)) return t.id === id ? null : t;
  const [a, b] = [without(t.a, id), without(t.b, id)];
  return a && b ? { ...t, a, b } : a ?? b;
};
const put = (t: Tree, on: number | null, side: Side, one: Panel, at?: number): Tree => {
  if (on === null || (!isSplit(t) && t.id === on)) {
    const first = side === 'left' || side === 'top';
    const share = at ?? (on === null ? 0.36 : 0.5);
    return { id: next++, dir: side === 'left' || side === 'right' ? 'row' : 'col', at: first ? share : 1 - share, a: first ? one : t, b: first ? t : one };
  }
  return isSplit(t) ? { ...t, a: put(t.a, on, side, one, at), b: put(t.b, on, side, one, at) } : t;
};
const swapped = (t: Tree, a: number, b: number): Tree => (isSplit(t) ? { ...t, a: swapped(t.a, a, b), b: swapped(t.b, a, b) } : t.id === a ? { id: b } : t.id === b ? { id: a } : t);
const pulled = (t: Tree, split: number, at: number): Tree => (!isSplit(t) ? t : t.id === split ? { ...t, at } : { ...t, a: pulled(t.a, split, at), b: pulled(t.b, split, at) });

// ---------------------------------------------------------------------------
// As it is now
// ---------------------------------------------------------------------------

interface Look { tree: Tree; /** The one that has the whole window for a while. */ full: number | null }
interface Now extends Look {
  /** The one you're in: links in it open there, and the menu shows where it is. */
  on: number;
  paths: Record<number, string>;
}
const KEY = 'rotation-panels';
let next = 1;
function first(): Now {
  const open = window.location.hash.replace(/^#/, '') || '/today';
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Now | null;
    const all = was && ids(was.tree);
    if (was && all && all.every((id) => was.paths[id])) {
      next = Math.max(...JSON.stringify(was.tree).match(/"id":(\d+)/g)!.map((x) => Number(x.slice(5)))) + 1;
      return { ...was, full: null, on: all.includes(was.on) ? was.on : all[0] };
    }
  } catch { /* storage blocked, or something else is in there */ }
  const [page, talk] = [next++, next++];
  return { tree: { id: next++, dir: 'row', at: 0.66, a: { id: page }, b: { id: talk } }, full: null, on: page, paths: { [page]: open === TALK ? '/today' : open, [talk]: TALK } };
}
let now: Now | null = null;
const at = () => (now ??= first());
const told = new Set<() => void>();
const watch = (f: () => void) => {
  told.add(f);
  return () => void told.delete(f);
};
function set(to: Partial<Now>) {
  now = { ...at(), ...to };
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch { /* storage blocked: next time it starts as drawn */ }
  told.forEach((f) => f());
}
export const usePanels = (): Now => useSyncExternalStore(watch, at);

let running = false;
/** Are there panels now? */
export const panelled = () => running;
export const usePanelled = (): boolean => useSyncExternalStore(watch, () => running);
export const canPanel = () => demo && canDock();

// ---------------------------------------------------------------------------
// Changing it
// ---------------------------------------------------------------------------

type Moving = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void } };
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let going: { skipTransition: () => void } | null = null;
/** Everything that changes place goes there: the browser moves each panel from where it was to where it is. */
function moves(change: () => void) {
  const doc = document as Moving;
  const draw = () => flushSync(change);
  if (!doc.startViewTransition || still() || document.hidden) return draw();
  going?.skipTransition();
  document.documentElement.dataset.panels = '';
  const t = (going = doc.startViewTransition(draw));
  t.ready.catch(() => {});
  t.finished.catch(() => {}).finally(() => {
    if (going !== t) return;
    going = null;
    delete document.documentElement.dataset.panels;
  });
}
const looks = (l: Look, on?: number) => {
  const all = ids(l.tree);
  const active = on ?? at().on;
  set({ ...l, full: l.full !== null && all.includes(l.full) ? l.full : null, on: all.includes(active) ? active : all[0] });
  show(at().paths[at().on]);
};
/** A new look, that Ctrl+Z takes back. */
function change(to: Look, on?: number) {
  const { tree, full, on: was } = at();
  moves(() => looks(to, on));
  didStep('panels', (back) => moves(() => (back ? looks({ tree, full }, was) : looks(to, on))));
}
alsoHere((key) => key === 'panels' && running);

const where = (path: string) => ids(at().tree).find((id) => at().paths[id].split('?')[0] === path.split('?')[0]);
/** Opens a page in a panel of its own, there. In the middle of one, it's what that one shows from now on. If it's open already, it goes there. */
export function openIn(path: string, place: Place) {
  const there = where(path);
  if (there !== undefined) {
    if (there !== place.on) return movePanel(there, place);
    enter(there);
    return glow(there);
  }
  if (place.on !== null && place.side === 'middle') {
    const { on } = place;
    enter(on);
    if (at().paths[on] === path) return;
    travel(path);
    return didStep('panels', (back) => {
      enter(on);
      if (back) goBack();
      else travel(path);
    });
  }
  const id = next++;
  set({ paths: { ...at().paths, [id]: path } });
  change({ tree: put(at().tree, place.on, place.side, { id }, path === TALK && (place.side === 'left' || place.side === 'right') ? wideFor(place.on) : undefined), full: null }, id);
}
/** Messages gets as much as it had beside the page. */
let area: Box = { x: 0, y: 0, w: 1000, h: 700 };
export const areaIs = (box: Box) => { area = box; };
const wideFor = (on: number | null) => Math.min(0.5, TALK_W / (on === null ? area.w : laidOut(at().tree, area).boxes.get(on)!.w));

/** To another place, or with the one it's let go on changing places. */
export function movePanel(id: number, place: Place) {
  if (place.on === id) return;
  const { tree } = at();
  if (place.side === 'middle') return change({ tree: swapped(tree, id, place.on!), full: null }, id);
  const rest = without(tree, id);
  if (rest) change({ tree: put(rest, place.on, place.side, { id }), full: null }, id);
}
/** Where it would be there, if it fits. */
export function wouldBe(what: { id: number } | { path: string }, place: Place): Box | null {
  const { tree } = at();
  const id = 'id' in what ? what.id : where(what.path) ?? -1;
  if (place.on === id) return null;
  if (place.side === 'middle') return laidOut(tree, area).boxes.get(place.on!) ?? null;
  const rest = without(tree, id);
  if (!rest) return null;
  const to = put(rest, place.on, place.side, { id }, 'path' in what && what.path === TALK && (place.side === 'left' || place.side === 'right') ? wideFor(place.on) : undefined);
  return least(to, 'row') > area.w || least(to, 'col') > area.h ? null : laidOut(to, area).boxes.get(id)!;
}
export function closePanel(id: number) {
  const rest = without(at().tree, id);
  if (rest) change({ tree: rest, full: null });
}
/** The whole window for this one, and back. */
export const fillPanel = (id: number) => {
  const { tree, full } = at();
  if (isSplit(tree)) change({ tree, full: full === id ? null : id }, id);
};
let before: Tree | null = null;
/** The line between two of them. */
export function pullLine(split: number, share: number, done: boolean) {
  const { tree, full } = at();
  before ??= tree;
  set({ tree: pulled(tree, split, share) });
  if (!done) return;
  const [was, to] = [before, at().tree];
  before = null;
  didStep('panels', (back) => moves(() => looks({ tree: back ? was : to, full })));
}
export function evenLine(split: number) {
  const { tree, full } = at();
  change({ tree: pulled(tree, split, 0.5), full });
}

// ---------------------------------------------------------------------------
// Getting around in them
// ---------------------------------------------------------------------------

interface Left { path: string; y: number }
/** What's under the page a panel is at, for its back arrow. And where you were on its tabs. */
const under = new Map<number, Left[]>();
const tops = new Map<string, number>();
/** In which ones you went on, last one last: that's what Back in the browser goes by. */
const trail: number[] = [];

const scroller = (id: number) => document.querySelector<HTMLElement>(`[data-panel="${id}"] .frame-scroll`);
function goTo(path: string, how: 'forward' | 'back' | 'none', y = 0) {
  const { on, paths } = at();
  const el = document.querySelector<HTMLElement>(`[data-panel="${on}"]`);
  const draw = () => {
    set({ paths: { ...paths, [on]: path } });
    show(path);
  };
  const doc = document as Moving;
  const there = () => scroller(on)?.scrollTo({ top: y, behavior: 'instant' });
  if (!doc.startViewTransition || !el || how === 'none' || still() || document.hidden) {
    flushSync(draw);
    return there();
  }
  going?.skipTransition();
  el.dataset.going = how;
  const t = (going = doc.startViewTransition(() => {
    flushSync(draw);
    there();
  }));
  t.ready.catch(() => {});
  t.finished.catch(() => {}).finally(() => {
    if (going === t) going = null;
    if (going === null || going === t) delete el.dataset.going;
  });
}
const TABS = ['/today', '/feed', '/library', '/stats', '/later', TALK];
/** In the panel you're in. */
function travel(to: string, instead = false) {
  const { on, paths } = at();
  const from = paths[on];
  if (to === from) return show(to);
  const y = scroller(on)?.scrollTop ?? 0;
  const [tab, tabbed] = [TABS.includes(to), TABS.includes(from)];
  if (tabbed) tops.set(`${on}${from}`, y);
  if (!instead) {
    under.set(on, [...(under.get(on) ?? []), { path: from, y }].slice(-40));
    trail.push(on);
  }
  goTo(to, instead || (tab && tabbed) ? 'none' : 'forward', tab ? tops.get(`${on}${to}`) ?? 0 : 0);
}
function goBack(fallback?: string) {
  const { on, paths } = at();
  const list = under.get(on) ?? [];
  const last = list.at(-1);
  if (last) {
    under.set(on, list.slice(0, -1));
    const i = trail.lastIndexOf(on);
    if (i >= 0) trail.splice(i, 1);
    goTo(last.path, TABS.includes(last.path) && TABS.includes(paths[on]) ? 'none' : 'back', last.y);
  } else if (fallback) goTo(fallback, 'back');
}
/** This is the one you're in now. */
export function enter(id: number) {
  const { on, paths } = at();
  if (on === id || !ids(at().tree).includes(id)) return;
  set({ on: id });
  show(paths[id]);
}
/** From the menu: to the panel that's there already, or else in the one you're in. */
function visit(to: string) {
  const id = where(to);
  const { full } = at();
  if (id === undefined) return travel(to);
  if (full !== null && full !== id) moves(() => looks({ ...at(), full: null }, id));
  enter(id);
  glow(id);
}
/** Shows which one it is. */
export const glow = (id: number) => {
  document.querySelector(`[data-panel="${id}"] > .panel-on`)?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: still() ? 400 : 700, easing: 'ease-out' });
};

/** Messages, in a panel of its own along the right. Pressed again, it's away. */
export function talkIn(toggle: boolean) {
  const id = where(TALK);
  if (id === undefined) return openIn(TALK, { on: null, side: 'right' });
  if (!toggle || !isSplit(at().tree)) return visit(TALK);
  closePanel(id);
}

/** From here on the panels say where you go. `false`: there's only one page again, the one you were in. */
export function runPanels(on: boolean) {
  if (running === on) return;
  running = on;
  byPanels(on ? {
    go: (to, instead) => (instead ? travel(to, true) : visit(to)),
    back: goBack,
    backAny: () => {
      const id = trail.at(-1);
      if (id === undefined) return;
      enter(id);
      goBack();
    },
    top: () => scroller(at().on)?.scrollTo(0, 0)
  } : null);
  if (on) show(at().paths[at().on]);
  told.forEach((f) => f());
}

/** Keys and the wheel are for the one you're in. */
export const isIn = (id: number | undefined): boolean => id === undefined || at().on === id;
