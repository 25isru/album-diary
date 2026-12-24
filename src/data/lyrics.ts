import type { Album } from './types';

// Lyrics are on Genius, which names its pages after the artist and the title. It has no list of them to ask,
// so the address is made the way it makes them.

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ');
const name = (s: string) => {
  const t = s.replace(/[\s_/-]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return t && t[0].toUpperCase() + t.slice(1);
};
/** "L.A. Woman" → "La-woman", in the names of artists and songs. */
const joined = (s: string) => name(plain(s).replace(/[^A-Za-z0-9\s_/-]+/g, ''));
/** "L.A. Woman" → "L-a-woman", in the names of albums. */
const split = (s: string) => name(plain(s).replace(/[^A-Za-z0-9]+/g, '-'));

const search = (q: string) => `https://genius.com/search?q=${encodeURIComponent(q)}`;

/** The album on Genius, with all its songs. */
export function albumLyrics(a: Album): string {
  const [by, title] = [joined(a.artist), split(a.title)];
  // Nothing is left of a name in, say, Japanese.
  return by && title ? `https://genius.com/albums/${by}/${title}` : search(`${a.artist} ${a.title}`);
}

/** What Apple adds to a song's name: guests, and which edition it's from. */
const GUESTS = /\s*[([](feat|ft|with)\b[^()[\]]*[)\]]/gi;
const MADE = '(remaster(ed)?|mono|stereo|bonus track|\\d{4} (mix|version))';
const EDITIONS = new RegExp(`\\s*[([][^()[\\]]*\\b${MADE}\\b[^()[\\]]*[)\\]]|\\s+-\\s+[^-]*\\b${MADE}\\b.*$`, 'gi');

/** One of its songs. */
export function songLyrics(a: Album, song: string): string {
  const title = song.replace(GUESTS, '').replace(EDITIONS, '').trim() || song;
  return joined(a.artist) && joined(title) ? `https://genius.com/${joined(`${a.artist} ${title}`)}-lyrics` : search(`${a.artist} ${title}`);
}
