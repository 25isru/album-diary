// What Fiona has been given. Nobody saves this anywhere: like her dinner it follows from the logs, both of yours together,
// so it's the same on both phones, and what she has can't get lost.
//
// The rules: it's an album a day that gets her things, never a rating (yours would give away your friend's), and nothing she
// got is ever taken back.
import { daysBetween, MONTHS, monthDays, YEAR, YEAR_START } from './dates';
import { norm } from './titles';
import type { Album, Log, Rec, Settings, State, UserId } from './types';

/** Where she wears it. One thing in each place. A toy she plays with when she feels like it. */
export type Slot = 'head' | 'face' | 'ear' | 'mouth' | 'neck' | 'toy';

type Rule =
  /** This many different albums between you, of a kind. */
  | { of: number; kind: (a: Album, genres: string[]) => boolean }
  /** By the same artist, whoever that is. */
  | { of: number; same: 'artist' }
  /** Days in a row with an album from each of you. */
  | { of: number; days: true }
  | { month: true }
  /** Both the same album, on the same day. */
  | { twins: true }
  /** Picks you sent each other that were listened to. */
  | { of: number; picks: true }
  /** Only a matter of time. */
  | { on: string };

export interface Thing {
  id: string;
  name: string;
  /** "Fiona got …" */
  a: string;
  slot: Slot;
  /** What it takes. */
  how: string;
  rule: Rule;
}

const is = (yes: RegExp, no?: RegExp) => (_: Album, genres: string[]) => genres.some((g) => yes.test(g) && !no?.test(g));
const from = (first: number, last: number) => (a: Album) => a.year >= first && a.year <= last;
const any = () => true;

const thing = (id: string, name: string, a: string, slot: Slot, how: string, rule: Rule): Thing => ({ id, name, a, slot, how, rule });
export const THINGS: Thing[] = [
  // What you listen to.
  thing('collar', 'Spiked collar', 'a spiked collar', 'neck', '10 punk albums', { of: 10, kind: is(/punk|hardcore|riot grrrl/, /post-punk|post-hardcore|digital/) }),
  thing('shades', 'Shades', 'shades', 'face', '10 hip hop albums', { of: 10, kind: is(/hip hop|\brap\b|\btrap\b|drill|grime|phonk/) }),
  thing('bow', 'Bow', 'a bow', 'head', '15 pop albums', { of: 15, kind: is(/^pop$|dance-pop|electropop|synth-?pop|teen pop|k-pop|j-pop|alt-pop|europop|power pop|sophisti-pop/) }),
  thing('ears', 'Cat ears', 'cat ears', 'head', '10 hyperpop albums', { of: 10, kind: is(/hyperpop|bubblegum bass|digicore|glitch pop|deconstructed club/) }),
  thing('beanie', 'Beanie', 'a beanie', 'head', '40 indie albums', { of: 40, kind: is(/indie|slacker|lo-fi|jangle|emo\b|slowcore/) }),
  thing('beret', 'Beret', 'a beret', 'head', '30 art pop or art rock albums', { of: 30, kind: is(/^art (pop|rock)/) }),
  thing('whistle', 'Whistle', 'a whistle', 'neck', '50 electronic albums', { of: 50, kind: is(/electronic|techno|house|trance|\bidm\b|\bedm\b|\buk bass\b|jungle|drum and bass|breakbeat|dubstep|uk garage|downtempo|trip hop|electroclash|rave|big beat/) }),
  thing('pin', 'Safety pin', 'a safety pin', 'ear', '15 post-punk albums', { of: 15, kind: is(/post-punk|goth|darkwave|coldwave|new wave|no wave/) }),
  thing('nightcap', 'Nightcap', 'a nightcap', 'head', '5 shoegaze or ambient albums', { of: 5, kind: is(/shoegaze|^ambient|dream pop|drone/, /ambient techno/) }),
  thing('round', 'Round glasses', 'round glasses', 'face', '5 psychedelic albums', { of: 5, kind: is(/psych|acid rock|krautrock/) }),
  thing('stars', 'Star glasses', 'star glasses', 'face', '40 soul or funk albums', { of: 40, kind: is(/soul|funk|disco|r&b|motown/, /pop soul/) }),
  thing('straw', 'Straw', 'a straw', 'mouth', '20 folk albums', { of: 20, kind: is(/folk|singer-songwriter/) }),
  thing('bowtie', 'Bow tie', 'a bow tie', 'neck', '5 jazz albums', { of: 5, kind: is(/jazz|\bbop\b|bossa|swing/) }),
  thing('horns', 'Horns', 'horns', 'head', '5 metal albums', { of: 5, kind: is(/metal|thrash|sludge|doom|hard rock/) }),
  thing('cowboy', 'Cowboy hat', 'a cowboy hat', 'head', '5 country albums', { of: 5, kind: is(/country|americana|bluegrass|honky/) }),
  thing('bolt', 'Lightning bolt', 'a lightning bolt', 'face', '5 glam albums', { of: 5, kind: is(/glam/) }),
  thing('muffs', 'Earmuffs', 'earmuffs', 'head', '15 noisy albums', { of: 15, kind: is(/noise|industrial/) }),
  thing('sunhat', 'Sun hat', 'a sun hat', 'head', '3 reggae or Latin albums', { of: 3, kind: is(/reggae|\bdub\b|\bska\b|latin|samba|bossa|mpb|flamenco|salsa|cumbia|afrobeat|rocksteady|tropic/) }),
  // When it's from.
  thing('tophat', 'Top hat', 'a top hat', 'head', '5 albums from before 1960', { of: 5, kind: from(1, 1959) }),
  thing('tie', 'Tie', 'a tie', 'neck', '40 albums from the 60s', { of: 40, kind: from(1960, 1969) }),
  thing('sweatband', 'Sweatband', 'a sweatband', 'head', '30 albums from the 80s', { of: 30, kind: from(1980, 1989) }),
  thing('bucket', 'Bucket hat', 'a bucket hat', 'head', '40 albums from the 90s', { of: 40, kind: from(1990, 1999) }),
  thing('cap', 'Cap', 'a cap', 'head', `5 albums from ${YEAR}`, { of: 5, kind: from(YEAR, YEAR) }),
  thing('rosette', 'Rosette', 'a rosette', 'neck', '5 albums by one artist', { of: 5, same: 'artist' }),
  // How much, and how often.
  thing('phones', 'Headphones', 'headphones', 'head', '100 albums', { of: 100, kind: any }),
  thing('bell', 'Bell', 'a bell', 'neck', '7 days in a row', { of: 7, days: true }),
  thing('crown', 'Crown', 'a crown', 'head', '30 days in a row', { of: 30, days: true }),
  thing('medal', 'Medal', 'a medal', 'neck', '100 days in a row', { of: 100, days: true }),
  // Some things come by themselves.
  thing('flowers', 'Flowers', 'flowers for midsummer', 'head', 'Midsummer’s Eve', { on: `${YEAR}-06-25` }),
  thing('witch', 'Witch’s hat', 'a witch’s hat', 'head', '25 October', { on: `${YEAR}-10-25` }),
  thing('scarf', 'Scarf', 'a scarf', 'neck', '1 November', { on: `${YEAR}-11-01` }),
  thing('santa', 'Santa hat', 'a Santa hat', 'head', '1 December', { on: `${YEAR}-12-01` }),
  thing('party', 'Party hat', 'a party hat', 'head', '31 December', { on: `${YEAR}-12-31` }),
  // Toys.
  thing('carton', 'Box', 'a box', 'toy', '25 albums', { of: 25, kind: any }),
  thing('balloon', 'Balloon', 'a balloon', 'toy', 'Every day of a month', { month: true }),
  thing('umbrella', 'Umbrella', 'an umbrella', 'toy', 'The same album on the same day', { twins: true }),
  thing('fishing', 'Fishing rod', 'a fishing rod', 'toy', '20 picks for each other', { of: 20, picks: true }),
  thing('guitar', 'Guitar', 'a guitar', 'toy', '100 rock albums', { of: 100, kind: is(/rock|grunge/) }),
  thing('board', 'Skateboard', 'a skateboard', 'toy', '250 albums', { of: 250, kind: any }),
  thing('rocket', 'Rocket', 'a rocket', 'toy', '365 albums', { of: 365, kind: any })
];
export const thingBy = (id: string): Thing | undefined => THINGS.find((t) => t.id === id);

/** What a single album does to her, on the day it's logged. She keeps none of it, and nobody tells you beforehand. */
export const SECRETS: { id: string; by?: string; title?: string }[] = [
  { id: 'london', by: 'clash', title: 'london calling' },
  { id: 'apple', by: 'fiona apple' },
  { id: 'brat', by: 'charli xcx', title: 'brat' },
  { id: 'crossing', by: 'beatles', title: 'abbey road' },
  { id: 'blur', by: 'my bloody valentine', title: 'loveless' },
  { id: 'prism', by: 'pink floyd', title: 'the dark side of the moon' },
  { id: 'pig', by: 'pink floyd', title: 'animals' },
  { id: 'money', by: 'nirvana', title: 'nevermind' },
  { id: 'rain', by: 'prince', title: 'purple rain' },
  { id: 'waves', by: 'joy division', title: 'unknown pleasures' },
  { id: 'banana', by: 'velvet underground', title: 'the velvet underground and nico' },
  { id: 'helmet', by: 'daft punk' },
  { id: 'mask', by: 'mf doom' },
  { id: 'mask', by: 'madvillain' },
  { id: 'dome', by: 'devo' },
  { id: 'swan', by: 'bjork' },
  { id: 'hair', by: 'the cure' }
];
const plain = (s: string) => norm(s.replace(/\s*[([].*$/, '') || s);
export function secretOf(a: Album): string | null {
  const by = norm(a.artist);
  const title = plain(a.title);
  return SECRETS.find((x) => (!x.by || by === x.by || by === `the ${x.by}` || by.startsWith(`${x.by} and `)) && (!x.title || title === x.title || title.startsWith(`${x.title} `)))?.id ?? null;
}

/** This many dinners in a row, and you each get a sign. */
export const PER_SIGN = 7;

export interface Got {
  id: string;
  /** When: what was logged last of what it took. */
  at: string;
  /** The album that did it, if it was one. */
  albumId: string | null;
}
export interface Ahead {
  id: string;
  n: number;
  of: number;
  /** What counts so far, the latest last. */
  albums: string[];
}
export interface Hoard {
  /** In the order she got them. */
  got: Got[];
  /** What she doesn't have, the nearest first. */
  ahead: Ahead[];
  /** What single albums did to her, once it has happened. */
  secrets: Got[];
  /** And today's, if there is one. */
  today: Got | null;
  /** How many days in a row you've both logged, up to today, or yesterday if today isn't over. */
  run: number;
  /** How many signs that got each of you, all in all (see signs.ts). */
  signs: number;
}

type Known = (id: string) => Album;
const raw = (a: Album) => (a.genres?.length ? a.genres : a.genres && a.genre ? [a.genre] : []).map((g) => g.toLowerCase());

/** Everything about her things, from what the two of you have logged. `today`: nothing after it counts yet. */
export function hoard({ logs, recs, me, friend, today, album }: { logs: Log[]; recs: Rec[]; me: UserId; friend: UserId; today: string; album: Known }): Hoard {
  const now = `${today}T99`;
  // In the order it reached her: filling in an old day is something you do now, and never changes what she got when.
  const came = logs.filter((l) => (l.userId === me || l.userId === friend) && l.date >= YEAR_START && l.date <= today)
    .map((l) => ({ l, at: l.createdAt > l.date ? l.createdAt : `${l.date}T00:00:00` })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.l.id < b.l.id ? -1 : 1));
  const firsts = [...new Map([...came].reverse().map((x) => [x.l.albumId, x])).values()].reverse().sort((a, b) => (a.at < b.at ? -1 : 1))
    .map((x) => ({ at: x.at, a: album(x.l.albumId) })).map((x) => ({ ...x, genres: raw(x.a) }));

  /** The days she got both halves, and when the second one came. By their number, or this would be all about dates. */
  const both: { at: string; albumId: string; twins: boolean }[] = [];
  const half = new Map<string, { who: UserId; albumId: string }>();
  for (const { l, at } of came) {
    const h = half.get(l.date);
    if (!h) half.set(l.date, { who: l.userId, albumId: l.albumId });
    else if (h.who !== l.userId) both[daysBetween(YEAR_START, l.date)] ??= { at, albumId: l.albumId, twins: h.albumId === l.albumId };
  }
  const now_ = daysBetween(YEAR_START, today);
  let run = 0;
  for (let d = both[now_] ? now_ : now_ - 1; both[d]; d--) run++;
  let signs = 0;
  for (let d = 0, n = 0; d <= now_; d++) {
    n = both[d] ? n + 1 : 0;
    if (n && n % PER_SIGN === 0) signs++;
  }
  /** This many days from the first one on, all fed: the last thing that made it so. */
  const fed = (first: number, n: number) => {
    let last: { at: string; albumId: string } | null = null;
    for (let d = first; d < first + n; d++) {
      if (!both[d]) return null;
      if (!last || both[d].at > last.at) last = both[d];
    }
    return last;
  };
  const sooner = (id: string, best: Got | null, x: { at: string; albumId: string } | null): Got | null => (x && (!best || x.at < best.at) ? { id, at: x.at, albumId: x.albumId } : best);

  const got: Got[] = [];
  const ahead: Ahead[] = [];
  const take = (id: string, albums: { at: string; albumId: string }[], of: number) => {
    if (albums.length >= of) got.push({ id, at: albums[of - 1].at, albumId: albums[of - 1].albumId });
    else ahead.push({ id, n: albums.length, of, albums: albums.map((x) => x.albumId) });
  };
  for (const { id, rule } of THINGS) {
    if ('kind' in rule) take(id, firsts.filter((x) => rule.kind(x.a, x.genres)).map((x) => ({ at: x.at, albumId: x.a.id })), rule.of);
    else if ('same' in rule) {
      const by = new Map<string, { at: string; albumId: string }[]>();
      for (const x of firsts) {
        const name = norm(x.a.artist);
        if (name && name !== 'various artists') by.set(name, [...(by.get(name) ?? []), { at: x.at, albumId: x.a.id }]);
      }
      const lists = [...by.values()].sort((a, b) => (b.length >= rule.of ? 1 : 0) - (a.length >= rule.of ? 1 : 0) || (a.length >= rule.of ? (a[rule.of - 1].at < b[rule.of - 1].at ? -1 : 1) : b.length - a.length));
      take(id, lists[0] ?? [], rule.of);
    } else if ('days' in rule) {
      let best: Got | null = null;
      for (let d = 0; d + rule.of <= both.length; d++) best = sooner(id, best, fed(d, rule.of));
      if (best) got.push(best);
      else ahead.push({ id, n: Math.min(run, rule.of), of: rule.of, albums: [] });
    } else if ('month' in rule) {
      let best: Got | null = null;
      let first = 0;
      let mine = { n: 0, of: 31 };
      for (let m = 0; m < MONTHS.length; m++) {
        const of = monthDays(YEAR, m).length;
        best = sooner(id, best, fed(first, of));
        // This month, if it still can be.
        if (now_ >= first && now_ < first + of) mine = { n: run >= now_ - first ? Math.min(run, now_ - first + 1) : 0, of };
        first += of;
      }
      if (best) got.push(best);
      else ahead.push({ id, ...mine, albums: [] });
    } else if ('twins' in rule) {
      const day = both.filter((d) => d?.twins).sort((a, b) => (a.at < b.at ? -1 : 1))[0];
      if (day) got.push({ id, at: day.at, albumId: day.albumId });
      else ahead.push({ id, n: 0, of: 1, albums: [] });
    } else if ('picks' in rule) {
      const heard = recs.flatMap((r) => {
        const to = r.from === me ? friend : me;
        const x = came.find((c) => c.l.userId === to && c.l.albumId === r.albumId && c.at >= r.createdAt);
        return x ? [{ at: x.at, albumId: r.albumId }] : [];
      }).sort((a, b) => (a.at < b.at ? -1 : 1));
      take(id, heard, rule.of);
    } else if (rule.on <= today) got.push({ id, at: `${rule.on}T00:00:00`, albumId: null });
    else ahead.push({ id, n: 0, of: 0, albums: [] });
  }
  got.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  // By how little is missing. What only takes time comes last, in its own order.
  ahead.sort((a, b) => (a.of ? 0 : 1) - (b.of ? 0 : 1) || (a.of ? a.of - a.n - (b.of - b.n) || b.n / b.of - a.n / a.of : 0));

  const secrets: Got[] = [];
  let last: Got | null = null;
  for (const { l, at } of came) {
    const id = secretOf(album(l.albumId));
    if (!id) continue;
    if (!secrets.some((s) => s.id === id)) secrets.push({ id, at, albumId: l.albumId });
    if (l.date === today && at < now) last = { id, at, albumId: l.albumId };
  }
  return { got, ahead, secrets, today: last, run, signs };
}

/** What she has on: what either of you last dressed her in, and on top of that whatever she got since. */
export function wearing(got: Got[], settings: State['settings'], today: string): { on: string[]; by: UserId | null } {
  const [who, wear] = Object.entries(settings).filter((x): x is [UserId, Settings & { wear: NonNullable<Settings['wear']> }] => !!x[1]?.wear && x[1].wear.at < `${today}T99`)
    .map(([u, s]) => [u, s.wear] as const).sort((a, b) => (a[1].at < b[1].at ? 1 : -1))[0] ?? [null, null];
  const mine = new Set(got.map((g) => g.id));
  const newest = got.filter((g) => thingBy(g.id)?.slot !== 'toy').at(-1);
  let on = (wear?.on ?? []).filter((id) => mine.has(id));
  // Something new goes on straight away, but only the newest: she isn't a coat rack.
  if (newest && newest.at > (wear?.at ?? '')) on = [...put(on, newest.id)];
  else return { on, by: who };
  return { on, by: null };
}
/** With this on as well, and off again what was in its place. */
export function put(on: string[], id: string): string[] {
  const slot = thingBy(id)?.slot;
  return [...on.filter((x) => x !== id && thingBy(x)?.slot !== slot), id];
}
