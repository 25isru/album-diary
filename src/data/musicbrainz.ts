import type { Album } from './types';

// MusicBrainz, the open music database: for what Apple doesn't carry, like mixtapes and Bandcamp releases.
// Free, no key. Covers come from its sister project, the Cover Art Archive. No previews.

const API = 'https://musicbrainz.org/ws/2';
/** The server gives its name (browsers send their own), and gives up sooner: it runs again later. */
export const how: { headers?: Record<string, string>; tries: number } = { tries: 10 };

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => {
    clearTimeout(t);
    reject(signal.reason);
  }, { once: true });
});

/** Gives up on a request that gets no answer: another try is usually quicker than waiting for it. */
async function attempt(url: string, ms: number, signal?: AbortSignal): Promise<Response | null> {
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  const t = setTimeout(stop, ms);
  signal?.addEventListener('abort', stop, { once: true });
  try {
    return await fetch(url, { signal: ctl.signal, headers: how.headers });
  } catch (e) {
    if (signal?.aborted) throw e; // a newer search
    return null; // no answer, or the connection dropped
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', stop);
  }
}

let next = 0;
/** It's often too busy for everyone (503) and fine a moment later. It allows one request a second, tries included.
 * `within`: when to give up, in ms, if someone is waiting. */
export async function mbGet<T>(path: string, params: Record<string, string>, signal?: AbortSignal, within = Infinity): Promise<T> {
  const end = Date.now() + within;
  for (let n = 1; ; n++) {
    const at = Math.max(next, Date.now());
    next = at + 1050;
    if (at > Date.now()) await wait(at - Date.now(), signal);
    const r = await attempt(`${API}/${path}?${new URLSearchParams({ ...params, fmt: 'json' })}`, Math.min(12_000, end - Date.now()), signal);
    if (r?.ok) return (await r.json()) as T;
    if ((r && r.status !== 503) || n >= how.tries || Date.now() > end - 1050) throw new Error(`MusicBrainz ${r?.status ?? 'timeout'}`);
  }
}

let searching: Promise<unknown> = Promise.resolve();
/** Once nobody is waiting for a search. */
export const whenIdle = () => searching.catch(() => {});

export interface Vote { name: string; count: number }

/** Never shown: they say nothing. */
const NEVER = new Set(['alternative', 'alternative rock', 'classic rock', 'non-music']);
/** Only shown when there's nothing more exact. */
const BROAD = new Set([
  'rock', 'pop', 'electronic', 'hip hop', 'punk', 'metal', 'jazz', 'folk', 'soul', 'funk', 'blues', 'r&b', 'country', 'classical',
  'reggae', 'dance', 'edm', 'club', 'electro', 'experimental', 'psychedelic', 'indie', 'soundtrack', 'world', 'acoustic', 'vocal'
]);

/** The two genres that describe it best. One or two votes don't count next to a genre that has many. */
export function pickGenres(votes: Vote[]): string[] {
  const list = votes.filter((v) => v.count > 0 && !NEVER.has(v.name)).sort((x, y) => y.count - x.count);
  if (!list.length) return [];
  const enough = list[0].count > 1 ? Math.max(2, list[0].count * 0.2) : 1;
  const strong = list.filter((v) => v.count >= enough);
  const exact = strong.filter((v) => !BROAD.has(v.name));
  return (exact.length ? exact.slice(0, 2) : strong.slice(0, 1)).map((v) => v.name);
}

/** What people voted for a release group. Its tags hold more than genres ("tree on cover"), so only known genres count. */
export async function genresIn(g: Group): Promise<string[]> {
  if (!g.tags?.length) return [];
  const { GENRES } = await import('./genreNames');
  return pickGenres(g.tags.filter((t) => GENRES.has(t.name)));
}

export interface Group {
  id: string;
  title: string;
  count?: number;
  'primary-type'?: string;
  'secondary-types'?: string[];
  'first-release-date'?: string;
  tags?: Vote[];
  'artist-credit'?: { name: string; joinphrase?: string; artist: { id: string; name: string; aliases?: { name: string }[] } }[];
}

export interface Found {
  a: Album;
  /** Every name the artist goes by, for matching. */
  names: string;
  /** Live recordings, compilations and singles: only wanted when asked for by name. */
  minor: boolean;
  /** How many times it has been released: a hint at how well known it is. */
  releases: number;
}

const MINOR = new Set(['Live', 'Compilation', 'Interview', 'Audiobook', 'Audio drama', 'Spokenword', 'DJ-mix']);

function toFound(g: Group): Found {
  const credit = g['artist-credit'] ?? [];
  // Some credits add a nickname in quotes: Devon Hendryx "The Rockwood Escape Plan".
  const shown = (c: (typeof credit)[number]) => (c.name.startsWith(`${c.artist.name} "`) ? c.artist.name : c.name);
  const type = g['primary-type'];
  return {
    a: {
      id: `mb${g.id}`,
      title: g.title,
      artist: credit.map((c) => shown(c) + (c.joinphrase ?? '')).join(''),
      year: Number(g['first-release-date']?.slice(0, 4)) || 0,
      genre: '',
      art: `https://coverartarchive.org/release-group/${g.id}/front-250`,
      cover: { bg: '#2c2c2f' },
      toned: false,
      itunesId: 0,
      tracks: 0,
      url: '',
      kind: type === 'EP' ? 'ep' : type === 'Single' ? 'single' : 'album'
    },
    names: credit.flatMap((c) => [c.name, c.artist.name, ...(c.artist.aliases ?? []).map((x) => x.name)]).join(' '),
    minor: (type !== 'Album' && type !== 'EP') || (g['secondary-types'] ?? []).some((t) => MINOR.has(t)),
    releases: g.count ?? 1
  };
}

/** Albums matching every word (a–z, 0–9 and '), the last one possibly still being typed. */
export async function searchMusicBrainz(words: string[], signal?: AbortSignal): Promise<Found[]> {
  const query = words.map((w, i) => (i === words.length - 1 ? `(${w} OR ${w}*)` : w)).join(' AND ');
  const ask = mbGet<{ 'release-groups'?: Group[] }>('release-group', { query, limit: '40' }, signal, 12_000);
  searching = ask;
  return Promise.all(((await ask)['release-groups'] ?? []).map(async (g) => {
    const f = toFound(g);
    const genres = await genresIn(g);
    if (genres.length) f.a.genres = genres;
    return f;
  }));
}

/** Of all the studio albums by this name, the well-known ones (released many times over), best known first. */
export async function famousAlbums(words: string[], is: (title: string) => boolean, signal?: AbortSignal): Promise<Found[]> {
  const query = `releasegroup:"${words.join(' ')}" AND primarytype:album AND status:official`;
  const ask = mbGet<{ 'release-groups'?: Group[] }>('release-group', { query, limit: '100' }, signal, 5_000);
  searching = ask;
  return ((await ask)['release-groups'] ?? []).filter((g) => is(g.title) && !g['secondary-types']?.length && (g.count ?? 0) >= 10)
    .map(toFound).sort((x, y) => y.releases - x.releases).slice(0, 3);
}

/** The tracklist of an album's first release. */
export async function musicBrainzTracks(id: string): Promise<{ n: number; disc: number; name: string; ms: number }[]> {
  const r = await mbGet<{ releases?: { date?: string; media?: { position?: number; tracks?: { position: number; title: string; length?: number }[] }[] }[] }>(
    'release', { 'release-group': id.slice(2), inc: 'recordings media', status: 'official', limit: '10' });
  const first = (r.releases ?? []).sort((x, y) => (x.date || '9').localeCompare(y.date || '9'))[0];
  return (first?.media ?? []).flatMap((m, d) => (m.tracks ?? []).map((t) => ({ n: t.position, disc: m.position ?? d + 1, name: t.title, ms: t.length ?? 0 })));
}
