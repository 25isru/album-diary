import { useEffect, useSyncExternalStore } from 'react';
import { album } from './albums';
import { findPreview, loadTracks, norm } from './music';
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
    set({ playing: true, loading: false });
    misses = 0;
    const soon = after();
    if (soon) void loadTracks(album(soon.albumId)); // so there's hardly a gap
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });
  audio.addEventListener('pause', () => set({ playing: false }));
  audio.addEventListener('ended', () => (s.all ? next() : set(OFF)));
  audio.addEventListener('error', () => {
    if (s.key && s.key === loaded) nothing('Couldn’t play the preview');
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

async function start({ albumId, track }: Tune) {
  const key = previewKey(albumId, track);
  const a = el();
  a.pause();
  set({ key, loading: true, playing: false, p: 0 });
  const found = await findPreview(album(albumId), track);
  if (s.key !== key) return; // something else started meanwhile
  if (!found.url) {
    missing.add(key);
    return nothing(`No preview for “${track}”`);
  }
  a.src = found.url;
  loaded = key;
  try {
    await a.play();
  } catch (e) {
    if (s.key !== key || !s.loading) return;
    if ((e as Error).name === 'NotSupportedError') nothing('Couldn’t play the preview');
    else stopPreview(); // the browser won't have it, and wouldn't have the next one either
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
