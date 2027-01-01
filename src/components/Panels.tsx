import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { album, knownAlbum } from '../data/albums';
import { PanelIn, PanelRoute, PanelSize, usePanel } from '../data/inPanel';
import { useNavWidth, useSize } from '../data/media';
import {
  areaIs, closePanel, enter, evenLine, fillPanel, kindOf, laidOut, leavePanel, lent, movePanel, openIn, openUp, pullLine, scrollerIn, usePanels, wouldBe, type Box, type Line, type Place
} from '../data/panels';
import { shapeOf } from '../data/shape';
import { getState, userName } from '../data/store';
import { routeOf, useRoute } from '../router';
import { Edge } from './Edge';
import { IconButton, TABS, useStrip } from './ui';
import { takers, type Takes } from './takes';
import { copyOf, flyTo } from './useDragSwap';

/** What a page is called while you carry it. */
export function called(path: string): string {
  const [at, asks] = path.split('?');
  const [, page, id = ''] = at.split('/');
  const tab = TABS.find((t) => t.path === `/${page}`);
  if (tab) return tab.label;
  const title = (albumId: string | undefined) => (albumId && knownAlbum(albumId)?.title) || 'Album';
  switch (page) {
    case 'fiona': return id ? 'Signs' : 'Fiona';
    case 'settings': return userName(getState().me);
    case 'album': return title(decodeURIComponent(id));
    case 'post': return title(getState().logs.find((l) => l.id === decodeURIComponent(id))?.albumId);
    case 'artist': return decodeURIComponent(path.split('/').slice(2).join('/'));
    case 'year': return '2027';
    case 'log': {
      const one = new URLSearchParams(asks).get('album');
      return one ? `Log ${title(one)}` : 'Log an album';
    }
    default: return page.charAt(0).toUpperCase() + page.slice(1);
  }
}

/**
 * Several pages next to each other, each as if it had a window of that size. Take one by its bar to put it somewhere else,
 * pull anything from the menu, or a cover, to where you want it, and pull the lines between them.
 */
export function Panels({ pageFor }: { pageFor: (path: string) => ReactNode }) {
  const { tree, full, paths } = usePanels();
  const { w, h } = useSize();
  const nav = useNavWidth();
  const low = useStrip() ? 44 : 0;
  const box = useMemo<Box>(() => ({ x: 0, y: 0, w, h: h - low }), [w, h, low]);
  areaIs(box);
  const { boxes, lines } = useMemo(() => laidOut(tree, box, paths), [tree, box, paths]);
  const area = useRef<HTMLDivElement>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  useLift(area, boxes, full, setDrop);
  useLayoutEffect(() => {
    document.documentElement.classList.add('in-panels');
    return () => document.documentElement.classList.remove('in-panels');
  }, []);
  const many = boxes.size > 1;
  // One that goes shut, or opens, does that in a moment and not from one frame to the next.
  const shut = JSON.stringify(tree).match(/"id":\d+,"shut"/g)?.join() ?? '';
  const was = useRef(shut);
  useLayoutEffect(() => {
    if (was.current === shut) return;
    was.current = shut;
    const el = area.current!;
    el.classList.add('closing');
    const t = window.setTimeout(() => el.classList.remove('closing'), 230);
    return () => window.clearTimeout(t);
  }, [shut]);
  return (
    <div ref={area} className={`panels${drop ? ' taking' : ''}`} style={{ left: nav, width: w, height: box.h }}>
      {/* Always in the same order: one that's taken out of the page for a moment would forget where it was scrolled. */}
      {[...boxes].sort(([a], [b]) => a - b).map(([id, b]) => {
        const at = full === id ? box : b;
        return <One key={id} id={id} x={at.x} y={at.y} w={at.w} h={at.h} path={paths[id]} many={many || paths[id].startsWith('/log')} full={full === id} away={full !== null && full !== id} carried={drop?.from === id} pageFor={pageFor} />;
      })}
      {full === null && lines.map((l) => <PullLine key={l.split.id} line={l} />)}
      {drop?.at && <div className="panel-drop" style={{ left: drop.at.x, top: drop.at.y, width: drop.at.w, height: drop.at.h }} />}
    </div>
  );
}

const One = memo(function One({ id, x, y, w, h, path, many, full, away, carried, pageFor }: Box & {
  id: number; path: string; many: boolean; full: boolean; away: boolean; carried: boolean; pageFor: (path: string) => ReactNode;
}) {
  const bp = kindOf(w);
  const size = useMemo(() => ({ bp, w, h }), [bp, w, h]);
  const route = useMemo(() => routeOf(path), [path]);
  const self = useMemo(() => ({ id, many, full }), [id, many, full]);
  const page = useMemo(() => pageFor(route.path), [pageFor, route.path]);
  const ref = useRef<HTMLElement>(null);
  return (
    <section ref={ref} className={`app ${bp} panel${w < 420 ? ' slim' : ''}${h < 420 ? ' flat' : ''}${many ? ' many' : ''}${carried ? ' carried' : ''}`} data-panel={id} aria-label={called(path)} hidden={away}
      style={{ left: x, top: y, width: w, height: h, '--screen': `${h}px`, viewTransitionName: away ? 'none' : `panel-${id}` } as CSSProperties} onPointerDownCapture={() => enter(id)} onFocusCapture={() => enter(id)}>
      <PanelIn.Provider value={self}>
        <PanelSize.Provider value={size}>
          <PanelRoute.Provider value={route}>
            <div className="screen">{page}</div>
          </PanelRoute.Provider>
        </PanelSize.Provider>
      </PanelIn.Provider>
      <Thumb of={ref} path={route.path} />
      <i className="panel-on" aria-hidden="true" />
    </section>
  );
});

/** On every page in a panel: what you take it by, and away with it. In the colours of the page. */
export function PanelTop() {
  const p = usePanel();
  const { w, h } = useSize();
  const { path } = useRoute();
  if (!p?.many) return null;
  const page = lent(p.id);
  const away = path === '/log' ? leavePanel : closePanel;
  const shut = ['strip', 'rail'].includes(shapeOf(w, h));
  return (
    <div className={`panel-top${shut ? ' shut' : ''}`}>
      {shut && <IconButton icon="grow" size={20} label="Open it up" className="panel-open" onClick={() => openUp(p.id)} />}
      <i className="panel-grip" title={p.full ? undefined : 'Move'} onDoubleClick={() => fillPanel(p.id)} />
      {p.full && !page ? <IconButton icon="shrink" size={22} label="Back to its place" onClick={() => fillPanel(p.id)} /> : <IconButton icon="x" size={shut ? 20 : 22} label={page ? `Back to ${called(page)}` : 'Close this panel'} onClick={() => away(p.id)} />}
    </div>
  );
}

function PullLine({ line: { split, box, at, from, to } }: { line: Line }) {
  const row = split.dir === 'row';
  const all = row ? box.w : box.h;
  if (to <= from) return <i className={`panel-line${row ? '' : ' flat'}`} style={row ? { left: box.x + at, top: box.y, height: box.h } : { left: box.x, top: box.y + at, width: box.w }} />;
  return (
    <>
      <i className={`panel-line${row ? '' : ' flat'}`} style={row ? { left: box.x + at, top: box.y, height: box.h } : { left: box.x, top: box.y + at, width: box.w }} />
      <Edge className="panel-edge" flat={!row} size={at} range={[from, to]} label={row ? 'How wide they are' : 'How tall they are'} style={row ? { left: box.x + at, top: box.y, height: box.h } : { left: box.x, top: box.y + at, width: box.w }}
        onPull={(px, done) => pullLine(split.id, px, all, done)} onReset={() => evenLine(split.id)} />
    </>
  );
}

/** How far down a panel is. The browser's own scrollbars would take room from every one of them. */
function Thumb({ of, path }: { of: { current: HTMLElement | null }; path: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const box = scrollerIn(of.current!);
    if (!box) return void (el.hidden = true);
    const look = () => {
      const [all, h] = [box.scrollHeight, box.clientHeight];
      const long = Math.max(40, (h * h) / all);
      // A conversation starts at its end, and counts from there.
      const gone = box.classList.contains('up') ? all - h + box.scrollTop : box.scrollTop;
      el.hidden = all <= h + 2;
      el.style.height = `${long}px`;
      el.style.transform = `translateY(${box.offsetTop + (gone / Math.max(1, all - h)) * (h - long)}px)`;
    };
    look();
    const grown = new ResizeObserver(look);
    grown.observe(box);
    if (box.firstElementChild) grown.observe(box.firstElementChild);
    box.addEventListener('scroll', look, { passive: true });
    return () => {
      grown.disconnect();
      box.removeEventListener('scroll', look);
    };
  }, [of, path]);
  return (
    <div ref={ref} className="page-thumb" aria-hidden="true" onPointerDown={(e) => {
      e.preventDefault();
      const el = e.currentTarget;
      const box = scrollerIn(of.current!)!;
      el.setPointerCapture(e.pointerId);
      const [y, from] = [e.clientY, box.scrollTop];
      const k = (box.scrollHeight - box.clientHeight) / Math.max(1, box.clientHeight - el.offsetHeight);
      const move = (m: PointerEvent) => { box.scrollTop = from + (m.clientY - y) * k; };
      el.addEventListener('pointermove', move);
      el.addEventListener('lostpointercapture', () => el.removeEventListener('pointermove', move), { once: true });
    }} />
  );
}

// ---------------------------------------------------------------------------
// Carrying one
// ---------------------------------------------------------------------------

interface Drop { at: Box | null; /** The panel it was, if it's one of them. */ from?: number }
type What = { id: number } | { path: string };
interface Held { what: What; name: string; cover?: HTMLElement; albumId?: string }

const NOT = 'button, input, textarea, select, label, [role=slider], [role=separator]';
function heldBy(t: Element, x: number, y: number): Held | null {
  const panel = t.closest<HTMLElement>('[data-panel]');
  const grip = t.closest('.panel-grip');
  const link = t.closest<HTMLAnchorElement>('a[href^="#/"]');
  if (panel && !link && (grip || (t.closest('.bar') && !t.closest(NOT)))) {
    const id = Number(panel.dataset.panel);
    return { what: { id }, name: panel.getAttribute('aria-label')! };
  }
  const menu = t.closest('.main-nav');
  if (menu) {
    const path = t.closest<HTMLElement>('[data-goes]')?.dataset.goes ?? link?.getAttribute('href')!.slice(1);
    return path && !t.closest('.brand') ? { what: { path }, name: called(path) } : null;
  }
  // What opens a cover can lie on top of it. On Listen later they have their own places to go.
  const cover = document.elementsFromPoint(x, y).find((e) => e.matches('.cover[data-album]')) as HTMLElement | undefined;
  if (!panel || t.closest('[data-drag-id], .dm-foot, .deck, .star-input')) return null;
  if (cover && panel.contains(cover)) {
    const albumId = cover.dataset.album!;
    const path = link?.getAttribute('href')!.slice(1) ?? `/album/${encodeURIComponent(albumId)}`;
    return { what: { path }, name: album(albumId).title, cover, albumId };
  }
  if (!link) return null;
  const path = link.getAttribute('href')!.slice(1);
  return { what: { path }, name: called(path) };
}

const EDGE = 26;
/** The side you're nearest to, or the middle. Right at the edge of the window it's along all of it. */
function placeAt(x: number, y: number, all: Box, boxes: Map<number, Box>, what: What): { place: Place; box: Box } | null {
  if (x < 0 || y < 0 || x > all.w || y > all.h) return null;
  const sides = (b: Box) => ([['left', x - b.x], ['right', b.x + b.w - x], ['top', y - b.y], ['bottom', b.y + b.h - y]] as const);
  const nearest = (list: readonly (readonly ['left' | 'right' | 'top' | 'bottom', number])[]) => list.reduce((a, b) => (b[1] < a[1] ? b : a));
  const tries: Place[] = [];
  const [out, far] = nearest(sides(all));
  if (far < EDGE && boxes.size > 1) tries.push({ on: null, side: out });
  const hit = [...boxes].find(([, b]) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit) {
    const [on, b] = hit;
    const [side, share] = nearest(sides(b).map(([s, d]) => [s, d / (s === 'left' || s === 'right' ? b.w : b.h)] as const));
    if (share < 0.27) tries.push({ on, side });
    tries.push({ on, side: 'middle' });
  }
  for (const place of tries) {
    const box = wouldBe(what, place);
    if (box) return { place, box };
  }
  return null;
}

/** Anything that's a page, or opens one, can be picked up and put where you want it. */
function useLift(area: { current: HTMLDivElement | null }, boxes: Map<number, Box>, full: number | null, tell: (d: Drop | null) => void) {
  const live = useRef({ boxes, full });
  live.current = { boxes, full };
  useEffect(() => {
    let stop = () => {};
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary || e.ctrlKey || document.documentElement.classList.contains('locked')) return;
      const held = heldBy(e.target as Element, e.clientX, e.clientY);
      if (!held || ('id' in held.what && (live.current.full !== null || (live.current.boxes.size < 2 && !lent(held.what.id))))) return;
      const el = e.target as HTMLElement;
      const from = 'id' in held.what ? held.what.id : undefined;
      // A finger on a list scrolls it: hold it still to pick something up. Not for what's only there to be taken by.
      const slow = e.pointerType !== 'mouse' && !el.closest('.panel-grip');
      let on = false;
      let ghost: HTMLElement | null = null;
      let at: ReturnType<typeof placeAt> = null;
      let taker: Takes | undefined;
      let [x, y] = [e.clientX, e.clientY];
      let hold = 0;
      const place = () => {
        if (!ghost) return;
        ghost.style.transform = `translate3d(${Math.round(x - ghost.offsetWidth / 2)}px, ${Math.round(y - (held.cover ? ghost.offsetHeight / 2 : 22))}px, 0)`;
        const r = area.current!.getBoundingClientRect();
        const over = [...live.current.boxes].find(([, b]) => x - r.left >= b.x && x - r.left < b.x + b.w && y - r.top >= b.y && y - r.top < b.y + b.h)?.[0];
        const next = held.albumId && live.current.full === null && over !== undefined ? takers.get(over) : undefined;
        const takes = !!next?.over(held.albumId!, x, y);
        if (taker && taker !== next) taker.out();
        taker = takes ? next : undefined;
        if (!takes) next?.out();
        const was = at;
        at = takes || live.current.full !== null ? null : placeAt(x - r.left, y - r.top, { x: 0, y: 0, w: r.width, h: r.height }, live.current.boxes, held.what);
        if (at?.place.on !== was?.place.on || at?.place.side !== was?.place.side || !was !== !at) tell({ at: at?.box ?? null, from });
      };
      const lift = () => {
        on = true;
        window.getSelection()?.removeAllRanges();
        if (held.cover) ghost = copyOf(held.cover, Math.min(132, Math.max(84, held.cover.getBoundingClientRect().width)));
        else {
          ghost = document.createElement('div');
          ghost.className = 'drag-ghost panel-ghost';
          ghost.textContent = held.name;
          document.body.append(ghost);
        }
        ghost.classList.add('held');
        document.documentElement.classList.add('is-dragging');
        tell({ at: null, from });
        place();
      };
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        [x, y] = [m.clientX, m.clientY];
        if (on) return place();
        if (Math.hypot(x - e.clientX, y - e.clientY) < 6) return;
        if (slow) return end(false); // it scrolls
        lift();
      };
      const end = (drop: boolean) => {
        stop();
        if (!on) return;
        document.documentElement.classList.remove('is-dragging');
        // Letting go isn't a click on what's under it.
        const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);
        tell(null);
        const g = ghost!;
        g.classList.remove('held');
        if (drop && taker) return taker.take(held.albumId!, g);
        taker?.out();
        if (held.cover && !(drop && at)) return flyTo(g, held.cover);
        g.remove();
        if (!drop || !at) return;
        if ('id' in held.what) movePanel(held.what.id, at.place);
        else openIn(held.what.path, at.place);
      };
      const up = (u: PointerEvent) => u.pointerId === e.pointerId && end(true);
      const cancel = (u: PointerEvent) => u.pointerId === e.pointerId && end(false);
      const key = (k: KeyboardEvent) => {
        if (k.key !== 'Escape' || !on) return;
        k.stopPropagation();
        end(false);
      };
      const no = (n: Event) => n.preventDefault();
      const noScroll = (t: TouchEvent) => on && t.preventDefault();
      stop = () => {
        window.clearTimeout(hold);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
        document.removeEventListener('selectstart', no);
        document.removeEventListener('dragstart', no);
        document.removeEventListener('touchmove', noScroll);
        if (slow) document.removeEventListener('contextmenu', no);
        stop = () => {};
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key, true);
      document.addEventListener('selectstart', no);
      document.addEventListener('dragstart', no);
      document.addEventListener('touchmove', noScroll, { passive: false });
      if (slow) {
        document.addEventListener('contextmenu', no);
        hold = window.setTimeout(lift, 340);
      }
    };
    // Twice on its bar: the whole window, and back.
    const twice = (e: MouseEvent) => {
      const t = e.target as Element;
      const panel = t.closest<HTMLElement>('[data-panel]');
      if (panel && t.closest('.bar') && !t.closest(`${NOT}, a, .panel-grip`)) fillPanel(Number(panel.dataset.panel));
    };
    // With Ctrl, or the middle button, a link opens a panel of its own.
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#/"]');
      if (!link || e.defaultPrevented || e.shiftKey || e.altKey) return;
      const to = link.getAttribute('href')!.slice(1);
      if (e.ctrlKey || e.metaKey || e.button === 1) {
        e.preventDefault();
        const on = Number((link.closest('[data-panel]') as HTMLElement | null)?.dataset.panel ?? document.querySelector<HTMLElement>('[data-panel]')!.dataset.panel);
        for (const side of ['right', 'bottom', 'middle'] as const) if (wouldBe({ path: to }, { on, side })) return openIn(to, { on, side });
      }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('dblclick', twice);
    document.addEventListener('click', click);
    document.addEventListener('auxclick', click);
    return () => {
      stop();
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('dblclick', twice);
      document.removeEventListener('click', click);
      document.removeEventListener('auxclick', click);
      document.documentElement.classList.remove('is-dragging');
    };
  }, [area, tell]);
}
