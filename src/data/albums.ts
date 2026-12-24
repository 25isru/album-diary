import type { Album } from './types';
import { famousAlbums, searchMusicBrainz } from './musicbrainz';
import { cleanTitle, core, EDITION, norm, shortTitle, terms } from './titles';
import { NEUTRAL as GREY, TONE_VERSION, toneOf } from './tone';

export { cleanTitle, core, norm, shortTitle };

// Albums come from Apple's free iTunes Search API (no key), and from MusicBrainz when Apple doesn't have them. Every album either of you
// touches is also saved to Firestore (see store.ts), so it loads instantly next time.

const API = 'https://itunes.apple.com';
/** Store front: you're both in Sweden, so availability and previews match yours. */
export const COUNTRY = 'SE';
export const NEUTRAL: Album['cover'] = { bg: GREY };
/** A saved album whose colour was worked out the old way counts as not having one yet. */
export const freshTone = (a: Album): Album => (a.toned && a.cover.v !== TONE_VERSION ? { ...a, cover: NEUTRAL, toned: false } : a);

const known = new Map<string, Album>();
const listeners = new Set<() => void>();
let notifyQueued = false;
function notify() {
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => {
    notifyQueued = false;
    listeners.forEach((f) => f());
  });
}
/** Called whenever album details (or their colours) change. */
export function onAlbumsChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Add albums we now know about. Colours, genres and links already found are never lost. */
export function rememberAlbums(list: Album[]) {
  let changed = false;
  for (const a of list) {
    const prev = known.get(a.id);
    let next = prev?.toned && !a.toned ? { ...a, cover: prev.cover, toned: true } : a;
    if (prev?.genres && !a.genres) next = { ...next, genres: prev.genres };
    if (prev?.spotify !== undefined && a.spotify === undefined) next = { ...next, spotify: prev.spotify };
    if (prev && JSON.stringify(prev) === JSON.stringify(next)) continue;
    known.set(a.id, next);
    changed = true;
  }
  if (changed) notify();
}

export const knownAlbum = (id: string): Album | undefined => known.get(id);

const placeholders = new Map<string, Album>();
/** An album by id. Unknown ids get a stand-in while Apple is asked for the details, so screens never break. */
export function album(id: string): Album {
  const a = known.get(id);
  if (a) return a;
  wantAlbum(id);
  let p = placeholders.get(id);
  if (!p) {
    p = { id, title: 'Unknown album', artist: '', year: 0, genre: '', art: '', cover: NEUTRAL, toned: false, itunesId: Number(id.slice(2)) || 0, tracks: 0, url: '', kind: 'album' };
    placeholders.set(id, p);
  }
  return p;
}

/** Artwork at a size that looks sharp for `px` CSS pixels. */
export function artUrl(a: Album, px: number): string {
  const want = px * Math.min(window.devicePixelRatio || 1, 3);
  // Few sizes, so the same file serves lists, calendars and posts.
  return artFile(a, want <= 168 ? 160 : want <= 300 ? 300 : want <= 420 ? 400 : want <= 700 ? 600 : 1200);
}
/** One of those files. 600 is the one a page opens with: sharp enough while it moves, and quick to fetch. */
export function artFile(a: Album, size: number): string {
  // Cover Art Archive (see musicbrainz.ts) only has these.
  if (a.art.startsWith('https://coverartarchive.org/')) return a.art.replace(/front-\d+$/, size <= 300 ? 'front-250' : size <= 600 ? 'front-500' : 'front-1200');
  return a.art.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, `/${size}x${size}bb.jpg`);
}

interface ITunesCollection {
  wrapperType?: string;
  artistId?: number;
  collectionType?: string;
  collectionId: number;
  collectionName: string;
  artistName: string;
  artworkUrl100?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  trackCount?: number;
  collectionViewUrl?: string;
  collectionExplicitness?: string;
}

/** True when Apple's title carries an edition tag that the shown title drops. */
export const isEdition = (c: ITunesCollection) => {
  const t = c.collectionName.replace(/ - (Single|EP)$/i, '');
  return EDITION.test(t) || /\d+(st|nd|rd|th) anniversary/i.test(t);
};

export function fromITunes(c: ITunesCollection): Album {
  let title = c.collectionName.trim();
  let kind: Album['kind'] = 'album';
  if (/ - Single$/i.test(title)) {
    kind = 'single';
    title = title.replace(/ - Single$/i, '');
  } else if (/ - EP$/i.test(title)) {
    kind = 'ep';
    title = title.replace(/ - EP$/i, '');
  }
  title = cleanTitle(title);
  const id = `it${c.collectionId}`;
  const prev = known.get(id);
  return {
    id,
    title,
    artist: c.artistName,
    year: Number(c.releaseDate?.slice(0, 4)) || 0,
    genre: c.primaryGenreName ?? '',
    art: c.artworkUrl100 ?? '',
    cover: prev?.toned ? prev.cover : NEUTRAL,
    toned: !!prev?.toned,
    itunesId: c.collectionId,
    tracks: c.trackCount ?? 0,
    url: (c.collectionViewUrl ?? '').replace(/([?&])uo=\d+&?/, '$1').replace(/[?&]$/, ''),
    kind
  };
}

const searches = new Map<string, Album[]>();
const discographies = new Map<number, ITunesCollection[]>();

/** Apple turns away the odd request when several come quickly (403), and answers it a moment later. */
async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  for (let n = 0; ; n++) {
    const r = await fetch(url, { signal });
    if (r.ok) return (await r.json()) as T;
    if (![403, 429, 503].includes(r.status) || n === 3) throw new Error(`Search failed (${r.status})`);
    await new Promise((next) => setTimeout(next, 400 * (n + 1)));
    signal?.throwIfAborted();
  }
}

/** All of an artist's albums (Apple's album search misses some, e.g. "brat charli xcx" finds no BRAT). */
async function discography(artistId: number, signal?: AbortSignal): Promise<ITunesCollection[]> {
  const hit = discographies.get(artistId);
  if (hit) return hit;
  const { results } = await getJSON<{ results: ITunesCollection[] }>(
    `${API}/lookup?id=${artistId}&entity=album&limit=200&country=${COUNTRY}&lang=en_us`, signal);
  const list = results.filter((c) => c.wrapperType === 'collection' && c.collectionId && c.collectionName);
  discographies.set(artistId, list);
  return list;
}

/** A song result, which carries the details of the album it's on. */
interface ITunesSong {
  collectionId?: number;
  collectionName?: string;
  collectionArtistName?: string;
  artistName: string;
  artistId?: number;
  artworkUrl100?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  trackCount?: number;
  discCount?: number;
  collectionViewUrl?: string;
  collectionExplicitness?: string;
}

/**
 * Search Apple's catalogue for albums. Apple's album search misses a lot: "refused the shape of punk to come"
 * finds nothing, explicit albums never show (only their clean versions, if any), and a query with "xxx" in it
 * gets a generic list. So songs are searched too and the albums they're on count as results, artists are
 * searched to tell who the query names, and that artist's albums are checked for the rest of it.
 * Albums first, then EPs, then singles.
 * When Apple doesn't seem to have it, `soFar` gets what there is while MusicBrainz is asked, which can take seconds.
 */
export async function searchAlbums(query: string, signal?: AbortSignal, soFar?: (albums: Album[]) => void): Promise<Album[]> {
  const q = query.trim();
  const key = norm(q) || q.toLowerCase(); // norm leaves nothing of a title in, say, Japanese
  const cached = searches.get(key);
  if (cached) return cached;
  const words = core(q);
  const want = words.join(' ');
  // No media=music here: with it, Apple sends iPhones to its Music app instead of answering.
  const url = (entity: string, limit = 50) =>
    `${API}/search?${new URLSearchParams({ term: q, entity, limit: String(limit), country: COUNTRY, lang: 'en_us' })}`;
  const [albumRes, songRes, artistRes] = await Promise.allSettled([
    getJSON<{ results: ITunesCollection[] }>(url('album'), signal),
    getJSON<{ results: ITunesSong[] }>(url('song'), signal),
    getJSON<{ results: { artistId?: number; artistName?: string }[] }>(url('musicArtist', 5), signal)
  ]);
  if (albumRes.status === 'rejected' && songRes.status === 'rejected') throw albumRes.reason;

  // Each album's best position in Apple's results (Infinity if it only turned up in a discography),
  // and its place in the named artist's discography (Infinity if it didn't).
  const candidates = new Map<number, { c: ITunesCollection; pos: number; disc: number }>();
  const add = (c: ITunesCollection, pos: number, disc = Infinity) => {
    const prev = candidates.get(c.collectionId);
    if (!prev) candidates.set(c.collectionId, { c, pos, disc });
    else candidates.set(c.collectionId, { c: pos < prev.pos ? c : prev.c, pos: Math.min(pos, prev.pos), disc: Math.min(disc, prev.disc) });
  };
  if (albumRes.status === 'fulfilled') {
    albumRes.value.results
      .filter((c) => c.collectionId && c.collectionName && (!c.wrapperType || c.wrapperType === 'collection'))
      .forEach((c, i) => add(c, i));
  }
  // Big box sets can go by the name of one album in them (a 10-disc "Blue"): the album itself comes first.
  const boxes = new Set<number>();
  /** How many of its songs came up. When it's a lot, that's the album people mean by these words. */
  const songs = new Map<number, number>();
  if (songRes.status === 'fulfilled') {
    songRes.value.results.forEach((s, i) => {
      if (!s.collectionId || !s.collectionName) return;
      if ((s.discCount ?? 1) > 3) boxes.add(s.collectionId);
      songs.set(s.collectionId, (songs.get(s.collectionId) ?? 0) + 1);
      add({
        wrapperType: 'collection', collectionId: s.collectionId, collectionName: s.collectionName, artistId: s.artistId,
        artistName: s.collectionArtistName || s.artistName, artworkUrl100: s.artworkUrl100, releaseDate: s.releaseDate,
        primaryGenreName: s.primaryGenreName, trackCount: s.trackCount, collectionViewUrl: s.collectionViewUrl,
        collectionExplicitness: s.collectionExplicitness
      }, i);
    });
  }

  // If the query names an artist ("brat charli xcx"), look through their albums for the rest of it ("brat").
  // The artist naming the most words wins, so "velvet underground" is the band and not someone called "Velvet".
  // Apple's artist search counts only when the query names something besides the artist ("xxx danny brown"),
  // so a one-word search like "brown" doesn't turn into some artist called Brown. Either way, if the query
  // names more than the artist, one of their albums has to be that ("good kid maad city" is Kendrick's
  // album, not the band Good Kid).
  let artist: { artistId?: number; artistName: string } | undefined;
  let artistWords: string[] = [];
  const consider = (a: { artistId?: number; artistName?: string }, fromSearch: boolean) => {
    const aw = core(a.artistName ?? '');
    if (!a.artistId || !aw.length || aw.length <= artistWords.length || !aw.every((w) => words.includes(w))) return;
    if (fromSearch && aw.length >= words.length) return;
    artist = { artistId: a.artistId, artistName: a.artistName ?? '' };
    artistWords = aw;
  };
  for (const { c } of candidates.values()) consider(c, false);
  if (artistRes.status === 'fulfilled') artistRes.value.results.forEach((a) => consider(a, true));
  let rest = words.filter((w) => !artistWords.includes(w));
  /** By the named artist, under any credit that names them ("The Velvet Underground & Nico", "Iggy & The Stooges"). */
  const byArtist = (c: ITunesCollection) => !!artist && (c.artistId === artist.artistId || artistWords.every((w) => core(c.artistName).includes(w)));
  if (artist?.artistId) {
    try {
      const all = await discography(artist.artistId, signal);
      const named = (c: ITunesCollection) => {
        const title = core(fromITunes(c).title).join(' ');
        return !rest.length || rest.every((w) => title.includes(w));
      };
      if (!all.some(named)) {
        artist = undefined;
        artistWords = [];
        rest = words;
      } else all.forEach((c, i) => named(c) && add(c, Infinity, i));
    } catch {
      /* the search results still stand */
    }
  }
  // Where Apple itself ranks the named artist: another artist's album with the exact title still comes first
  // when Apple ranks it at least as high ("raw power" is Iggy's album, not the band Raw Power).
  let artistBest = Infinity;
  for (const { c, pos } of candidates.values()) if (byArtist(c)) artistBest = Math.min(artistBest, pos);

  const scored = [...candidates.values()].map(({ c, pos, disc }) => {
    const a = fromITunes(c);
    const title = core(a.title).join(' ');
    const by = core(a.artist).join(' ');
    const both = `${by} ${title}`;
    const exact = title === want || both === want || `${title} ${by}` === want;
    // Apple's order where it ranked the album; otherwise after the artist's best-known albums, in discography order.
    let score = pos < Infinity ? pos : 10 + disc / 10;
    if (a.kind === 'ep') score += 15;
    if (a.kind === 'single') score += 40;
    if (c.collectionExplicitness === 'cleaned') score += 1;
    if (boxes.has(c.collectionId)) score += 60;
    if (isEdition(c)) score += 3; // prefer the original release over anniversary and deluxe editions
    const wellKnown = exact && (songs.get(c.collectionId) ?? 0) >= 8;
    if (wellKnown) score -= 10; // "exile on main st" is the Stones, not someone's covers of it
    if (byArtist(c)) {
      if (rest.length && title === rest.join(' ')) score -= 100; // "rolling stones exile on main st"
      else if (rest.length && rest.every((w) => title.includes(w))) score -= 60;
      else if (!rest.length && exact) score -= 50; // the self-titled album
      else score -= 20; // the artist's other albums, above other people's albums that happen to share the name
    } else if (exact && (!artist || rest.length || pos <= artistBest || wellKnown)) score -= 50; // well known: "mamas gun" is Erykah Badu's album first, then the band
    else if (words.every((w) => both.includes(w))) score -= 10;
    return { a, score, explicit: c.collectionExplicitness === 'explicit' && !boxes.has(c.collectionId), clean: c.collectionExplicitness === 'cleaned', artistId: c.artistId };
  }).sort((x, y) => x.score - y.score);

  // Apple lists explicit and clean versions (and repeats) separately: keep one of each, the original where
  // there is one, in the place of whichever ranked best. Album search only finds clean versions, so for the
  // ones near the top, the artist's albums are checked for the original.
  const twin = (a: Album) => `${norm(a.artist)}|${norm(a.title)}|${a.kind}`;
  const original = new Map<string, Album>();
  for (const { a, explicit } of scored) if (explicit && !original.has(twin(a))) original.set(twin(a), a);
  const cleanArtists = [...new Set(scored.slice(0, 8)
    .filter((s) => s.clean && s.artistId && !original.has(twin(s.a)))
    .map((s) => s.artistId as number))].slice(0, 2);
  for (const r of await Promise.allSettled(cleanArtists.map((id) => discography(id, signal)))) {
    if (r.status !== 'fulfilled') continue;
    for (const c of r.value) {
      if (c.collectionExplicitness !== 'explicit') continue;
      const a = fromITunes(c);
      if (!original.has(twin(a))) original.set(twin(a), a);
    }
  }
  const seen = new Set<string>();
  const albums: Album[] = [];
  for (const { a } of scored) {
    const k = twin(a);
    if (seen.has(k) || seen.has(a.id)) continue;
    const pick = original.get(k) ?? a;
    seen.add(k);
    seen.add(a.id);
    seen.add(pick.id);
    albums.push(pick);
    if (albums.length === 25) break;
  }

  const apple = [...[...candidates.values()].map(({ c }) => c), ...((artist?.artistId && discographies.get(artist.artistId)) || [])].map(fromITunes);
  rememberAlbums(albums);
  // "lemonade", "nevermind": several albums by that name, and Apple's search doesn't say which one everybody means, takes
  // the word for some artist, or leaves the album out.
  const exactly = scored.filter(({ a }) => a.kind === 'album' && core(a.title).join(' ') === want);
  const by = new Set(exactly.map(({ a }) => core(a.artist).join(' ')).filter((x) => !artist || x !== artistWords.join(' ')));
  const shared = !rest.length === !!artist && by.size >= (artist ? 1 : 3) && !exactly.some(({ a }) => (songs.get(a.itunesId) ?? 0) >= 8);
  const complete = shared
    ? await addFamous(albums, words, signal, () => soFar?.([...albums]))
    : await addMissing(albums, apple, q, signal, () => soFar?.([...albums]));
  if (!complete && !albums.length) throw new Error('Search incomplete');
  rememberAlbums(albums);
  if (complete && [albumRes, songRes, artistRes].every((x) => x.status === 'fulfilled')) searches.set(key, albums);
  return albums;
}

/**
 * Apple doesn't carry everything. When nothing it found is the album asked for, look in MusicBrainz as well and
 * add what Apple is missing: the album itself goes first, others by that name or artist after Apple's matches.
 * Resolves to false if MusicBrainz couldn't be reached, so the next search tries again.
 */
async function addMissing(albums: Album[], apple: Album[], query: string, signal?: AbortSignal, asking?: () => void): Promise<boolean> {
  const words = core(query);
  if (!words.length) return true;
  const last = words.length - 1;
  const is = (w: string, i: number, x: string) => x === w || (i === last && x.startsWith(w)); // the last word may still be being typed
  /** Every word of the search is in the title or the artist's name. */
  const covers = (a: Album, names = a.artist) => {
    const has = core(`${a.title} ${names}`);
    return words.every((w, i) => has.some((x) => is(w, i, x)));
  };
  /** …and the search has the whole title. */
  const named = (a: Album, names?: string) => {
    const title = core(a.title);
    return !!title.length && title.every((x) => words.some((w, i) => is(w, i, x))) && covers(a, names);
  };
  if (albums.some((a) => a.kind !== 'single' && named(a))) return true;
  if (albums.filter((a) => covers(a)).length >= 6 && words.length < 3) return true; // an artist or word Apple knows well

  asking?.();
  let found;
  try {
    found = await searchMusicBrainz(terms(query), signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    return false;
  }
  const flat = (a: Album) => core(a.title).join('');
  const same = (x: Album, y: Album) => {
    const [s, t] = [flat(x), flat(y)].sort((m, n) => m.length - n.length);
    const [by, or] = [core(x.artist), core(y.artist)].sort((m, n) => m.length - n.length);
    return (s === t || (s.length > 3 && t.startsWith(s))) && by.length > 0 && by.every((w) => or.includes(w));
  };
  const extra = found.filter((f) => covers(f.a, f.names) && !apple.some((a) => same(a, f.a)));
  const titled = (f: (typeof extra)[number]) => Number(covers(f.a, ''));
  const exact = extra.filter((f) => named(f.a, f.names)).slice(0, 3);
  const rest = extra.filter((f) => !exact.includes(f) && !f.minor)
    .sort((x, y) => titled(y) - titled(x) || y.releases - x.releases).slice(0, 10);

  // Apple often has the album after all and just doesn't find it by its title. Its version has previews, so look
  // through the artist's albums there and use that one where it exists.
  const artists = [...new Set([...exact, ...rest].map((f) => f.a.artist))].slice(0, 2);
  const theirs = (await Promise.all(artists.map((name) => artistAlbums(name, signal).catch(() => [])))).flat();
  if (signal?.aborted) throw signal.reason;
  const best = (list: typeof extra) => {
    const out: Album[] = [];
    for (const { a } of list) {
      const own = theirs.filter((x) => same(x, a));
      const pick = own.find((x) => flat(x) === flat(a)) ?? own[0] ?? a;
      if (!albums.some((x) => x.id === pick.id) && !out.includes(pick)) out.push(pick);
    }
    return out;
  };
  const first = best(exact);
  const others = best(rest).filter((a) => !first.includes(a));
  const after = albums.reduce((n, a, i) => (covers(a) ? i + 1 : n), 0);
  albums.splice(after, 0, ...others);
  albums.unshift(...first);
  return true;
}

/** Puts the well-known albums by this name first, where many share it. False if MusicBrainz couldn't be reached. */
async function addFamous(albums: Album[], words: string[], signal: AbortSignal | undefined, asking: () => void): Promise<boolean> {
  asking();
  const want = words.join(' ');
  const by = (a: Album) => core(a.artist).join(' ');
  try {
    const found = await famousAlbums(words, (t) => core(t).join(' ') === want, signal);
    const first = await Promise.all(found.map(async ({ a }) => {
      // Apple's own version has previews. Its title can have more to it ("LEMONADE - The 2nd Album").
      const own = (list: Album[]) => {
        const theirs = list.filter((x) => x.kind === 'album' && by(x) === by(a));
        return theirs.find((x) => core(x.title).join(' ') === want) ?? theirs.find((x) => core(x.title).join(' ').startsWith(`${want} `));
      };
      return own(albums) ?? own(await artistAlbums(a.artist, signal).catch(() => [])) ?? a;
    }));
    if (signal?.aborted) throw signal.reason;
    // Between those, Apple's order: it knows what's played now ("discovery" is Daft Punk's before ELO's).
    const rest = albums.filter((a) => !first.some((x) => x.id === a.id));
    const top = [...albums.filter((a) => !rest.includes(a)), ...first.filter((x) => !albums.some((a) => a.id === x.id))];
    albums.splice(0, albums.length, ...top, ...rest);
    return true;
  } catch (e) {
    if (signal?.aborted) throw e;
    return false;
  }
}

/** An artist's albums on Apple, by name. */
async function artistAlbums(name: string, signal?: AbortSignal): Promise<Album[]> {
  const { results } = await getJSON<{ results: { artistId?: number; artistName?: string }[] }>(
    `${API}/search?${new URLSearchParams({ term: name, entity: 'musicArtist', limit: '5', country: COUNTRY, lang: 'en_us' })}`, signal);
  const hit = results.find((a) => a.artistId && norm(a.artistName ?? '') === norm(name));
  if (!hit?.artistId) return [];
  // Explicit originals before clean versions.
  const order = (c: ITunesCollection) => (c.collectionExplicitness === 'cleaned' ? 1 : 0) + (isEdition(c) ? 2 : 0);
  return [...await discography(hit.artistId, signal)].sort((x, y) => order(x) - order(y)).map(fromITunes);
}

// Ids we have no details for, gathered for a moment and then looked up together in one request.
// The store saves whatever comes back, so a missing album fixes itself for both of you.
const wanted = new Set<string>();
const asked = new Set<string>();
let lookupTimer = 0;
function wantAlbum(id: string) {
  if (asked.has(id) || !/^it\d+$/.test(id)) return;
  asked.add(id);
  wanted.add(id);
  if (!lookupTimer) lookupTimer = window.setTimeout(lookupWanted, 400);
}
async function lookupWanted() {
  lookupTimer = 0;
  const ids = [...wanted].slice(0, 150);
  ids.forEach((id) => wanted.delete(id));
  if (wanted.size) lookupTimer = window.setTimeout(lookupWanted, 3000);
  try {
    const { results } = await getJSON<{ results: ITunesCollection[] }>(
      `${API}/lookup?id=${ids.map((id) => id.slice(2)).join(',')}&country=${COUNTRY}&lang=en_us`);
    rememberAlbums(results.filter((c) => c.wrapperType === 'collection' && c.collectionId).map(fromITunes));
  } catch {
    ids.forEach((id) => asked.delete(id)); // try again next time one of them is shown
  }
}

/** Look an album up by id (for albums we've never seen, e.g. an old link). */
export async function lookupAlbum(id: string): Promise<Album | null> {
  const itunesId = Number(id.slice(2));
  if (!itunesId) return null;
  const r = await fetch(`${API}/lookup?id=${itunesId}&country=${COUNTRY}&lang=en_us`);
  if (!r.ok) return null;
  const { results } = (await r.json()) as { results: ITunesCollection[] };
  const c = results.find((x) => x.collectionId === itunesId);
  if (!c) return null;
  const a = fromITunes(c);
  rememberAlbums([a]);
  return a;
}

// ---------------------------------------------------------------------------
// Each album's colour, worked out from a small copy of its cover (see tone.ts).
// ---------------------------------------------------------------------------

const toning = new Set<string>();

export function ensureTone(a: Album) {
  if (a.toned || !a.art || toning.has(a.id)) return;
  toning.add(a.id);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    try {
      const cover = { bg: toneOf(img), v: TONE_VERSION };
      const cur = known.get(a.id) ?? a;
      known.set(a.id, { ...cur, cover, toned: true });
      notify();
    } catch {
      /* canvas blocked: it stays grey */
    }
  };
  img.onerror = () => toning.delete(a.id);
  img.src = artUrl(a, 64);
}

// ---------------------------------------------------------------------------

export const SERVICES = ['Apple Music', 'Spotify', 'YouTube Music'] as const;
export type Service = (typeof SERVICES)[number];
/** Spotify's apps write every space in a search they're given as "+". Not the non-breaking kind, which finds the same. */
const spotifyWords = (a: Album) => encodeURIComponent(`${a.artist} ${a.title}`.replace(/\s+/g, '\u00a0'));
/** Where an album is on a music service: its own page, or a search for it if that isn't known. */
export function serviceUrl(a: Album, service: Service): string {
  const q = encodeURIComponent(`${a.artist} ${a.title}`);
  return service === 'Spotify' ? `https://open.spotify.com/${a.spotify ? `album/${a.spotify}` : `search/${spotifyWords(a)}`}`
    : service === 'Apple Music' ? a.url || `https://music.apple.com/search?term=${q}`
    : `https://music.youtube.com/search?q=${q}`;
}
/** The same in the service's own app on a computer, if it has one. Phones open theirs from the ordinary link. */
export function appUrl(a: Album, service: Service): string | null {
  if (service === 'Spotify') return a.spotify ? `spotify:album:${a.spotify}` : `spotify:search:${spotifyWords(a)}`;
  if (service === 'Apple Music') return serviceUrl(a, service).replace(/^https:/, 'music:');
  return null;
}

// In development, editing this file reloads the page rather than running two copies of the sync side by side.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
