// Album titles: without edition tags, shortened, and for matching. Shared with the Cloud Functions, so pushes name
// albums like the app does.

/** "(45th Anniversary Edition)", "[2009 Remaster]", "(2019 Mix)", "(Deluxe)" and the like, at the end of a title. */
export const EDITION = /\s*[([][^()[\]]*\b(edition|remaster(ed)?|deluxe|anniversary|expanded|bonus tracks?|super deluxe|mono|stereo|mix|version|reissue)\b[^()[\]]*[)\]]\s*$/i;

/** A title without edition tags: "Raw Power (2023 Remaster) [Iggy Mix]" → "Raw Power". */
export function cleanTitle(raw: string): string {
  let title = raw.trim().replace(/([([])[([]([^()[\]]*)[)\]]([)\]])/g, '$1$2$3'); // "Pink Moon ((Remastered))"
  for (let i = 0; i < 3 && EDITION.test(title); i++) title = title.replace(EDITION, '');
  return title.replace(/\s+\d+(st|nd|rd|th) anniversary$/i, '') || raw.trim();
}

/**
 * A track without its remaster tag: "Five Years (2012 Remaster)", "Hey Jude - Remastered 2015". One that says more, like
 * "(Live, Remastered)", stays as it is.
 */
export function cleanTrack(raw: string): string {
  const tag = /\s*(?:[([]([^()[\]]*)[)\]]|\s[-–—]\s+([^-–—]*))\s*$/.exec(raw);
  const says = tag?.[1] ?? tag?.[2] ?? '';
  if (!/\bremaster(ed)?\b/i.test(says) || norm(says).replace(/\b(re|digital|digitally|remaster|remastered|version|stereo|mono|\d{4})\b/g, '').trim()) return raw;
  return raw.slice(0, tag!.index).trim() || raw;
}

/** A title short enough for a one-line message: "The Idler Wheel Is Wiser…". */
export function shortTitle(title: string, max = 28): string {
  if (title.length <= max) return title;
  const cut = title.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut.slice(0, max)).replace(/[\s,:;–—-]+$/, '')}…`;
}

/** Lowercase, no accents or punctuation; dotted letters are one word ("m.A.A.d" is "maad", "R.E.M." is "rem"), and so is "Mama's" ("mamas"). */
export function norm(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’‘`´]/g, '')
    .replace(/\b([a-z0-9])\.(?=[a-z0-9]\b)/g, '$1')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Words people leave out: "velvet underground" means The Velvet Underground, "iggy stooges" Iggy & The Stooges. */
const FILLER = new Set(['the', 'and', 'a']);
/** The words of `s` that matter for matching. */
export const core = (s: string): string[] => norm(s).split(' ').filter((w) => w && !FILLER.has(w));
/** The same words for asking MusicBrainz, which keeps "isn't" and "day's" whole. */
export const terms = (s: string): string[] => core(s.replace(/(\p{L})['’](?=\p{L})/gu, '$1qz')).map((w) => w.replace('qz', "'"));
