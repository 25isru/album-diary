import { useEffect, useSyncExternalStore } from 'react';
import { album } from './albums';
import { findPreview, norm } from './music';
import { toast } from './store';
import { used } from './usage';

// One shared audio element for 30-second previews: starting a preview stops any other.

export interface PlayerState {
  key: string | null;
  loading: boolean;
  playing: boolean;
  /** 0–1 through the preview. */
  p: number;
}

let s: PlayerState = { key: null, loading: false, playing: false, p: 0 };
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const set = (next: Partial<PlayerState>) => {
  s = { ...s, ...next };
  listeners.forEach((f) => f());
};
/** Tracks that turned out to have no preview, so their buttons can say so. */
const missing = new Set<string>();

export const previewKey = (albumId: string, track: string) => `${albumId}:${norm(track)}`;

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
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });
  audio.addEventListener('pause', () => set({ playing: false }));
  audio.addEventListener('ended', () => set({ key: null, playing: false, p: 0 }));
  audio.addEventListener('error', () => {
    if (s.key) toast('Couldn’t play the preview');
    set({ key: null, playing: false, loading: false, p: 0 });
  });
  return audio;
}

export function stopPreview() {
  audio?.pause();
  set({ key: null, playing: false, loading: false, p: 0 });
}

/** Play or pause the 30-second preview of a track on an album. */
export async function togglePreview(albumId: string, track: string) {
  const key = previewKey(albumId, track);
  const a = el();
  if (s.key === key) {
    if (s.loading) return;
    if (a.paused) void a.play().catch(() => undefined);
    else a.pause();
    return;
  }
  a.pause();
  set({ key, loading: true, playing: false, p: 0 });
  used('preview');
  const found = await findPreview(album(albumId), track);
  if (s.key !== key) return; // something else started meanwhile
  if (!found.url) {
    missing.add(key);
    set({ key: null, loading: false });
    toast(`No preview for “${track}”`);
    return;
  }
  a.src = found.url;
  try {
    await a.play();
  } catch {
    if (s.key === key) set({ key: null, loading: false });
  }
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

// Previews stop once nothing on screen shows the track any more (you navigated away).
const mounted = new Map<string, number>();

/** Is any preview playing? */
export const usePlaying = () => useSyncExternalStore(subscribe, () => s.playing);

export function usePreview(albumId: string, track: string) {
  const key = previewKey(albumId, track);
  const st = useSyncExternalStore(subscribe, () => s);
  useEffect(() => {
    mounted.set(key, (mounted.get(key) ?? 0) + 1);
    return () => {
      mounted.set(key, (mounted.get(key) ?? 1) - 1);
      window.setTimeout(() => {
        if (!mounted.get(key) && s.key === key) stopPreview();
      }, 400);
    };
  }, [key]);
  const on = st.key === key;
  return { on, playing: on && st.playing, loading: on && st.loading, p: on ? st.p : 0, missing: missing.has(key) };
}
