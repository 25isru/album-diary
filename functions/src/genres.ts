// Looks up a saved album's genres and where it is on Spotify, and saves them with it, for both of you.
import { findAlbum, lookUpGenres, lookUpSpotify } from '../../src/data/genreLookup';
import { how } from '../../src/data/musicbrainz';
import type { Album } from '../../src/data/types';
import { db } from './push';

how.headers = { 'User-Agent': 'album-genre-lookup/1.0' };
how.tries = 4;

/** What was found, or null if there was nothing to do. */
export async function findDetails(id: string): Promise<{ genres?: string[]; spotify?: string } | null> {
  const ref = db().collection('albums').doc(id);
  const saved = (await ref.get()).data();
  if (!saved || (saved.genres && saved.spotify !== undefined)) return null; // deleted, or done since
  const a = { kind: 'album', year: 0, tracks: 0, ...saved, id } as unknown as Album;
  const group = await findAlbum(a);
  const found: { genres?: string[]; spotify?: string } = {};
  if (!saved.genres) {
    found.genres = await lookUpGenres(a, group);
    await ref.update({ genres: found.genres }); // now, as the link takes another moment
  }
  if (saved.spotify === undefined) {
    found.spotify = await lookUpSpotify(a, group);
    await ref.update({ spotify: found.spotify });
  }
  return found;
}
