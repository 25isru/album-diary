import { useEffect, useSyncExternalStore } from 'react';
import { COUNTRY } from './albums';
import { musicBrainzTracks } from './musicbrainz';
import { cleanTrack } from './titles';
import type { Album } from './types';

// Tracklists and 30-second previews from Apple's free iTunes Search API (no key needed).
// Found tracklists are kept in localStorage so each album is only looked up once.

export interface Track {
  n: number;
  disc: number;
  name: string;
  ms: number;
  preview: string | null;
}

export type Tracks = { status: 'loading' } | { status: 'ok'; tracks: Track[] } | { status: 'none' };

const KEY = 'rotation.tracks.v4';
const cache = new Map<string, Tracks>();
const named = (t: Track): Track => ({ ...t, name: cleanTrack(t.name) });
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, Track[]>;
  Object.entries(saved).forEach(([id, tracks]) => cache.set(id, { status: 'ok', tracks: tracks.map(named) }));
} catch {
  // ignore a broken cache
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
function persist() {
  const out: Record<string, Track[]> = {};
  cache.forEach((v, k) => {
    if (v.status === 'ok') out[k] = v.tracks;
  });
  try {
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch {
    // storage full: keep it in memory only
  }
}

/** Lowercase, no accents or punctuation. `loose` also drops anything in brackets ("(Remastered)"). */
export function norm(s: string, loose = false): string {
  let t = s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  if (loose) t = t.replace(/\(.*?\)|\[.*?\]/g, '');
  return t.replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

interface ITunesTrack { wrapperType: string; kind?: string; artistName?: string; trackNumber?: number; discNumber?: number; trackName?: string; trackTimeMillis?: number; previewUrl?: string }

// One request at a time, so a feed full of albums doesn't trip the API's rate limit.
let queue: Promise<unknown> = Promise.resolve();
function get<T>(url: string): Promise<T> {
  const next = queue.then(async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  });
  queue = next.catch(() => undefined);
  return next;
}

const API = 'https://itunes.apple.com';

async function fetchTracks(a: Album): Promise<Track[] | null> {
  if (a.id.startsWith('mb')) {
    const list = await musicBrainzTracks(a.id);
    return list.length ? list.map((t) => ({ ...t, preview: null })) : null;
  }
  if (!a.itunesId) return null;
  const songs = await get<{ results: ITunesTrack[] }>(`${API}/lookup?id=${a.itunesId}&entity=song&limit=200&country=${COUNTRY}&lang=en_us`);
  const tracks = songs.results
    .filter((t) => t.wrapperType === 'track' && t.trackName)
    .map((t) => ({ n: t.trackNumber ?? 0, disc: t.discNumber ?? 1, name: cleanTrack(t.trackName!), ms: t.trackTimeMillis ?? 0, preview: t.previewUrl ?? null }))
    .sort((x, y) => x.disc - y.disc || x.n - y.n);
  return tracks.length ? tracks : null;
}

const inflight = new Map<string, Promise<Track[] | null>>();

/** Look up an album's tracks (cached). Resolves to null when there isn't one. */
export function loadTracks(a: Album): Promise<Track[] | null> {
  const hit = cache.get(a.id);
  if (hit?.status === 'ok') return Promise.resolve(hit.tracks);
  if (hit?.status === 'none') return Promise.resolve(null);
  const running = inflight.get(a.id);
  if (running) return running;
  cache.set(a.id, { status: 'loading' });
  emit();
  const p = fetchTracks(a)
    .then((tracks) => {
      cache.set(a.id, tracks ? { status: 'ok', tracks } : { status: 'none' });
      if (tracks) persist();
      return tracks;
    })
    .catch(() => {
      cache.set(a.id, { status: 'none' });
      return null;
    })
    .finally(() => {
      inflight.delete(a.id);
      emit();
    });
  inflight.set(a.id, p);
  return p;
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** An album's tracklist; starts loading it when `load` is set. */
export function useTracks(a: Album | null, load = true): Tracks | undefined {
  const v = useSyncExternalStore(subscribe, () => (a ? cache.get(a.id) : undefined));
  useEffect(() => {
    if (a && load && !cache.has(a.id)) void loadTracks(a);
  }, [a, load]);
  return v;
}

/** The track that best matches what someone typed. */
export function findTrack(tracks: Track[], name: string): Track | undefined {
  const q = norm(name);
  if (!q) return undefined;
  const ql = norm(name, true);
  return tracks.find((t) => norm(t.name) === q)
    ?? tracks.find((t) => norm(t.name, true) === ql)
    ?? tracks.find((t) => norm(t.name, true).startsWith(ql) || ql.startsWith(norm(t.name, true)));
}

/** A track's preview: from the album's tracklist, or by searching for the song itself. */
export async function findPreview(a: Album, name: string): Promise<{ url: string | null; albumFound: boolean }> {
  const tracks = await loadTracks(a);
  const t = tracks ? findTrack(tracks, name) : undefined;
  if (t?.preview) return { url: t.preview, albumFound: true };
  try {
    const q = new URLSearchParams({ term: `${a.artist} ${name}`, entity: 'song', limit: '10', country: COUNTRY });
    const songs = (await get<{ results: ITunesTrack[] }>(`${API}/search?${q}`)).results;
    const artist = norm(a.artist);
    const song = songs.find((s) => s.previewUrl && s.trackName && norm(s.artistName ?? '').includes(artist) && findTrack([{ n: 0, disc: 1, name: s.trackName, ms: 0, preview: null }], name));
    return { url: song?.previewUrl ?? null, albumFound: !!tracks };
  } catch {
    return { url: null, albumFound: !!tracks };
  }
}

export function fmtDur(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
