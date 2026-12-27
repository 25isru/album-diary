// Looking for one song, to send it.
import { COUNTRY, fromITunes, rememberAlbums } from './albums';
import { cleanTrack, norm } from './titles';

export interface Song { albumId: string; track: string }

interface Found { trackName?: string; collectionId?: number; collectionName?: string; collectionArtistName?: string; artistName: string; artworkUrl100?: string; releaseDate?: string; primaryGenreName?: string; trackCount?: number; collectionViewUrl?: string }

export async function searchSongs(q: string, signal: AbortSignal): Promise<Song[]> {
  // No media=music here: with it, Apple sends iPhones to its Music app instead of answering.
  const res = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, entity: 'song', limit: '25', country: COUNTRY, lang: 'en_us' })}`, { signal });
  if (!res.ok) throw new Error(`Song search failed (${res.status})`);
  const { results } = (await res.json()) as { results: Found[] };
  const seen = new Set<string>();
  const out: Song[] = [];
  for (const x of results) {
    if (!x.trackName || !x.collectionId || !x.collectionName) continue;
    const track = cleanTrack(x.trackName);
    // The same song on a compilation is no use twice.
    const key = `${norm(track)} ${norm(x.artistName)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const a = fromITunes({ collectionId: x.collectionId, collectionName: x.collectionName, artistName: x.collectionArtistName ?? x.artistName, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, primaryGenreName: x.primaryGenreName, trackCount: x.trackCount, collectionViewUrl: x.collectionViewUrl });
    rememberAlbums([a]);
    out.push({ albumId: a.id, track });
    if (out.length === 6) break;
  }
  return out;
}
