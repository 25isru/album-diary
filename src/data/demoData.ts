// Makes up the demo's half year (see demo.ts). Loaded only when the demo is on. The albums are real, so covers and
// previews work. The same every time, apart from the time of day.
import { addDays, daysBetween, toStamp } from './dates';
import { clock } from './demo';
import albums from './demoAlbums.json';
import { TONE_VERSION } from './tone';
import type { Album, Comment, LaterItem, Log, Rec, State } from './types';

const START = '2027-01-01';
const TODAY = '2027-06-30';

const REVIEWS = [
  'Knew it was good. Didn’t know it was this good.',
  'Side two is where it all comes together.',
  'Took me three songs to get into it and then I didn’t want it to end.',
  'Not for me today. Might be a mood thing.',
  'The drums!!',
  'Perfect for walking home in the rain, which is what I did.',
  'Listened on the bus, missed my stop.',
  'A bit long, but the highs are so high.',
  'I get the hype now.',
  'I don’t get the hype.',
  'So so good, I could lose myself in this.',
  'Every song sounds like it was recorded in a different room and somehow it works.',
  'Better than I remembered from years ago.',
  'The last track ruined me a little.',
  'Would be a 5 without the interludes.',
  'Loud. Good loud.',
  'Put it on while cooking and ended up just standing in the kitchen.',
  'First half is a 5, second half is a 3.',
  'Can’t believe this is as old as it is. Sounds like it came out last week.',
  'Fell asleep to it, in a nice way.',
  'I want to hear this live so badly.',
  'Good, but I respect it more than I love it.',
  'That bassline has been in my head all day.',
  'Too much going on for a Monday morning.',
  'Short, mean and perfect.',
  'The production is unreal. I kept rewinding the same ten seconds.',
  'Finally listened to it all the way through and not just the singles. The singles aren’t even the best part.',
  'Sad album. Great album.',
  'Grew on me on the second listen.',
  'My dad walked in and asked what was wrong with the speakers.',
  'Nothing here I’ll come back to, sorry.',
  'Album of the month so far.',
  'It’s fine!',
  'The kind of record that makes you want to start a band, or at least buy a guitar and never learn it.',
  'Headphones only. There’s so much hiding in the background that I missed completely the first time, like the voices in the left ear halfway through and that weird little melody that only shows up once and never comes back. I went looking for it again and it still got me.',
  'I’ve been putting this one off for ages because everyone says it’s a masterpiece and that always makes me nervous. It is, though. It starts out almost too quiet and by the end I had stopped doing everything else. I’m giving it a day and then playing it again, from the top, with the lights off.',
  'Three really great songs, a few okay ones and one I had to skip. Still glad I heard it, because now I know where half of the bands I like got their ideas from.',
  'Okay so I listened twice. The first time I was tired and thought it was a mess. The second time I was awake and it’s still a mess, but on purpose, and I kind of love it.',
  'Summer album. I’m saving it for July.',
  'Every chorus is bigger than the one before.',
  'Weird in the best way.',
  'Wish I’d heard this when I was fifteen.'
];

/** Comment threads. The first line is from whoever didn't log the album. */
const THREADS = [
  ['ok I need to hear this again', 'told you'],
  ['3.5??? are we listening to the same album', 'I said what I said', 'unbelievable'],
  ['the closer though', 'THE CLOSER', 'I had to sit down'],
  ['adding this to my list right now'],
  ['which version did you listen to?', 'the original, the remaster is too clean'],
  ['I love that you picked that track', 'nobody ever does!'],
  ['this was my whole 2023', 'explains a lot'],
  ['wait til you hear the next one they made', 'is it better?', 'it’s different', 'that’s not an answer', 'listen to it and tell me'],
  ['hahaha same'],
  ['no way', 'yes way'],
  ['I cried on a train to this once', 'which song', 'the fourth one obviously'],
  ['underrated'],
  ['you have to play it louder'],
  ['I was going to log this tomorrow!!', 'do it anyway, then we can fight about the rating', 'deal'],
  ['what did you think of the middle part', 'dragged a bit, but it pays off'],
  ['respectfully, no'],
  ['new favourite?', 'top five of the year so far', 'ok big words', 'I know'],
  ['I never got into them, where do I start', 'here. start here.'],
  ['that review is so real'],
  ['the cover is so good too', 'I want it on a t-shirt'],
  ['can we do their whole discography in july', 'yes. all of it.', 'ok I’m writing it down', 'you say that every time', 'this time I am literally writing it down, look at my listen later']
];

const NOTES = ['you’ll love the drums on this', 'trust me on this one', 'for a rainy day', 'skip nothing', '', 'made me think of you', 'headphones!!', '', 'just the first song. then you’ll see', 'I need someone to talk about this with', ''];

/** Numbers that look random but come out the same each time. */
function dice(seed: number) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (p: number) => next() < p,
    int: (from: number, to: number) => from + Math.floor(next() * (to - from + 1)),
    of: <T>(list: T[]): T => list[Math.floor(next() * list.length)],
    shuffle: <T>(list: T[]): T[] => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

interface Entry {
  id: number; title: string; artist: string; year: number; genre: string; genres: string[]; spotify?: string; art: string; bg: string;
  tracks: number; ep?: boolean; side: 'A' | 'B'; favs: string[];
}

export function demoAlbums(): Album[] {
  return (albums as Entry[]).map((x) => ({
    id: `it${x.id}`, title: x.title, artist: x.artist, year: x.year, genre: x.genre, genres: x.genres, spotify: x.spotify, art: x.art, cover: { bg: x.bg, v: TONE_VERSION }, toned: true,
    itunesId: x.id, tracks: x.tracks, url: `https://music.apple.com/se/album/${x.id}`, kind: x.ep ? 'ep' : 'album'
  }));
}

/** Half a year for you and your friend, whoever you are: `base` has your ids, names and settings. */
export function demoState(base: State, friend: string): State {
  const { me } = base;
  const d = dice(2027);
  const all = albums as Entry[];
  const favs = new Map(all.map((x) => [`it${x.id}`, x.favs]));
  const side = (s: 'A' | 'B') => d.shuffle(all.filter((x) => x.side === s).map((x) => `it${x.id}`));
  const [a, b] = [side('A'), side('B')];
  // Mostly your own taste, and some of each other's.
  const mix = (own: string[], other: string[]) => {
    const out = [...own];
    other.slice(0, 26).forEach((id, i) => out.splice(5 + i * 6, 0, id));
    return out;
  };
  const queue: Record<string, string[]> = { [me]: mix(a, b), [friend]: mix(b, a) };

  // Never later than now, for what happens today.
  const now = clock();
  const latest = toStamp(now);
  const at = (day: string, from = 8, to = 23) => `${day}T${pad(d.int(from, to))}:${pad(d.int(0, 59))}:${pad(d.int(0, 59))}`;
  const after = (stamp: string, minutes: number) => {
    const t = new Date(stamp);
    t.setMinutes(t.getMinutes() + minutes);
    const s = toStamp(t);
    return s < latest ? s : latest;
  };

  const logs: Log[] = [];
  const comments: Comment[] = [];
  const revealed: string[] = [];
  const days = daysBetween(START, TODAY);
  for (const who of [me, friend]) {
    const other = who === me ? friend : me;
    const done: string[] = [];
    for (let n = 0; n <= days; n++) {
      const date = addDays(START, n);
      const ago = days - n;
      if (who === me && ago === 0) continue; // today is yours to log
      // A few missed days, but none lately, so there's a streak going.
      if (ago > (who === me ? 16 : 23) ? d.chance(0.05) : false) continue;
      const fresh = done.length > 20 && d.chance(0.05) ? undefined : queue[who].shift();
      const albumId = fresh ?? d.of(done.slice(0, -10));
      const id = `demo-${who === me ? 'me' : 'friend'}-${n}`;
      const late = ago > 3 && d.chance(0.05);
      let createdAt = ago === 0 ? after(latest, -40) : late ? at(addDays(date, d.int(1, 3))) : at(date);
      if (createdAt.slice(0, 10) !== date && ago === 0) createdAt = `${date}T00:00:00`;
      const rating = d.of([1.5, 2, 2.5, 3, 3, 3.5, 3.5, 3.5, 4, 4, 4, 4, 4.5, 4.5, 4.5, 5, 5]);
      const track = favs.get(albumId) ?? [];
      logs.push({
        id, userId: who, albumId, date, createdAt, rating, relisten: !fresh,
        review: ago === 0 || d.chance(0.7) ? d.of(REVIEWS) : '',
        favTrack: track.length && d.chance(0.8) ? d.of(track) : '',
        likes: ago > 0 && d.chance(0.45) ? [{ userId: other, at: after(createdAt, d.int(20, 900)) }] : []
      });
      done.push(albumId);
      if (ago > 0 && (ago < 4 || d.chance(0.35))) {
        let t = after(createdAt, d.int(15, 500));
        d.of(THREADS).forEach((text, i) => {
          comments.push({ id: `${id}-c${i}`, logId: id, userId: i % 2 ? who : other, text, createdAt: t });
          t = after(t, d.int(1, 40));
        });
      }
      if (who === friend && (ago > 6 || (ago > 1 && d.chance(0.5)))) revealed.push(`${me}:${id}`);
    }
  }

  const recs: Rec[] = [];
  const pick = (from: string, albumId: string | undefined, day: string, status: Rec['status']) =>
    albumId && recs.push({ id: `demo-rec-${recs.length}`, from, to: from === me ? friend : me, albumId, note: d.of(NOTES), createdAt: day === TODAY ? after(latest, -d.int(60, 200)) : at(day), status });
  const mine = logs.filter((l) => l.userId === me);
  const theirs = logs.filter((l) => l.userId === friend);
  // Picks that were listened to, a few that weren't, and some still waiting.
  for (let i = 0; i < 14; i++) {
    const l = mine[8 + i * 11];
    const m = theirs[5 + i * 11];
    if (l) pick(friend, l.albumId, addDays(l.date, -d.int(1, 5)), 'logged');
    if (m) pick(me, m.albumId, addDays(m.date, -d.int(1, 5)), 'logged');
  }
  const left = [...queue[me], ...queue[friend]].filter((id) => !logs.some((l) => l.albumId === id));
  const heard = new Set(mine.map((l) => l.albumId));
  const unheard = [...left, ...theirs.map((l) => l.albumId).filter((id) => !heard.has(id)).reverse()].filter((id, i, list) => list.indexOf(id) === i);
  const next = () => unheard.shift();
  for (let i = 0; i < 3; i++) pick(friend, next(), addDays(TODAY, -i), 'pending');
  for (let i = 0; i < 2; i++) pick(friend, next(), addDays(TODAY, -20 - i * 9), 'passed');

  const later: LaterItem[] = [];
  const save = (addedAt: string, scheduledFor: string | null, source: LaterItem['source']) => {
    const albumId = next();
    if (albumId) later.push({ id: `demo-later-${later.length}`, userId: me, albumId, addedAt, source, scheduledFor });
  };
  for (const ahead of [1, 2, 4, 9]) save(at(addDays(TODAY, -d.int(1, 6))), addDays(TODAY, ahead), 'self');
  for (let i = 0; i < 24; i++) save(at(addDays(TODAY, -1 - i * 3)), null, d.of(['self', 'self', 'feed', 'rec']));

  return {
    ...base,
    users: { ...base.users, [me]: { ...base.users[me], joined: `${START}T09:00:00` }, [friend]: { ...base.users[friend], joined: `${START}T09:20:00` } },
    logs, comments, recs, later, revealed,
    lastSeen: { [me]: `${addDays(TODAY, -1)}T12:00:00`, [friend]: latest }
  };
}
