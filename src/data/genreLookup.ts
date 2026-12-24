// Finds an album in MusicBrainz: what people there call its genre, and where it is on Spotify. Runs in the Cloud Functions
// for saved albums, and in the app for one you're only looking at.
import { genresIn, mbGet, pickGenres, type Group, type Vote } from './musicbrainz';
import { core, terms } from './titles';
import type { Album } from './types';

const words = (list: string[], raw: string, join: string) =>
  (list.length ? `(${list.join(` ${join} `)})` : `"${raw.replace(/["\\]/g, ' ')}"`); // core leaves nothing of, say, Japanese

/** The album in MusicBrainz: same title and artist, and of those the one from the same year, then the best known. */
async function findGroup(a: Pick<Album, 'title' | 'artist' | 'year' | 'kind'>, name = a.title): Promise<Group | undefined> {
  const title = core(name);
  const by = core(a.artist);
  const r = await mbGet<{ 'release-groups'?: Group[] }>('release-group', {
    query: `releasegroup:${words(terms(name), name, 'AND')} AND artist:${words(terms(a.artist), a.artist, 'OR')}`, limit: '25'
  });
  const flat = title.join('');
  const score = (g: Group) => {
    const t = core(g.title).join('');
    const names = core((g['artist-credit'] ?? []).flatMap((c) => [c.name, c.artist.name, ...(c.artist.aliases ?? []).map((x) => x.name)]).join(' '));
    if (by.length && !by.some((w) => names.includes(w))) return -1;
    const exact = t === flat;
    if (!exact && !(flat.length > 3 && (t.startsWith(flat) || flat.startsWith(t)))) return -1;
    const year = Number(g['first-release-date']?.slice(0, 4)) || 0;
    const kind = { album: 'Album', ep: 'EP', single: 'Single' }[a.kind];
    return (exact ? 400 : 0) + (by.every((w) => names.includes(w)) ? 200 : 0) + (g['primary-type'] === kind ? 100 : 0)
      + (Math.abs(year - a.year) <= 1 ? 60 : 0) + Math.min(50, g.count ?? 1);
  };
  return (r['release-groups'] ?? []).map((g) => ({ g, s: score(g) })).filter((x) => x.s >= 0).sort((x, y) => y.s - x.s)[0]?.g;
}

type Known = Pick<Album, 'id' | 'title' | 'artist' | 'year' | 'kind' | 'tracks'>;

/** This album in MusicBrainz, if it's there. */
export async function findAlbum(a: Known): Promise<Group | undefined> {
  if (a.id.startsWith('mb')) return mbGet<Group>(`release-group/${a.id.slice(2)}`, { inc: 'tags+artist-credits' });
  const group = await findGroup(a);
  // Apple adds things in brackets that aren't in the title: "Crystal Castles (II)".
  const plain = a.title.replace(/\s*[([][^()[\]]*[)\]]\s*$/, '');
  return group || !plain || plain === a.title ? group : findGroup(a, plain);
}

export async function lookUpGenres(a: Known, group: Group | undefined): Promise<string[]> {
  let artist: string | undefined;
  if (group) {
    // The search already says what people voted, so most albums take a single request.
    const own = await genresIn(group);
    if (own.length) return own;
    artist = group['artist-credit']?.[0]?.artist.id;
  } else {
    const r = await mbGet<{ artists?: { id: string; name: string; aliases?: { name: string }[] }[] }>('artist', { query: `artist:${words(terms(a.artist), a.artist, 'AND')}`, limit: '10' });
    artist = r.artists?.find((x) => [x.name, ...(x.aliases ?? []).map((y) => y.name)].some((n) => core(n).join(' ') === core(a.artist).join(' ')))?.id;
  }
  return artist ? pickGenres((await mbGet<{ genres?: Vote[] }>(`artist/${artist}`, { inc: 'genres' })).genres ?? []) : [];
}

interface Release {
  title: string;
  disambiguation?: string;
  media?: { 'track-count'?: number }[];
  relations?: { ended?: boolean; url?: { resource: string } }[];
}
const EXTRA = /deluxe|expanded|anniversary|bonus|edition|remix|live|demo|instrumental|box/i;

/** Its id on Spotify, from the links people add to an album's releases. Empty if nobody has. */
export async function lookUpSpotify(a: Known, group: Group | undefined): Promise<string> {
  if (!group) return '';
  const found = new Map<string, number>();
  // Famous albums have hundreds of releases, a hundred at a time.
  for (let offset = 0; offset < 400 && !found.size; offset += 100) {
    const r = await mbGet<{ 'release-count'?: number; releases?: Release[] }>('release', { 'release-group': group.id, inc: 'url-rels media', limit: '100', offset: String(offset) });
    for (const x of r.releases ?? []) {
      const tracks = (x.media ?? []).reduce((n, m) => n + (m['track-count'] ?? 0), 0);
      // The album itself rather than a longer edition, and the one with as many tracks as the one you saved.
      const fits = (EXTRA.test(`${x.title.slice(a.title.length)} ${x.disambiguation ?? ''}`) ? 0 : 60) + (a.tracks && tracks ? 50 - Math.min(50, Math.abs(tracks - a.tracks) * 8) : 0);
      for (const rel of x.relations ?? []) {
        const id = rel.ended ? null : /open\.spotify\.com\/(?:intl-\w+\/)?album\/(\w{22})/.exec(rel.url?.resource ?? '')?.[1];
        // One that several releases link to is a safer bet.
        if (id) found.set(id, Math.max(found.get(id) ?? 0, fits) + 2);
      }
    }
    if (offset + 100 >= (r['release-count'] ?? 0)) break;
  }
  // Old links stop working, so Spotify is asked whether the album is still there.
  for (const [id] of [...found].sort((x, y) => y[1] - x[1]).slice(0, 5)) {
    const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/album/${id}`)}`);
    if (r.status !== 404) return id;
  }
  return '';
}
