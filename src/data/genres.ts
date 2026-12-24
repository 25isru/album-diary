import { knownAlbum, rememberAlbums } from './albums';
import { findAlbum, lookUpGenres, lookUpSpotify } from './genreLookup';
import { whenIdle } from './musicbrainz';
import { askServer } from './store';
import type { Album } from './types';

// Genres from MusicBrainz, where people vote for exact ones ("shoegaze") instead of Apple's "Alternative", and its links
// to Spotify. The server looks up every album you save. Here it's only for albums that aren't saved, in the background.

const queue: string[] = [];
const asked = new Set<string>();
/** Albums that need their link too: only those you can play from where you are. */
const links = new Set<string>();
let running = false;

const missing = (a: Album) => !a.genres || (links.has(a.id) && a.spotify === undefined);

/** One at a time; what's on screen now goes before what was asked for earlier, and a search goes before all of it. */
async function run() {
  while (queue.length) {
    const id = queue.pop()!;
    const a = knownAlbum(id);
    if (!a || !missing(a)) continue;
    await whenIdle();
    if (askServer(id)) continue; // saved meanwhile
    const add = (found: Partial<Album>) => rememberAlbums([{ ...(knownAlbum(id) ?? a), ...found }]);
    try {
      const group = await findAlbum(a);
      if (!a.genres) add({ genres: await lookUpGenres(a, group) });
      if (links.has(id) && a.spotify === undefined) add({ spotify: await lookUpSpotify(a, group) });
    } catch {
      // Offline or too busy: asked again the next time the album is on screen, after a break.
      asked.delete(id);
      links.delete(id);
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }
  running = false;
}

function ask(id: string) {
  if (askServer(id)) return;
  queue.push(id);
  if (!running) {
    running = true;
    window.setTimeout(() => void run(), 300);
  }
}

/** An album's genres, most fitting first. Asks for them if they haven't been looked up yet. */
export function genresOf(a: Album): string[] {
  if (a.genres?.length) return a.genres.map(label);
  if (a.genres) return a.genre && !/^alternative$/i.test(a.genre) ? [a.genre] : [];
  if (!asked.has(a.id) && knownAlbum(a.id)) {
    asked.add(a.id);
    ask(a.id);
  }
  return [];
}

/** Finds out where an album is on Spotify, so it's known by the time you want to play it. */
export function wantSpotify(a: Album) {
  if (a.spotify !== undefined || links.has(a.id) || !knownAlbum(a.id)) return;
  links.add(a.id);
  ask(a.id);
}

const CAPS: [RegExp, string][] = [[/\br&b\b/g, 'R&B'], [/\bedm\b/g, 'EDM'], [/\bidm\b/g, 'IDM'], [/\bebm\b/g, 'EBM'], [/\buk\b/g, 'UK'], [/\bmpb\b/g, 'MPB']];
/** "hip hop" → "Hip hop", "alternative r&b" → "Alternative R&B". */
function label(name: string): string {
  const s = CAPS.reduce((t, [re, to]) => t.replace(re, to), name);
  return s[0].toUpperCase() + s.slice(1);
}

/** "1991, shoegaze, noise pop". */
export function yearAndGenres(a: Album): string {
  return [a.year || '', ...genresOf(a).map((g) => (/^[A-Z][a-z]/.test(g) ? g[0].toLowerCase() + g.slice(1) : g))].filter(Boolean).join(', ');
}
