import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { byPanels, show } from '../router';
import { demo } from './demo';
import { canDock, type Breakpoint } from './media';
import { alsoHere, didStep } from './sizes';

// On a computer, several pages next to each other: split the window, put any page anywhere, pull the lines between them.
// For now only in the demo. Which ones there are is a tree: a panel, or two of those beside or above each other.

export interface Panel { id: number; /** Pulled shut: only a strip of it is left along that line. */ shut?: Split['dir'] }
export interface Split { id: number; dir: 'row' | 'col'; at: number; a: Tree; b: Tree }
export type Tree = Panel | Split;
export interface Box { x: number; y: number; w: number; h: number }
export type Side = 'left' | 'right' | 'top' | 'bottom' | 'middle';
/** Where something goes: on a side of a panel or in its middle, or along a side of the whole window (`on` is null). */
export interface Place { on: number | null; side: Side }

const TALK = '/messages';
/** Where you write a log. */
const LOG = '/log';
/** What a page needs to look right, wide and high. A conversation, a log you write and Fiona's room need more than a list does. */
const LEAST = { row: 340, col: 260 };
const LEAST_H: Record<string, number> = { messages: 320, log: 300, fiona: 390 };
/** These still say something when they're pulled shut: a strip of covers, a rating, the stars. Any other page stops at its least. */
const FOLDS = ['today', 'feed', 'library', 'stats', 'later', 'pick', 'post', 'album', 'log'];
/** What's left of one that's shut: beside another one, or above or below it. */
const SHUT = { row: 116, col: 96 };
const TALK_W = 360;

const isSplit = (t: Tree): t is Split => 'dir' in t;
const isShut = (t: Tree, dir: Split['dir']) => !isSplit(t) && t.shut === dir;
const ids = (t: Tree): number[] => (isSplit(t) ? [...ids(t.a), ...ids(t.b)] : [t.id]);

// ---------------------------------------------------------------------------
// What's where
// ---------------------------------------------------------------------------

type Paths = Record<number, string>;
const pageOf = (path = '') => path.split(/[/?]/)[1] ?? '';
const needs = (path: string, dir: Split['dir']) => (dir === 'col' && LEAST_H[pageOf(path)]) || LEAST[dir];
const folds = (path: string) => FOLDS.includes(pageOf(path));
const least = (t: Tree, dir: Split['dir'], paths: Paths): number => {
  if (!isSplit(t)) return t.shut === dir ? SHUT[dir] : needs(paths[t.id], dir);
  const [a, b] = [least(t.a, dir, paths), least(t.b, dir, paths)];
  return t.dir === dir ? a + b : Math.max(a, b);
};
/** How much of it goes to the first one, and from where to where you can pull that. */
const divide = (t: Split, all: number, paths: Paths): [at: number, from: number, to: number] => {
  const [a, b] = [least(t.a, t.dir, paths), least(t.b, t.dir, paths)];
  // One that folds can be pulled shut. Two next to each other can't.
  const end = (s: Tree, open: number) => (!isSplit(s) && folds(paths[s.id]) ? SHUT[t.dir] : open);
  const [from, to] = [end(t.a, a), all - end(t.b, b)];
  if (isShut(t.a, t.dir)) return [a, from, to];
  if (isShut(t.b, t.dir)) return [all - b, from, to];
  if (a + b > all) return [Math.round((all * a) / (a + b)), from, to];
  return [Math.round(Math.min(all - b, Math.max(a, all * t.at))), from, to];
};
export interface Line { split: Split; box: Box; at: number; from: number; to: number }
/** Where every panel is, and every line between them. */
export function laidOut(t: Tree, box: Box, paths: Paths, boxes = new Map<number, Box>(), lines: Line[] = []): { boxes: Map<number, Box>; lines: Line[] } {
  if (!isSplit(t)) boxes.set(t.id, box);
  else {
    const row = t.dir === 'row';
    const [at, from, to] = divide(t, row ? box.w : box.h, paths);
    lines.push({ split: t, box, at, from, to });
    laidOut(t.a, row ? { ...box, w: at } : { ...box, h: at }, paths, boxes, lines);
    laidOut(t.b, row ? { ...box, x: box.x + at, w: box.w - at } : { ...box, y: box.y + at, h: box.h - at }, paths, boxes, lines);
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
const within = (t: Tree, split: number, to: (s: Split) => Split): Tree => (!isSplit(t) ? t : t.id === split ? to(t) : { ...t, a: within(t.a, split, to), b: within(t.b, split, to) });
const setShut = (t: Tree, dir?: Split['dir']): Tree => (isSplit(t) ? t : dir ? { id: t.id, shut: dir } : { id: t.id });
/** The line pulled to `px` of `all`. Past halfway to nothing, what's on that side goes shut, and the other way it opens again. */
function pulled(s: Split, px: number, all: number, paths: Paths): Split {
  const gone = (t: Tree, size: number) => !isSplit(t) && folds(paths[t.id]) && size < (SHUT[s.dir] + needs(paths[t.id], s.dir)) / 2;
  const [a, b] = [gone(s.a, px), gone(s.b, all - px)];
  return { ...s, at: a || b ? s.at : px / all, a: setShut(s.a, a ? s.dir : undefined), b: setShut(s.b, b && !a ? s.dir : undefined) };
}
/** Only what folds and is beside another one can be shut, along the line between them, and not both of them. */
const tidy = (t: Tree, paths: Paths, dir?: Split['dir']): Tree => {
  if (!isSplit(t)) return t.shut && (t.shut !== dir || !folds(paths[t.id])) ? setShut(t) : t;
  const [a, b] = [tidy(t.a, paths, t.dir), tidy(t.b, paths, t.dir)];
  return { ...t, a, b: isShut(a, t.dir) && isShut(b, t.dir) ? setShut(b) : b };
};
/** This one shut along a line, or open. */
const folded = (t: Tree, id: number, dir?: Split['dir']): Tree => (isSplit(t) ? { ...t, a: folded(t.a, id, dir), b: folded(t.b, id, dir) } : t.id === id ? setShut(t, dir) : t);
const shutIn = (t: Tree, id: number): Split['dir'] | undefined => (isSplit(t) ? shutIn(t.a, id) ?? shutIn(t.b, id) : t.id === id ? t.shut : undefined);

/** By what's shut and how it's divided: whether it's still the same. */
const looksLike = (t: Tree) => JSON.stringify(t);

// ---------------------------------------------------------------------------
// As it is now
// ---------------------------------------------------------------------------

interface Look { tree: Tree; /** The one that has the whole window for a while. */ full: number | null }
interface Now extends Look {
  /** The one you're in: links in it open there, and the menu shows where it is. */
  on: number;
  paths: Paths;
}
/**
 * `as`: how the panels were once it had opened up for the page that came over it. If they still are, it goes shut again.
 * `undo`: takes back what going on from there did, if you come back without having finished it.
 */
interface Left { path: string; y: number; shut?: Split['dir']; as?: string; undo?: () => void }
/** What's under the page a panel is at, for its back arrow. */
const under = new Map<number, Left[]>();
const KEY = 'rotation-panels';
let next = 1;
function first(): Now {
  const open = window.location.hash.replace(/^#/, '') || '/today';
  try {
    const { left = {}, ...was } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Now & { left?: Record<number, Left[]> };
    const all = was.tree && ids(was.tree);
    if (all?.every((id) => was.paths[id])) {
      all.forEach((id) => left[id] && under.set(id, left[id]));
      next = Math.max(...JSON.stringify(was.tree).match(/"id":(\d+)/g)!.map((x) => Number(x.slice(5)))) + 1;
      return { ...was, tree: tidy(was.tree, was.paths), full: null, on: all.includes(was.on) ? was.on : all[0] };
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
/** The ones you've been in, the last one first. */
let lately: number[] = [];
function set(to: Partial<Now>) {
  now = { ...at(), ...to };
  if (lately[0] !== now.on) lately = [now.on, ...lately.filter((id) => id !== now!.on)];
  try {
    const left = Object.fromEntries(ids(now.tree).map((id) => [id, under.get(id)?.slice(-10)]));
    localStorage.setItem(KEY, JSON.stringify({ ...now, left }));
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
function moves(change: () => void, after?: () => void) {
  const doc = document as Moving;
  const draw = () => {
    flushSync(change);
    after?.();
  };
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
  set({ ...l, tree: tidy(l.tree, at().paths), full: l.full !== null && all.includes(l.full) ? l.full : null, on: all.includes(active) ? active : all[0] });
  show(at().paths[at().on]);
};
/** A new look, that Ctrl+Z takes back. */
function change(to: Look, on?: number) {
  const { tree, full, on: was } = at();
  moves(() => looks(to, on));
  didStep('panels', (back) => moves(() => (back ? looks({ tree, full }, was) : looks(to, on))));
}
alsoHere((key) => key === 'panels' && running);

const bare = (path: string) => path.split('?')[0];
const where = (path: string) => ids(at().tree).find((id) => bare(at().paths[id]) === bare(path));
/** A log that took the place of a page: when you're done that's back. */
export const lent = (id: number): string | undefined => (where(LOG) === id ? under.get(id)?.at(-1)?.path : undefined);
/** The page you're on. Messages and a log stay beside it: links in them, and the menu, open their page in the one you were in before. */
const main = (): number => {
  const all = ids(at().tree);
  const page = (id: number) => all.includes(id) && ![TALK, LOG].includes(bare(at().paths[id]));
  return page(at().on) ? at().on : lately.find(page) ?? all.find(page) ?? all.find((id) => bare(at().paths[id]) !== TALK) ?? at().on;
};
/** With only Messages open there's no page to go on in: a new one comes beside them, on the left. */
const alone = () => !isSplit(at().tree) && bare(at().paths[at().on]) === TALK;
const besideTalk = (path: string) => openIn(path, { on: null, side: 'left' });
/** Opens a page in a panel of its own, there. In the middle of one, it's what that one shows from now on. If it's open already, it goes there. */
export function openIn(path: string, place: Place) {
  const there = where(path);
  if (there !== undefined) {
    if (there !== place.on) return movePanel(there, place);
    openUp(there);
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
  change({ tree: put(at().tree, place.on, place.side, { id }, shareOf(path, place)), full: null }, id);
}
let area: Box = { x: 0, y: 0, w: 1000, h: 700 };
export const areaIs = (box: Box) => { area = box; };
const boxesOf = (tree: Tree, paths: Paths) => laidOut(tree, area, paths).boxes;
/** How much of the width a new one gets there. Messages is as wide as it was beside the page, also when the page comes to it. */
function shareOf(path: string, { on, side }: Place): number | undefined {
  if (side !== 'left' && side !== 'right') return undefined;
  const { tree, paths } = at();
  const talk = Math.min(0.5, TALK_W / (on === null ? area.w : boxesOf(tree, paths).get(on)!.w));
  return path === TALK ? talk : alone() ? 1 - talk : undefined;
}

/** A log pulled off the page it's in front of: that's back at once, with the log where you put it. */
function aside(id: number, place: Place) {
  const { tree, full } = at();
  const one = next++;
  const to = put(tree, place.on, place.side, { id: one });
  let y = 0;
  const step = (back: boolean) => moves(() => {
    const { paths } = at();
    const list = under.get(id) ?? [];
    const page = list.at(-1);
    if (back) {
      under.set(id, [...list, { path: paths[id], y }]);
      set({ paths: { ...paths, [id]: paths[one] } });
      return looks({ tree, full }, id);
    }
    y = page?.y ?? 0;
    under.set(id, list.slice(0, -1));
    set({ paths: { ...paths, [id]: page?.path ?? '/today', [one]: paths[id] } });
    looks({ tree: to, full: null }, one);
  }, () => !back && scroller(id)?.scrollTo({ top: y, behavior: 'instant' }));
  step(false);
  didStep('panels', step);
}
/** To another place, or with the one it's let go on changing places. */
export function movePanel(id: number, place: Place) {
  if (lent(id) && place.side !== 'middle') return aside(id, place);
  if (place.on === id) return;
  const { tree } = at();
  if (place.side === 'middle') return change({ tree: swapped(tree, id, place.on!), full: null }, id);
  const rest = without(tree, id);
  if (rest) change({ tree: put(rest, place.on, place.side, { id }), full: null }, id);
}
/** Where it would be there, if it fits. */
export function wouldBe(what: { id: number } | { path: string }, place: Place): Box | null {
  const { tree, paths } = at();
  const one = 'id' in what ? what.id : where(what.path) ?? -1;
  const id = lent(one) && place.side !== 'middle' ? -1 : one;
  if (place.on === id) return null;
  if (place.side === 'middle') return boxesOf(tree, paths).get(place.on!) ?? null;
  const rest = without(tree, id);
  if (!rest) return null;
  const path = 'path' in what ? what.path : paths[one];
  const to = put(rest, place.on, place.side, { id }, 'path' in what ? shareOf(path, place) : undefined);
  const then = { ...paths, [id]: path };
  return least(to, 'row', then) > area.w || least(to, 'col', then) > area.h ? null : boxesOf(to, then).get(id)!;
}
/** One that's shut, open again and as large as it was. */
export function openUp(id: number) {
  const { tree, full } = at();
  if (shutIn(tree, id)) change({ tree: folded(tree, id), full }, id);
}
export function closePanel(id: number) {
  const rest = without(at().tree, id);
  if (rest) change({ tree: rest, full: null });
}

/** The log you're writing, and where: its album, or the day it's for. */
export interface Writing { albumId?: string; date?: string; editId?: string; rating?: number; /** It was just found, so you can go back to the search. */ found?: boolean }
export function logPath({ albumId, date, editId, rating, found }: Writing): string {
  const q = new URLSearchParams(Object.entries({ album: albumId, date, edit: editId, rating: rating ? String(rating) : '', found: found ? '1' : '' }).filter((x): x is [string, string] => !!x[1]));
  return q.size ? `${LOG}?${q}` : LOG;
}
/**
 * Writing a log takes the place of the page you're on, and its × brings that back as it was. Pull it aside by its bar, and
 * you have both. If you were writing already, it's there. Only Messages stays where it is, with the log beside it.
 */
export function openLog(what: Writing, undo?: () => void) {
  const path = logPath(what);
  const there = where(LOG);
  if (there !== undefined) {
    const same = !what.editId && (!what.albumId || at().paths[there].includes(new URLSearchParams({ album: what.albumId }).toString())) && !what.date && !what.rating;
    if (path === LOG || same) return visit(LOG);
    reach(there);
    travel(path, true);
    return glow(there);
  }
  if (alone()) return besideTalk(path);
  reach(bare(at().paths[at().on]) === TALK ? main() : at().on, false);
  travel(path, false, undo);
}
/** From the page in this one to writing about it. `undo`: for when you don't after all. */
export function logIn(id: number, what: Writing, undo?: () => void) {
  enter(id);
  openLog(what, undo);
}
/** Done with the page in this one: back to what was under it, or away with it. `gone` isn't there anymore. */
export function leavePanel(id: number, gone?: string) {
  enter(id);
  under.set(id, (under.get(id) ?? []).filter((x) => x.path !== gone));
  if (canGoBack(id)) goBack();
  else if (isSplit(at().tree)) closePanel(id);
  else travel('/today', true);
}
/** What's in this one from now on, without leaving what was there behind. */
export function turnInto(id: number, path: string) {
  if (!ids(at().tree).includes(id)) return openIn(path, { on: at().on, side: 'middle' });
  enter(id);
  if (bare(path) !== LOG) delete under.get(id)?.at(-1)?.undo; // it's written
  travel(path, true);
}
/** The whole window for this one, and back. */
export const fillPanel = (id: number) => {
  const { tree, full } = at();
  if (isSplit(tree)) change({ tree, full: full === id ? null : id }, id);
};
let before: Tree | null = null;
const shareIn = (t: Tree, split: number): number => {
  let at = 0.5;
  within(t, split, (s) => {
    at = s.at;
    return s;
  });
  return at;
};
/** The line between two of them. */
export function pullLine(split: number, px: number, all: number, done: boolean) {
  const { tree, full } = at();
  before ??= tree;
  const start = before;
  set({ tree: within(tree, split, (s) => {
    const to = pulled(s, px, all, at().paths);
    // Shut, it remembers how large it was when you took the line.
    return isShut(to.a, s.dir) || isShut(to.b, s.dir) ? { ...to, at: shareIn(start, split) } : to;
  }) });
  if (!done) return;
  const [was, to] = [before, at().tree];
  before = null;
  didStep('panels', (back) => moves(() => looks({ tree: back ? was : to, full })));
}
export function evenLine(split: number) {
  const { tree, full } = at();
  change({ tree: within(tree, split, (s) => ({ ...s, at: 0.5, a: setShut(s.a), b: setShut(s.b) })), full });
}

// ---------------------------------------------------------------------------
// Getting around in them
// ---------------------------------------------------------------------------

/** Where you were on the tabs of each. */
const tops = new Map<string, number>();
/** In which ones you went on, last one last: that's what Back in the browser goes by. */
const trail: number[] = [];

/** What scrolls in a panel. */
export const scrollerIn = (panel: HTMLElement) => panel.querySelector<HTMLElement>('.frame-scroll, [data-scroll]');
const scroller = (id: number) => {
  const panel = document.querySelector<HTMLElement>(`[data-panel="${id}"]`);
  return panel && scrollerIn(panel);
};
function goTo(path: string, how: 'forward' | 'back' | 'none' | 'swap', y = 0, shut?: Split['dir']) {
  const { on, paths } = at();
  const el = document.querySelector<HTMLElement>(`[data-panel="${on}"]`);
  const then = (): Pick<Now, 'paths' | 'tree'> => {
    const { tree, paths: now } = at();
    const to = { ...now, [on]: path };
    return { paths: to, tree: tidy(shut ? folded(tree, on, shut) : tree, to) };
  };
  const draw = () => {
    set(then());
    show(path);
  };
  // A log you write, and then have written: the same page, and its cover goes to its new place.
  if ([paths[on], path].some((p) => bare(p) === LOG)) how = 'swap';
  const doc = document as Moving;
  const there = () => scroller(on)?.scrollTo({ top: y, behavior: 'instant' });
  // This page needs more room than the last one, or less: then the ones beside it move as well.
  const boxes = (n: Pick<Now, 'paths' | 'tree'>) => JSON.stringify([...boxesOf(n.tree, n.paths)]);
  if (at().full === null && boxes(at()) !== boxes(then())) return moves(draw, there);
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
function travel(to: string, instead = false, undo?: () => void) {
  const { on, paths } = at();
  const from = paths[on];
  // There's no room for another page in one that's shut. What takes the place of what was there can stay as small.
  const shut = instead && folds(to) ? undefined : shutIn(at().tree, on);
  if (shut) openUp(on);
  if (to === from) return show(to);
  const y = scroller(on)?.scrollTop ?? 0;
  const [tab, tabbed] = [TABS.includes(to), TABS.includes(from)];
  if (tabbed) tops.set(`${on}${from}`, y);
  if (!instead) {
    under.set(on, [...(under.get(on) ?? []), { path: from, y, ...(shut && { shut, as: looksLike(folded(at().tree, on)) }), ...(undo && { undo }) }].slice(-40));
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
    last.undo?.();
    goTo(last.path, TABS.includes(last.path) && TABS.includes(paths[on]) ? 'none' : 'back', last.y, last.as === looksLike(at().tree) ? last.shut : undefined);
  } else if (fallback) goTo(fallback, 'back');
}
/** This is the one you're in now. */
export function enter(id: number) {
  const { on, paths } = at();
  if (on === id || !ids(at().tree).includes(id)) return;
  set({ on: id });
  show(paths[id]);
}
/** Into this one, also if another one has the whole window. */
function reach(id: number, open = true) {
  const { full } = at();
  if (full !== null && full !== id) moves(() => looks({ ...at(), full: null }, id));
  if (open) openUp(id);
  enter(id);
}
/** From the menu: to the panel that's there already, or else in the one you're in. */
function visit(to: string) {
  const id = where(to);
  if (id === undefined) {
    if (alone()) return besideTalk(to);
    const on = main();
    if (lent(on) === to) return leavePanel(on);
    const other = on !== at().on;
    reach(on, false);
    travel(to);
    return other ? glow(on) : undefined;
  }
  reach(id);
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

const fromPath = (path: string): Writing => {
  const q = new URLSearchParams(path.split('?')[1]);
  return { albumId: q.get('album') ?? undefined, date: q.get('date') ?? undefined, editId: q.get('edit') ?? undefined, rating: Number(q.get('rating')) || undefined, found: q.has('found') };
};
/** The log that's being written in this one. */
export const writingIn = (params: URLSearchParams): Writing => fromPath(`${LOG}?${params}`);
const writingAt = () => (running ? at().paths[where(LOG) ?? -1] ?? '' : '');
/** What you're writing about in one of them, if you are. */
export const writing = (): { open: boolean } & Writing => ({ open: !!writingAt(), ...fromPath(writingAt()) });
export const useWriting = () => {
  useSyncExternalStore(watch, writingAt);
  return writing();
};

/** From here on the panels say where you go. `false`: there's only one page again, the one you were in. */
export function runPanels(on: boolean) {
  if (running === on) return;
  running = on;
  byPanels(on ? {
    go: (to, instead) => (instead ? travel(to, true) : bare(to) === LOG ? openLog(fromPath(to)) : visit(to)),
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

/** Is there a page to go back to in this one? */
export const canGoBack = (id: number): boolean => !!under.get(id)?.length;

/** Keys and the wheel are for the one you're in. */
export const isIn = (id: number | undefined): boolean => id === undefined || at().on === id;
