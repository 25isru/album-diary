import { useEffect, useSyncExternalStore } from 'react';
import { album } from './albums';
import { findPreview, norm } from './music';
import { toast } from './store';
import { used } from './usage';

// One shared audio element for 30-second previews: starting a preview stops any other. A list can play from top to bottom;
// it's the same element for all of it, because an iPhone only lets one go on by itself that you've started once.

export interface PlayerState {
  key: string | null;
  loading: boolean;
  playing: boolean;
  /** 0–1 through the preview. */
  p: number;
  /** It's one of a list, and the next comes after it. */
  all: boolean;
}
export interface Tune {
  albumId: string;
  track: string;
}

const OFF: PlayerState = { key: null, loading: false, playing: false, p: 0, all: false };
let s = OFF;
let list: Tune[] = [];
/** How many of the list in a row had nothing to play. */
let misses = 0;
let hush = false;
/** An iPhone plays nothing until you've tapped something that does. After that it doesn't matter when it starts. */
let free = false;
/** Lets go of the one that comes after this. */
let coming = () => {};
/** Whose sound the element has. */
let loaded: string | null = null;
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const set = (next: Partial<PlayerState>) => {
  s = { ...s, ...next };
  listeners.forEach((f) => f());
};
/** Tracks that turned out to have no preview, so their buttons can say so. */
const missing = new Set<string>();

export const previewKey = (albumId: string, track: string) => `${albumId}:${norm(track) || track}`;

// Songs are fetched before you ask for them, so they start the moment you do. Each is about a megabyte, so it's only what
// you're likely to play next, and the last few of them.
interface Ahead extends Tune {
  /** How many places want it. */
  wanted: number;
  stop: AbortController | null;
  /** Settles when the fetch is over, however it went. */
  done?: Promise<void>;
  /** Here, and ready to play. */
  url: string;
}
const ahead = new Map<string, Ahead>();
const KEEP = 8;
/** A browser that can't play what's been fetched gets everything from Apple as it goes. */
let canKeep = true;

/** Have this song ready. Call what you get back when it's no longer likely: a fetch that isn't done stops. `first`: before any other. */
export function warm(albumId: string, track: string, first = false): () => void {
  const key = previewKey(albumId, track);
  if (!canKeep || missing.has(key) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return () => {};
  const x = ahead.get(key) ?? { albumId, track, wanted: 0, stop: null, url: '' };
  x.wanted++;
  // The newest go last: that's the order they leave in.
  ahead.delete(key);
  ahead.set(key, x);
  if (first && !x.stop && !x.url) x.done = bring(key, x);
  else more();
  let over = false;
  return () => {
    if (over) return;
    over = true;
    if (--x.wanted || x.url || ahead.get(key) !== x) return;
    x.stop?.abort();
    ahead.delete(key);
  };
}
/** Two at a time, or the one you're waiting for gets none of the connection. */
function more() {
  const all = [...ahead];
  let busy = all.filter(([, x]) => x.stop).length;
  for (const [key, x] of all) if (busy < 2 && !x.stop && !x.url && ++busy) x.done = bring(key, x);
}
async function bring(key: string, x: Ahead) {
  const stop = (x.stop = new AbortController());
  try {
    const { url } = await findPreview(album(x.albumId), x.track);
    if (!url || stop.signal.aborted) throw 0;
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw 0;
    // Apple calls it audio/x-m4p, which not every browser takes.
    x.url = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mp4' }));
    x.stop = null;
    const here = [...ahead].filter(([k, y]) => y.url && !y.wanted && k !== loaded);
    for (const [k, y] of here.slice(0, Math.max(0, here.length - KEEP))) {
      URL.revokeObjectURL(y.url);
      ahead.delete(k);
    }
  } catch {
    if (ahead.get(key) === x) ahead.delete(key);
  }
  more();
}

// Pointing at a song, or putting a finger on it, comes a moment before the tap.
const songAt = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-song]');
let pointed: { at: HTMLElement; timer: number; drop: () => void } | null = null;
const point = (e: PointerEvent, after: number) => {
  const at = songAt(e) ?? null;
  if (at === pointed?.at) return;
  if (pointed) {
    window.clearTimeout(pointed.timer);
    pointed.drop();
  }
  const p = (pointed = at && { at, timer: 0, drop: () => {} });
  if (!p) return;
  const now = () => { p.drop = warm(p.at.dataset.of!, p.at.dataset.song!, true); };
  if (after) p.timer = window.setTimeout(now, after);
  else now();
};
document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') point(e, 0); }, { capture: true, passive: true });
document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') point(e, 60); }, { capture: true, passive: true });
document.addEventListener('pointercancel', () => {
  pointed?.drop();
  pointed = null;
}, { capture: true, passive: true });

function el(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = 'none';
  audio.volume = 0.85;
  let raf = 0;
  const tick = () => {
    if (audio && audio.duration) set({ p: audio.currentTime / audio.duration });
    if (audio && !audio.paused) raf = requestAnimationFrame(tick);
  };
  audio.addEventListener('playing', () => {
    free = true;
    set({ playing: true, loading: false });
    misses = 0;
    const soon = after();
    coming();
    coming = soon ? warm(soon.albumId, soon.track) : () => {}; // so there's hardly a gap
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });
  // It's told late, and by then the next one may be on.
  audio.addEventListener('pause', () => audio!.paused && set({ playing: false }));
  audio.addEventListener('ended', () => (s.all ? next() : set(OFF)));
  audio.addEventListener('error', () => {
    if (!s.key || s.key !== loaded) return;
    if (audio!.src.startsWith('blob:') && canKeep) return again();
    nothing('Couldn’t play the preview');
  });
  return audio;
}

export function stopPreview() {
  audio?.pause();
  set(OFF);
}

/** What comes after the one that's on. */
const after = (): Tune | undefined => (s.all ? list[list.findIndex((x) => previewKey(x.albumId, x.track) === s.key) + 1] : undefined);
function next() {
  const to = after();
  if (to) void start(to);
  else stopPreview();
}
/** This one can't be played. In a list that's no reason to stop, unless it's one after the other. */
function nothing(why: string) {
  if (s.all && ++misses < 5) return next();
  stopPreview();
  if (!hush) toast(why);
}

/** What was fetched won't play here: the same song again, the plain way. */
function again() {
  canKeep = false;
  used('fault', { says: 'A song that was here wouldn’t play' });
  const x = s.key && ahead.get(s.key);
  if (x) void start(x);
}

async function start({ albumId, track }: Tune) {
  const key = previewKey(albumId, track);
  const a = el();
  a.pause();
  const x = canKeep ? ahead.get(key) : undefined;
  // If it's here it plays at once, and there's nothing to wait for.
  set({ key, loading: !x?.url, playing: !!x?.url, p: 0 });
  // Nearly here is still sooner than asking for it again.
  if (free && x?.stop) {
    await Promise.race([x.done, new Promise((r) => setTimeout(r, 300))]);
    if (s.key !== key) return;
  }
  const here = x?.url;
  if (here) a.src = here;
  else {
    x?.stop?.abort();
    const found = await findPreview(album(albumId), track);
    if (s.key !== key) return; // something else started meanwhile
    if (!found.url) {
      missing.add(key);
      return nothing(`No preview for “${track}”`);
    }
    a.src = found.url;
  }
  loaded = key;
  try {
    await a.play();
  } catch (e) {
    const { name } = e as Error;
    if (s.key !== key || name === 'AbortError') return;
    if (name !== 'NotSupportedError') stopPreview(); // the browser won't have it, and wouldn't have the next one either
    else if (!here) nothing('Couldn’t play the preview');
  }
}

/** Play or pause the 30-second preview of a track on an album. One of the list that's playing goes on from there. */
export function togglePreview(albumId: string, track: string) {
  const key = previewKey(albumId, track);
  if (s.key === key) return pauseOrGo();
  used('preview');
  playPreview(albumId, track);
}
/** Play it, whatever was on before. `quiet`: it goes on by itself, so if there's nothing to play that's not worth a message. */
export function playPreview(albumId: string, track: string, quiet = false) {
  const key = previewKey(albumId, track);
  if (s.all && !list.some((x) => previewKey(x.albumId, x.track) === key)) set({ all: false });
  hush = quiet;
  void start({ albumId, track });
}
export function pauseOrGo() {
  const a = el();
  if (s.loading) return s.all ? stopPreview() : undefined;
  if (a.paused) void a.play().catch(() => undefined);
  else a.pause();
}
/** One after the other, from the first. */
export function playAll(tunes: Tune[]) {
  // The same one twice would send it back to the first.
  list = tunes.filter((t, i) => tunes.findIndex((x) => previewKey(x.albumId, x.track) === previewKey(t.albumId, t.track)) === i);
  misses = 0;
  hush = false;
  used('preview', { all: true });
  set({ all: true });
  void start(list[0]);
}
/** The list has left the screen. What's on may still be somewhere else on it. */
export function endAll() {
  if (!s.all) return;
  set({ all: false });
  leaves(s.key);
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

// Previews stop once nothing on screen shows the track any more (you navigated away).
const mounted = new Map<string, number>();
const leaves = (key: string | null) => window.setTimeout(() => {
  if (key && !mounted.get(key) && s.key === key && !s.all) stopPreview();
}, 400);

/** Have a song ready for as long as this is on the screen. */
export function useWarm(albumId: string, track: string | undefined, when = true) {
  useEffect(() => (when && track ? warm(albumId, track) : undefined), [albumId, track, when]);
}

/** Is anything playing? Between two of a list it still is. */
export const usePlaying = () => useSyncExternalStore(subscribe, () => s.playing || (s.all && s.loading));
/** The list: whether it's on, and going. */
export const useAll = () => useSyncExternalStore(subscribe, () => (!s.all ? 'off' : s.playing || s.loading ? 'on' : 'paused'));

export function usePreview(albumId: string, track: string) {
  const key = previewKey(albumId, track);
  // Only the one that's on follows along: there can be a whole year of them on a page.
  const st = useSyncExternalStore(subscribe, () => (s.key === key ? s : OFF));
  useEffect(() => {
    mounted.set(key, (mounted.get(key) ?? 0) + 1);
    return () => {
      mounted.set(key, (mounted.get(key) ?? 1) - 1);
      leaves(key);
    };
  }, [key]);
  return { on: st.key === key, playing: st.playing, loading: st.loading, p: st.p, missing: missing.has(key) };
}
