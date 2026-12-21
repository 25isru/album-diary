import { useEffect, useSyncExternalStore } from 'react';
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

const KEY = 'rotation.tracks.v3';
const cache = new Map<string, Tracks>();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, Track[]>;
  Object.entries(saved).forEach(([id, tracks]) => cache.set(id, { status: 'ok', tracks }));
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

interface ITunesAlbum { collectionId: number; collectionName: string; artistName: string; trackCount?: number }
interface ITunesTrack { wrapperType: string; kind?: string; artistName?: string; trackNumber?: number; discNumber?: number; trackName?: string; trackTimeMillis?: number; previewUrl?: string }
interface ITunesArtist { artistId: number; artistName: string }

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

// Bracketed bits that only describe an edition, so "Revolver (Remastered)" still counts as Revolver.
// Anything else in brackets ("(II)") makes it a different album.
const EDITION = /remaster|deluxe|edition|version|anniversary|expanded|bonus|mono|stereo|explicit|clean|reissue|special|mix|\b(19|20)\d\d\b/i;
const onlyEditionTags = (s: string) => [...s.matchAll(/\((.*?)\)|\[(.*?)\]/g)].every((m) => EDITION.test(m[1] ?? m[2] ?? ''));

function score(c: ITunesAlbum, a: Album): number {
  const title = norm(a.title);
  const name = norm(c.collectionName);
  const artist = norm(a.artist);
  const by = norm(c.artistName);
  let s = 0;
  if (name === title) s += 5;
  else if (norm(c.collectionName, true) === norm(a.title, true) && onlyEditionTags(c.collectionName) && onlyEditionTags(a.title)) s += 4;
  else if (name.length >= 3 && title.endsWith(` ${name}`) && by === artist) s += 2; // "(III)" for "Crystal Castles (III)"
  else if (name.startsWith(title) || title.startsWith(name)) s += 1;
  if (by === artist) s += 3;
  else if (by.includes(artist) || artist.includes(by)) s += 1;
  if (/\b(live|karaoke|tribute|instrumental)\b/.test(name) && !/\b(live|karaoke|tribute|instrumental)\b/.test(title)) s -= 2;
  return s;
}

const API = 'https://itunes.apple.com';

const size = (c: ITunesAlbum) => ((c.trackCount ?? 0) < 4 ? 1000 : c.trackCount ?? 0);

function pickAlbum(list: ITunesAlbum[], a: Album): ITunesAlbum | undefined {
  return list
    .filter((c) => c.collectionId && c.collectionName)
    .map((c) => ({ c, s: score(c, a) }))
    .filter((x) => x.s >= 5)
    // Same score: the standard edition (fewest tracks, but not a single) over deluxe box sets.
    .sort((x, y) => y.s - x.s || size(x.c) - size(y.c))[0]?.c;
}

async function findAlbum(a: Album): Promise<ITunesAlbum | undefined> {
  // 1. Search for "artist title".
  const q = new URLSearchParams({ term: `${a.artist} ${a.title}`, entity: 'album', media: 'music', limit: '15' });
  const hit = pickAlbum((await get<{ results: ITunesAlbum[] }>(`${API}/search?${q}`)).results, a);
  if (hit) return hit;
  // 2. The search misses some albums (numbers, lowercase titles), so look through the artist's albums.
  const qa = new URLSearchParams({ term: a.artist, entity: 'musicArtist', media: 'music', limit: '5' });
  const artists = (await get<{ results: ITunesArtist[] }>(`${API}/search?${qa}`)).results;
  const artist = artists.find((x) => norm(x.artistName) === norm(a.artist)) ?? artists[0];
  if (!artist) return undefined;
  const albums = (await get<{ results: ITunesAlbum[] }>(`${API}/lookup?id=${artist.artistId}&entity=album&limit=200`)).results;
  return pickAlbum(albums, a);
}

async function fetchTracks(a: Album): Promise<Track[] | null> {
  const best = await findAlbum(a);
  if (!best) return null;
  const songs = await get<{ results: ITunesTrack[] }>(`${API}/lookup?id=${best.collectionId}&entity=song&limit=200`);
  const tracks = songs.results
    .filter((t) => t.wrapperType === 'track' && t.trackName)
    .map((t) => ({ n: t.trackNumber ?? 0, disc: t.discNumber ?? 1, name: t.trackName!, ms: t.trackTimeMillis ?? 0, preview: t.previewUrl ?? null }))
    .sort((x, y) => x.disc - y.disc || x.n - y.n);
  return tracks.length ? tracks : null;
}

const inflight = new Map<string, Promise<Track[] | null>>();

/** Look up an album's tracks (cached). Resolves to null when Apple doesn't have it. */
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
    const q = new URLSearchParams({ term: `${a.artist} ${name}`, entity: 'song', media: 'music', limit: '10' });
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
