import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { bySize, clamp, LEAST, MOST, tidy, words } from '../data/mood';
import { useSize } from '../data/media';
import { todayKey } from '../data/store';
import { tone, toneVars } from '../data/tone';
import type { Album, Log, Mood } from '../data/types';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { Title } from './Title';

// How an album felt: Fiona's face for it, and the field where you put her.

type Faces = typeof import('../cat/mood');
let faces: Faces | null = null;
export const loadFaces = () => import('../cat/mood').then((m) => (faces = m));
/** Her faces, once they're here. */
export function useFaces() {
  const [f, set] = useState(faces);
  useEffect(() => {
    if (!f) void loadFaces().then(set);
  }, [f]);
  return f;
}

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CREAM = '#f4f3f1';
/** On an album's colour her lines are that colour, or a light one where that can't be seen on black. */
export const lineOn = (c: string) => {
  const t = tone(c);
  return t.ink === '#ffffff' ? t.soft : c;
};

/** Makes a canvas `w` by `h`, sharp. */
export function sized(v: HTMLCanvasElement, w: number, h: number) {
  const k = Math.min(3, window.devicePixelRatio || 1);
  v.width = Math.round(w * k);
  v.height = Math.round(h * k);
  const c = v.getContext('2d')!;
  c.setTransform(k, 0, 0, k, 0, 0);
  return c;
}

/** The room her head needs, whatever face she pulls. Her ears go up to 37 from the middle. */
const W = 67;
const H = 63;
/**
 * Her face for it, `h` high. `live`: she blinks, and the other moods come through now and then. `line`: in another colour than
 * her own. She's as old in it as she was that `day`, and with `aged` as big too.
 */
export function MoodFace({ mood, h, day, line, live, aged }: { mood: readonly Mood[]; h: number; day: string; line?: string; live?: boolean; aged?: boolean }) {
  const f = useFaces();
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.round((h * W) / H);
  const key = JSON.stringify([mood, day, line]);
  useEffect(() => {
    const v = ref.current;
    if (!f || !v) return;
    const c = sized(v, w, h);
    const build = f.buildOn(day);
    const z = (h / H) * (aged ? f.grown(build) : 1);
    const paint = (t: number) => {
      c.clearRect(0, 0, w, h);
      f.mug(c, w / 2, h / 2 + 6 * z, z, live ? f.faceNow(mood, t) : f.faceAt(bySize(mood)[0].x, bySize(mood)[0].y), t, build, line);
    };
    paint(1.2);
    if (!live || still()) return;
    let raf = 0;
    let next = 0;
    const from = performance.now() / 1000 - 1.2;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (ms < next) return;
      next = Math.max(next + 50, ms - 25);
      paint(ms / 1000 - from);
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(loop);
    });
    seen.observe(v);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [f, key, w, h, live, aged]);
  return <canvas ref={ref} className="mood-face" style={{ width: w, height: h }} aria-hidden="true" />;
}

/** On a log, beside the stars. */
export function LogFace({ log, a, h }: { log: Pick<Log, 'mood' | 'date'>; a: Album; h: number }) {
  if (!log.mood.length) return null;
  return <span className="log-face" role="img" aria-label={words(log.mood)} title={words(log.mood)}><MoodFace mood={log.mood} h={h} day={log.date} line={lineOn(a.cover.bg)} /></span>;
}

/** On a log, in words. `short`: the one it was most. */
export function MoodLine({ log, a, size = 16, short }: { log: Log; a: Album; size?: number; short?: boolean }) {
  if (!log.mood.length) return null;
  return <div className="mood-line" style={{ fontSize: size }}><MoodFace mood={log.mood} h={short ? 36 : 40} day={log.date} line={lineOn(a.cover.bg)} live={!short} /><span className="ellipsis">{words(short ? bySize(log.mood).slice(0, 1) : log.mood)}</span></div>;
}

// ---------------------------------------------------------------------------

interface Part extends Mood { id: number }
/** Where one of them is drawn: it follows. */
interface Drawn { x: number; y: number; share: number; big?: CanvasRenderingContext2D; small?: CanvasRenderingContext2D; el?: HTMLCanvasElement; seg?: HTMLElement }

const BIG = [240, 220];
/** The corners, each as far from the others as it gets. The rest is hers to find. */
const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]];
/** Where a new one can go: the one with most room. */
const SPOTS = [[0.5, 0.14], [0.84, 0.5], [0.16, 0.5], [0.5, 0.86], [0.8, 0.8], [0.2, 0.2]];
const MIDDLE = { x: 0.5, y: 0.5, share: 1 };
/** Where it is on the field, and how big. */
const spot = (d: Mood, w: number, h: number) => {
  const z = 1.45 + 1.5 * Math.sqrt(d.share);
  return { x: clamp(d.x * w, 31 * z, w - 31 * z), y: clamp(d.y * h, 38 * z, h - 19 * z), z };
};

/** Put her where it felt like. Up to three times, each as big as it's much of the album. Everything counts as soon as you let go. */
export function MoodSheet({ album: a, value, onChange, onClose }: { album: Album; value: Mood[]; onChange: (m: Mood[]) => void; onClose: () => void }) {
  const f = useFaces();
  const ids = useRef(0);
  /** Nothing yet: she's waiting in the middle. */
  const [on, setOn] = useState(value.length > 0);
  const [parts, setParts] = useState<Part[]>(() => (value.length ? value : [MIDDLE]).map((m) => ({ ...m, id: ids.current++ })));
  const [sel, setSel] = useState(0);
  const now = useRef({ on, parts, sel });
  const drawn = useRef(new Map<number, Drawn>());
  /** Where one is drawn now. A new one grows from nothing. */
  const first = useRef(parts.length);
  const put = (p: Part): Drawn => {
    let d = drawn.current.get(p.id);
    if (!d) drawn.current.set(p.id, (d = { x: p.x, y: p.y, share: p.id < first.current ? p.share : 0 }));
    return d;
  };
  const held = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const corners = useRef<(HTMLCanvasElement | null)[]>([]);
  const line = lineOn(a.cover.bg);

  const set = (next: Part[], pick = now.current.sel, yes = true) => {
    now.current = { on: yes, parts: next, sel: pick };
    setParts(next);
    setSel(pick);
    setOn(yes);
  };
  const save = () => onChange(now.current.on ? tidy(now.current.parts) : []);

  const add = () => {
    const { parts: was, on: yes } = now.current;
    if (!yes) set(was);
    else {
      const far = ([x, y]: number[]) => Math.min(...was.map((q) => Math.hypot(q.x - x, q.y - y)));
      const [x, y] = [...SPOTS].sort((p, q) => far(q) - far(p))[0];
      const share = was.length === 1 ? 0.3 : 0.22;
      const id = ids.current++;
      set([...was.map((q) => ({ ...q, share: q.share * (1 - share) })), { id, x, y, share }], id);
    }
    save();
  };
  /** Its share goes to the rest. */
  const drop = (id: number) => {
    const { parts: was } = now.current;
    if (was.length < 2) set([{ ...MIDDLE, id: was[0].id }], was[0].id, false);
    else {
      const left = was.filter((q) => q.id !== id);
      const all = left.reduce((n, q) => n + q.share, 0);
      drawn.current.delete(id);
      set(left.map((q) => ({ ...q, share: q.share / all })), left[0].id);
    }
    save();
  };

  // --- drawing

  useEffect(() => {
    if (!f) return;
    const build = f.buildOn(todayKey());
    const calm = still();
    let raf = 0;
    let next = 0;
    let wide = '';
    let tiles: { v: HTMLCanvasElement; x: number; y: number }[] = [];
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      const { on: yes, parts: all, sel: picked } = now.current;
      const el = field.current;
      if (!el) return;
      const [w, h] = [el.clientWidth, el.clientHeight];
      if (wide !== `${w} ${h}`) {
        wide = `${w} ${h}`;
        const z = Math.min(2.3, w / 170);
        const [tw, th] = [Math.round(66 * z), Math.round(56 * z)];
        tiles = CORNERS.flatMap(([x, y], i) => {
          const v = corners.current[i];
          if (!v) return [];
          f.mug(sized(v, tw, th), tw / 2, th * 0.6, z, f.faceAt(x, y), 1.2, build, line);
          const at = { v, x: x ? w - tw / 2 - 6 : tw / 2 + 6, y: y ? h - th / 2 - 6 : th / 2 + 8 };
          Object.assign(v.style, { width: `${tw}px`, height: `${th}px`, left: `${at.x - tw / 2}px`, top: `${at.y - th / 2}px` });
          return [at];
        });
      }
      const paint = ms >= next;
      if (paint) next = Math.max(next + 33, ms - 16);
      const t = ms / 1000;
      const at = all.map((p) => {
        const d = put(p);
        d.x += (p.x - d.x) * (calm ? 1 : 0.28);
        d.y += (p.y - d.y) * (calm ? 1 : 0.28);
        d.share += (p.share - d.share) * (calm ? 1 : 0.2);
        const s = spot(d, w, h);
        const ink = p.id === picked ? undefined : CREAM;
        const face = yes ? f.faceAt(d.x, d.y, calm ? undefined : t) : { ...f.NEUTRAL, lookX: calm ? 0 : Math.round(Math.sin(t * 0.9)) * 0.7, tilt: 4 };
        if (d.el) d.el.style.transform = `translate(${s.x - 120}px, ${s.y - 140}px)`;
        if (d.big && paint) {
          d.big.clearRect(0, 0, BIG[0], BIG[1]);
          f.mug(d.big, 120, 140, s.z + (held.current?.id === p.id ? 0.12 : 0), face, t, build, ink);
        }
        if (d.seg && all.length > 1) {
          d.seg.style.flexGrow = String(d.share);
          if (d.small && paint) {
            d.small.clearRect(0, 0, 96, 76);
            // The cross needs its corner.
            f.mug(d.small, p.id === picked ? 37 : 48, 50, clamp(d.seg.clientWidth / 90, 0.94, 1.24), face, t, build, ink);
          }
        }
        return s;
      });
      // Whoever they're in front of makes room.
      for (const q of tiles) q.v.style.opacity = String(Math.min(...at.map((s) => clamp((Math.hypot(q.x - s.x, q.y - s.y) - 30 * s.z) / 50, 0, 1))));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [f, line]);

  const bigRef = (p: Part) => (v: HTMLCanvasElement | null) => {
    if (v && put(p).el !== v) Object.assign(put(p), { el: v, big: sized(v, BIG[0], BIG[1]) });
  };
  const segRef = (p: Part) => (v: HTMLElement | null) => {
    if (v && put(p).seg !== v) Object.assign(put(p), { seg: v, small: sized(v.querySelector('canvas')!, 96, 76) });
  };

  // --- moving her

  const to = (e: PointerEvent) => {
    const g = held.current;
    if (!g) return;
    const r = field.current!.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width + g.dx, 0.02, 0.98);
    const y = clamp((e.clientY - r.top) / r.height + g.dy, 0.02, 0.98);
    set(now.current.parts.map((p) => (p.id === g.id ? { ...p, x, y } : p)), g.id);
  };
  const down = (e: PointerEvent) => {
    if (e.button || held.current) return;
    const r = field.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    const { parts: all, sel: picked } = now.current;
    // One of the others: that one, from where you took it. Anywhere else, she comes to you.
    const other = all.find((p) => {
      const s = spot(p, r.width, r.height);
      return p.id !== picked && Math.hypot(s.x - x, s.y - y) < 24 * s.z;
    });
    held.current = other ? { id: other.id, dx: other.x - x / r.width, dy: other.y - y / r.height } : { id: picked, dx: 0, dy: 0 };
    try {
      field.current!.setPointerCapture(e.pointerId);
    } catch { /* pointer already gone */ }
    to(e);
  };
  const up = () => {
    if (!held.current) return;
    held.current = null;
    save();
  };
  const key = (e: KeyboardEvent) => {
    const by = ({ ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06], Enter: [0, 0], ' ': [0, 0] } as Record<string, number[]>)[e.key];
    if (!by || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    set(now.current.parts.map((p) => (p.id === now.current.sel ? { ...p, x: clamp(p.x + by[0], 0.02, 0.98), y: clamp(p.y + by[1], 0.02, 0.98) } : p)));
    save();
  };

  // --- how much of each: the edge between two of them

  const pull = useRef<{ i: number; x: number; share: number; w: number } | null>(null);
  const pulled = useRef(false);
  const edge = (e: PointerEvent) => now.current.parts.slice(0, -1).findIndex((p) => Math.abs((drawn.current.get(p.id)?.seg?.getBoundingClientRect().right ?? -99) - e.clientX) < (e.pointerType === 'mouse' ? 12 : 20));
  const stripDown = (e: PointerEvent) => {
    pulled.current = false;
    if (e.button) return;
    const i = edge(e);
    if (i < 0) return;
    const all = now.current.parts;
    pull.current = { i, x: e.clientX, share: all[i].share, w: all.reduce((n, p) => n + (drawn.current.get(p.id)?.seg?.clientWidth ?? 0), 0) };
    try {
      strip.current!.setPointerCapture(e.pointerId);
    } catch { /* pointer already gone */ }
  };
  const stripMove = (e: PointerEvent) => {
    const g = pull.current;
    if (!g) {
      if (e.pointerType === 'mouse') strip.current!.style.cursor = now.current.parts.length > 1 && edge(e) >= 0 ? 'ew-resize' : '';
      return;
    }
    if (Math.abs(e.clientX - g.x) > 3) pulled.current = true;
    if (!pulled.current) return;
    const all = [...now.current.parts];
    const both = all[g.i].share + all[g.i + 1].share;
    const share = clamp(g.share + (e.clientX - g.x) / g.w, LEAST, both - LEAST);
    all[g.i] = { ...all[g.i], share };
    all[g.i + 1] = { ...all[g.i + 1], share: both - share };
    for (const p of [all[g.i], all[g.i + 1]]) {
      const d = drawn.current.get(p.id);
      if (d) d.share = p.share;
    }
    set(all);
  };
  const stripUp = (e: PointerEvent) => {
    const g = pull.current;
    pull.current = null;
    if (!g) return;
    if (pulled.current) return save();
    // Only a tap, right by the edge. It was caught, so it won't be a click.
    const hit = now.current.parts.find((p) => {
      const r = drawn.current.get(p.id)?.seg?.getBoundingClientRect();
      return r && e.clientX >= r.left && e.clientX <= r.right;
    });
    if (hit) set(now.current.parts, hit.id);
  };

  const said = on ? words(parts) : 'Mood';
  const room = useRoom(field);
  const { bp } = useSize();
  const many = parts.length > 1;
  return (
    <Sheet label="Mood" title={<Title text={said} w={room - 88} h={34} max={bp === 'phone' ? 24 : 28} min={14} lh={1.2} track={-0.02} />} className="mood-sheet" onClose={onClose}>
      <div ref={field} className="mood-field" data-no-swipe="" style={toneVars(a.cover.bg)} tabIndex={0} role="application" aria-label={`Mood: ${on ? said : 'none'}. The arrow keys move Fiona.`}
        onPointerDown={down} onPointerMove={to} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        {CORNERS.map((c, i) => <canvas key={c.join()} ref={(v) => { corners.current[i] = v; }} aria-hidden="true" />)}
        {parts.map((p) => <canvas key={p.id} ref={bigRef(p)} aria-hidden="true" style={{ width: BIG[0], height: BIG[1], zIndex: p.id === sel ? 3 : 2 }} />)}
      </div>
      <div ref={strip} className="mood-strip" data-no-swipe="" style={toneVars(a.cover.bg)} onPointerDown={stripDown} onPointerMove={stripMove} onPointerUp={stripUp} onPointerCancel={() => { pull.current = null; save(); }}>
        {many && parts.map((p) => (
          <div key={p.id} ref={segRef(p)} className={`mood-seg${p.id === sel ? ' on' : ''}`} style={{ flexGrow: p.share }}>
            <button type="button" aria-pressed={p.id === sel} aria-label={`${words([p])}, ${Math.round(p.share * 100)} %`} onClick={() => set(now.current.parts, p.id)}><canvas aria-hidden="true" /></button>
            {p.id === sel && <button type="button" className="mood-x" aria-label={`Remove ${words([p]).toLowerCase()}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => drop(p.id)}><Icon name="x" size={18} stroke={2.8} /></button>}
          </div>
        ))}
        {parts.length < MOST && <button type="button" className="mood-add" aria-label="Add a mood" onClick={add}><Icon name="plus" size={22} stroke={2.4} />{!many && 'Add a mood'}</button>}
        {on && !many && <button type="button" className="mood-add" aria-label="No mood" title="Remove" onClick={() => drop(sel)}><Icon name="trash" size={21} /></button>}
      </div>
    </Sheet>
  );
}

/** How wide something is, known before it's on the screen. */
function useRoom(ref: { current: HTMLElement | null }) {
  const [w, set] = useState(390);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = () => set(el.clientWidth);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return w;
}
