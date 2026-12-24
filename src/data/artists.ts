import { core, norm } from './titles';
import type { Album } from './types';

export interface Artist {
  name: string;
  /** Theirs among what the search found, albums first. */
  albums: Album[];
}

/** For telling whether two names or titles are the same. `norm` leaves nothing of one in, say, Japanese. */
export const nameKey = (s: string) => norm(s) || s.trim().toLowerCase();
const ORDER = { album: 0, ep: 1, single: 2 };

/**
 * The artists a search is for, out of the albums it found, and how many albums go before them. In order:
 * the one called exactly that; the one named next to an album ("brat charli xcx"), if that album is theirs;
 * or those it's part of the name of ("gaga"). An artist without a proper album has nothing on their page, so they're left out.
 */
export function artistsIn(query: string, found: Album[]): { artists: Artist[]; after: number } {
  const none = { artists: [], after: 0 };
  const q = core(query);
  const want = q.join(' ') || query.trim().toLowerCase();
  if (want.length < 2 || !found.length) return none;

  const by = new Map<string, Artist & { words: string[] }>();
  for (const a of found) {
    const key = nameKey(a.artist);
    if (!key || key === 'various artists') continue;
    const it = by.get(key) ?? { name: a.artist, albums: [], words: core(a.artist) };
    it.albums.push(a);
    by.set(key, it);
  }
  const all = [...by.values()].filter((x) => x.albums.some((a) => a.kind === 'album'));
  const top = nameKey(found[0].artist);
  const give = (list: Artist[], after: number) => ({
    artists: list.map(({ name, albums }) => ({ name, albums: [...albums].sort((x, y) => ORDER[x.kind] - ORDER[y.kind]) })), after
  });

  const exact = all.find((x) => (x.words.join(' ') || nameKey(x.name)) === want);
  if (exact) {
    if (nameKey(exact.name) === top) return give([exact], 0);
    // "Raw Power" is an album first: the band by that name goes under it, if it's more than a stray match.
    if (exact.albums.length > 1) return give([exact], 1);
  }
  const beside = all
    .filter((x) => x.words.length && x.words.length < q.length && x.words.every((w) => q.includes(w)))
    .filter((x) => x.albums.some((a) => q.filter((w) => !x.words.includes(w)).every((w) => core(a.title).includes(w))))
    .sort((x, y) => y.words.length - x.words.length)[0];
  if (beside) return give([beside], 1);

  // When it's an album's whole title ("blue"), one album isn't enough for an artist who only has the word in their name.
  const least = nameKey(found[0].title) === nameKey(query) ? 2 : 1;
  const part = all.filter((x) => q.length && x.albums.length >= least && q.every((w) => x.words.some((n) => n.startsWith(w))));
  // "Lady Gaga & Tony Bennett" says nothing that "Lady Gaga" doesn't.
  const own = part.filter((x) => !part.some((y) => y !== x && y.words.length < x.words.length && y.words.every((w) => x.words.includes(w)))).slice(0, 3);
  return own.length ? give(own, own.some((x) => nameKey(x.name) === top) ? 0 : 1) : none;
}
