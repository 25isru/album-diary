// Makes up the demo's year (see demo.ts). Loaded only when the demo is on. The albums are real, so covers and previews work.
// It's one year, made once and always the same. What you see is what there was of it on the day you're looking at.
import { addDays, daysBetween, toStamp, YEAR_END, YEAR_START } from './dates';
import { clock } from './demo';
import albums from './demoAlbums.json';
import { tidy } from './mood';
import type { Reaction } from './reactions';
import { hasAlbum, type StickerName } from './stickers';
import { TONE_VERSION } from './tone';
import type { Album, Comment, Kept, LaterItem, Log, Message, Mood, Rec, Sign, State, UserId } from './types';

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
  'Summer album. I’m saving it for a warm day.',
  'Every chorus is bigger than the one before.',
  'Weird in the best way.',
  'Wish I’d heard this when I was fifteen.',
  'Played it twice in a row, which I never do.',
  'Track four. That’s the review.',
  'I had to pause it and tell someone about it.',
  'Sounds expensive.',
  'Sounds like it was made in a garage, and I mean that as a compliment.',
  'I kept waiting for it to get going and then it was over.',
  'Not one bad song. A few boring ones.',
  'Someone was very sad when they wrote this.',
  'I’d like to know what they were on.',
  'The guitar tone alone is worth half a star.',
  'Better in the dark.',
  'Better on speakers than in headphones, for once.',
  'I understand why people get tattoos of this cover.',
  'It’s a grower, I can tell.',
  'I thought I hated this genre. Turns out I’d only heard the bad ones.',
  'Cleaned the whole flat to this.',
  'The strings on the last song, my god.',
  'I was ready to give this a 5 until the ballad.',
  'Everything I listen to now stole something from this.',
  'Half of it went over my head. The other half went straight in.',
  'It’s like being yelled at by someone you like.',
  'The singer sounds bored and it’s perfect.',
  'I can’t believe they opened with that.',
  'I can’t believe they closed with that.',
  'So this is where that sample is from.',
  'Way more fun than its reputation.',
  'Exactly as good as its reputation.',
  'It’s beautiful but I never need to feel like that again.',
  'Danced in the kitchen. Burned the rice.',
  'My neighbour knows this one very well now.',
  'Would skip the title track, weirdly.',
  'The B side is a different, better band.',
  'Thirty minutes. No notes.',
  'An hour and ten. Many notes.',
  'I didn’t like it and then I couldn’t stop humming it.',
  'The lyrics are terrible and I love all of them.',
  'Wrote down three lines from this.',
  'Feels like a train at night.',
  'Feels like the first warm day of the year.',
  'Feels like losing an argument.',
  'It took off somewhere around the middle and never landed.',
  'I wanted it to be meaner.',
  'I wanted it to be longer.',
  'The bass player should get a raise.',
  'The quiet parts are louder than the loud parts, if that makes sense.',
  'Started it on the tube, finished it on a bench outside my door because I didn’t want to go in.',
  'That one synth sound. You know the one.',
  'I’ve owned this for years and never actually sat down with it. Stupid.',
  'Not as good as the one before it, but what is.',
  'Makes me want to drive, and I don’t have a licence.',
  'Honestly just a perfect pop record.',
  'This is what I thought being an adult would sound like.',
  'A little too pleased with itself.',
  'It’s not trying to be liked, and I like that.',
  'The transitions! It’s one long song.',
  'I respect the chaos.',
  'I think I get jazz now? For about forty minutes I did.',
  'Heard the influence before I heard the original, so it felt like meeting someone’s parents.',
  'Good songs, weird order.',
  'Every time I thought I knew where it was going it left through a window.',
  'The feature steals the whole song.',
  'Vocals are too low in the mix and it still works.',
  'I needed this today.',
  'It’s a mood and I wasn’t in it.',
  'Ten seconds in I knew.',
  'The skits have to go.',
  'So many ideas. Maybe five fewer.',
  'Goosebumps, actual ones, on the bus.',
  'Not a single chorus and I didn’t miss them.',
  'It made my walk home feel like the end of a film.',
  'I liked it more than I’ll admit to certain people.',
  'The remix is better, sorry.',
  'I’ll be honest, I came for the cover.',
  'A masterpiece, sure, but also kind of a slog.',
  'It gets better every time the drums come back in.',
  'Too short! Give me the rest!',
  'Slept on this for a year because of the name.',
  'The kind of quiet that makes you turn everything else off.',
  'Sounds like summer in a city I’ve never been to.',
  'I cannot believe a person made this on a laptop.',
  'That scream at the end of side one.',
  'Didn’t click. Saving it for another day.',
  'A bit samey, but it’s a good same.',
  'My favourite thing I’ve heard this month, easily.'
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
  ['can we do their whole discography in july', 'yes. all of it.', 'ok I’m writing it down', 'you say that every time', 'this time I am literally writing it down, look at my listen later'],
  ['the guitar on this!!', 'I know!!!'],
  ['wait I have this on vinyl', 'you have it on vinyl and you never told me?', 'it’s my mum’s'],
  ['what’s your favourite song on it', 'changes every time'],
  ['this is the best thing you’ve logged all month'],
  ['I have never heard of this', 'good, now you have'],
  ['did you listen to the end', 'there’s an end?', 'hidden track', 'NO', 'yes, go back'],
  ['my dad loves this one', 'your dad has taste'],
  ['the bridge in the third song', 'I rewound it four times'],
  ['I bet you skipped the interlude', 'I did not', 'you did', 'I did'],
  ['putting it on now'],
  ['ok I put it on', 'and?', 'give me forty minutes', 'ok you were right'],
  ['it’s so you to like this one'],
  ['the lyrics though', 'I try not to think about the lyrics'],
  ['you’re wrong but I respect it'],
  ['next time we’re in the same room we’re playing this', 'only if I pick the one after'],
  ['I can hear it through this app'],
  ['is it as sad as they say', 'sadder'],
  ['I’m stealing this for Thursday'],
  ['how have we not talked about this one before'],
  ['louder than I expected from you', 'I contain multitudes'],
  ['a classic for a reason']
];

const NOTES = ['you’ll love the drums on this', 'trust me on this one', 'for a rainy day', 'skip nothing', '', 'made me think of you', 'headphones!!', '', 'just the first song. then you’ll see', 'I need someone to talk about this with', ''];

/**
 * What you say to each other when it isn't about a log. `a` begins. A * is a song the one who says it loved lately, [1] answers the
 * second line, and {laugh} is what the other put on it.
 */
const CHATS = [
  ['a: what are you on today', 'b: haven’t picked yet', 'b: something short', 'a: * this and then the rest of it', 'b: ok that’s the plan{heart}'],
  ['a: *', 'a: on repeat since 9', 'b: you’re going to ruin it for yourself', 'a: already ruined. still going{laugh}', 'a: <dance>'],
  ['a: i just realised neither of us has done any country', 'b: neither of us has done any country on purpose{laugh}', 'a: tomorrow. both of us', 'b: ugh fine'],
  ['a: train’s late so that’s a double album then', 'b: silver lining', 'a: disc two is all demos', 'b: [2] nooo{cry}', 'b: <sleep>'],
  ['a: how do you have time for 70 minutes on a monday', 'b: dishes', 'b: so many dishes{laugh}'],
  ['a: *', 'b: WHAT', 'b: how have you never sent me this{gasp}', 'a: i sent you this in march', 'b: i’m sending it back to you now as a new thing'],
  ['a: you awake', 'b: no', 'a: good. the last song. headphones. lights off', 'b: ok', 'b: ok wow{heart}'],
  ['a: record shop had the one with the green cover', 'b: did you get it', 'a: i held it for ten minutes', 'b: [2] and??', 'a: i held it for ten minutes and left{cry}'],
  ['a: we should do one the same night sometime', 'b: like at the same time?', 'a: press play at nine', 'b: i’m in{heart}'],
  ['a: my neighbour is learning the trumpet', 'b: log it', 'a: 2½{laugh}'],
  ['a: is it weird to skip the hit', 'b: very', 'a: i’ve heard it four hundred times', 'b: so has everyone. that’s the deal{side}'],
  ['a: *', 'a: the drums at the end!!', 'b: i just put it on', 'b: ok the drums at the end{heart}', 'b: <listen>'],
  ['a: i’m going to be so behind this week', 'b: just do eps', 'a: that’s cheating', 'b: it’s in the rules', 'a: we don’t have rules', 'b: [4] exactly{laugh}', 'b: <hungry>'],
  ['b: did you fall asleep to it', 'a: it’s ambient. that’s a compliment{sleep}', 'a: <sleep>'],
  ['a: who gave you the right to give that a 3', 'b: my ears', 'a: take them back to the shop{rage}', 'a: <shred>'],
  ['a: 😭😭', 'b: what', 'a: they’re not touring here', 'b: nooo', 'b: road trip then', 'a: <run>{heart}'],
  ['a: ok best album cover so far this year', 'b: easily the one with the dog', 'a: there’s no dog on it', 'b: [1] look again', 'a: oh my god{gasp}'],
  ['a: i can’t do another live album', 'b: nobody’s making you', 'a: you sent me two', 'b: gently suggested{side}', 'a: <push>{laugh}'],
  ['a: * for the walk home', 'b: perfect timing, just got my coat{heart}', 'b: <run>'],
  ['a: my mum asked what a noise rock is', 'b: what did you say', 'a: i played her nine seconds', 'b: brave{laugh}'],
  ['a: we’re going to miss this when it’s over', 'b: we can just keep going', 'a: true. nobody’s stopping us{heart}', 'b: <hug>'],
  ['a: name one album from before 1960', 'b: don’t test me', 'b: * there', 'a: respect{gasp}'],
  ['a: i put it on at the party', 'b: and', 'a: someone asked if the speaker was broken{laugh}', 'b: that means it’s good', 'b: <show>'],
  ['a: have you noticed you only give 5s on sundays', 'b: i’m in a better mood on sundays', 'a: scientific', 'b: very{laugh}'],
  ['a: what was that one you played me in the car', 'b: which car', 'a: the blue one. it rained. there was a flute', 'b: * ?', 'a: YES{heart}'],
  ['a: it’s snowing', 'b: then you know what to put on', 'a: already on'],
  ['a: do you ever just want silence', 'b: that’s an album too', 'a: don’t you dare{rage}'],
  ['a: 14 songs and every one of them is about the same guy', 'b: must be some guy', 'a: he sounds awful{laugh}'],
  ['a: ok i was wrong about the last one you sent', 'b: say it again', 'a: no', 'b: screenshotted{laugh}', 'a: <sulk>{laugh}'],
  ['a: when’s your exam', 'b: thursday', 'a: then nothing with words until friday', 'b: * studying to this', 'a: perfect{heart}'],
  ['a: i need something loud', 'b: how loud', 'a: neighbours loud', 'b: *', 'a: thank you. sorry to the neighbours{rage}'],
  ['b: i dreamt you gave a 5 to a christmas album', 'a: that’s a nightmare', 'b: you were so happy{gasp}'],
  ['a: 👀', 'b: what', 'a: nothing. log yours first{side}', 'a: <hungry>'],
  ['a: is there a word for when the second half is better', 'b: revenge{laugh}'],
  ['a: *', 'b: this sounds like a supermarket in the future', 'a: i know. isn’t it great{heart}'],
  ['a: half of my list is just things you said once in passing', 'b: that’s the nicest thing you’ve said to me', 'a: don’t get used to it{heart}'],
  ['a: still can’t get into jazz', 'b: you gave three jazz albums a 4', 'a: those don’t count', 'b: [1] what are they then', 'a: good{laugh}'],
  ['a: heading out, tell me one thing to play', 'b: *', 'a: done'],
  ['a: listening to it with my dad right now', 'b: how’s that going', 'a: he’s telling me about 1978', 'b: jealous{heart}'],
  ['a: how long is too long for an intro', 'b: four minutes', 'a: this one’s six', 'b: then it’s a song{laugh}']
];
/** Logs you've brought up again yourself, and what about. */
const BROUGHT = ['was i too nice', 'still thinking about this one', 'i take it back, it’s better', 'read my review again. poetry', 'ok who’s with me', 'nobody talked about this and that’s a crime'];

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

/** About where on the field a kind of music is, from calm to loud and from bright to dark. The first that fits. */
const FEELS: [RegExp, number, number][] = [
  [/bubblegum|hyperpop|digicore/i, 0.92, 0.2], [/industrial|hardcore|breakcore|deconstructed/i, 0.94, 0.9], [/noise rock|post-hardcore|math/i, 0.86, 0.84], [/rage|trap|dubstep/i, 0.86, 0.72],
  [/electroclash|electro house|dance-punk/i, 0.84, 0.42], [/house|disco|dance|electropop|eurodance|new jack/i, 0.78, 0.1], [/funk/i, 0.66, 0.14], [/pop punk|power pop|rock and roll|merseybeat/i, 0.72, 0.2],
  [/ambient|chill/i, 0.06, 0.36], [/slowcore|slacker/i, 0.1, 0.84], [/dream|ethereal/i, 0.12, 0.3], [/shoegaze|noise pop/i, 0.42, 0.5], [/trip hop|downtempo|witch/i, 0.28, 0.74], [/idm|techno|electronic|uk /i, 0.42, 0.62],
  [/cloud|abstract/i, 0.26, 0.86], [/experimental|avant|free jazz/i, 0.62, 0.86], [/conscious|west coast|boom bap|hip hop|rap/i, 0.54, 0.46], [/neo soul|smooth soul|r&b/i, 0.28, 0.16], [/soul/i, 0.44, 0.12],
  [/cool jazz|modal|vocal jazz/i, 0.14, 0.24], [/bop|jazz/i, 0.52, 0.28], [/goth|post-punk|cold/i, 0.52, 0.8], [/proto-punk|garage|punk/i, 0.88, 0.62], [/metal|hard rock|grunge/i, 0.84, 0.7], [/blues/i, 0.7, 0.46],
  [/glam/i, 0.7, 0.26], [/psychedelic|sunshine|jangle/i, 0.36, 0.22], [/folk|singer|americana|country/i, 0.14, 0.68], [/baroque|chamber/i, 0.2, 0.44], [/prog|art rock|kraut|space/i, 0.44, 0.66], [/synth|new wave/i, 0.6, 0.34],
  [/art pop/i, 0.38, 0.38], [/indie/i, 0.34, 0.54], [/pop/i, 0.62, 0.12]
];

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

/** A log, and when the rest of it happened. */
interface Told {
  log: Log;
  comments: Comment[];
  /** From when on you've seen the rating. */
  seen?: string;
  /** It was a pick, sent this day. */
  rec?: Rec;
  /** It was in your Listen later, from this day on, and had its day from this one. */
  saved?: LaterItem & { from: string | null };
  /** Heard then, and in the reserve until the day it's for. */
  kept?: string;
}
export interface Year {
  told: Told[];
  /** Picks that came to nothing, and when. */
  passed: { rec: Rec; on: string }[];
  /** Saved, and never got to. */
  left: LaterItem[];
  /** What you've said to each other, all year. */
  talk: Message[];
}

/** From when to when neither of you misses a day. A year has some good stretches. */
const STREAKS = [['2027-01-01', '2027-01-09'], ['2027-02-27', '2027-04-02'], ['2027-06-14', '2027-07-04'], ['2027-09-01', '2027-12-12']];
/** And when it goes wrong. In August you were both away, and that was too much for Fiona. */
const AWAY: Record<'me' | 'friend', string[]> = {
  me: ['2027-01-19', '2027-05-16', '2027-08-09', '2027-08-10', '2027-08-11', '2027-08-12'],
  friend: ['2027-02-08', '2027-04-20', '2027-04-21', '2027-05-16', '2027-08-09', '2027-08-10', '2027-08-11', '2027-08-12', '2027-08-13']
};
/** What you wrote on signs, and when. Never more than you had: see STREAKS. */
const SIGNS: [string, 'me' | 'friend', string][] = [
  ['2027-01-08', 'friend', 'it works!!'], ['2027-01-09', 'me', 'your turn to pick'],
  ['2027-03-06', 'friend', 'listen to track 4 again'], ['2027-03-08', 'me', 'I did. still no'], ['2027-03-14', 'friend', 'told you'],
  ['2027-03-21', 'me', 'you still owe me 20 kr'], ['2027-03-27', 'friend', 'record shop on saturday?'], ['2027-04-01', 'me', 'happy birthday!!'],
  ['2027-06-21', 'friend', 'a whole week'], ['2027-06-28', 'me', 'you pick tomorrow, I pick thursday'], ['2027-06-30', 'friend', 'stop logging live albums'],
  ['2027-09-08', 'me', 'we’re back'], ['2027-09-12', 'friend', 'my mum likes your album'], ['2027-10-03', 'friend', 'who even told you about that one'],
  ['2027-10-04', 'me', 'my cousin'], ['2027-10-31', 'friend', 'boo'], ['2027-11-14', 'me', 'track 7. trust me'], ['2027-12-05', 'friend', 'ok you were right'],
  ['2027-12-24', 'me', 'merry christmas!'], ['2027-12-24', 'friend', 'merry christmas :)']
];
/** Once you both had the same idea. */
const TWINS = '2027-02-14';

const pushed = (stamp: string, minutes: number) => {
  const t = new Date(stamp);
  t.setMinutes(t.getMinutes() + minutes);
  return toStamp(t);
};

/** All of the year, for you and your friend, whoever you are. */
export function demoYear(me: UserId, friend: UserId): Year {
  const d = dice(2027);
  const all = albums as Entry[];
  const favs = new Map(all.map((x) => [`it${x.id}`, x.favs]));
  const side = (s: 'A' | 'B') => d.shuffle(all.filter((x) => x.side === s).map((x) => `it${x.id}`));
  const [a, b] = [side('A'), side('B')];
  // Mostly your own taste, and every fourth or so one of the other's: some they've had, some they haven't got to.
  const mix = (own: string[], other: string[]) => {
    const out = [...own];
    d.shuffle(other).slice(0, 84).forEach((id, i) => out.splice(3 + i * 4, 0, id));
    return out;
  };
  const queue = { me: mix(a, b), friend: mix(b, a) };
  const deck = <T>(cards: T[]) => {
    let left: T[] = [];
    return () => (left.length ? left : (left = d.shuffle(cards))).pop()!;
  };
  const review = { me: deck(REVIEWS), friend: deck(REVIEWS) };
  const thread = deck(THREADS);
  const note = deck(NOTES);
  // By themselves, so the rest of the year stays as it was.
  const m = dice(711);
  const s = dice(429);
  const kinds = new Map(all.map((x) => [`it${x.id}`, x.genres.length ? x.genres : [x.genre]]));
  /** How it felt: about what you'd think, never exactly, and now and then a part of it was something else. */
  const felt = (id: string, rating: number): Mood[] => {
    if (!m.chance(0.86)) return [];
    const near = (v: number, by: number) => Math.min(0.98, Math.max(0.02, v + (m.int(-100, 100) / 100) * by));
    const spots = (kinds.get(id) ?? []).flatMap((g) => FEELS.find(([re]) => re.test(g))?.slice(1) as [number, number] | undefined ?? []);
    const [x, y] = spots.length ? [spots[0], spots[1]] : [0.5, 0.5];
    const out = [{ x: near(x, 0.2), y: near(y, 0.2), share: 1 }];
    if (m.chance(rating < 3 ? 0.6 : 0.34)) out.push(rating < 3 ? { x: near(0.1, 0.08), y: near(0.5, 0.06), share: 0 } : { x: near(x, 0.5), y: near(y, 0.5), share: 0 });
    if (out.length > 1 && m.chance(0.3)) out.push({ x: near(x, 0.6), y: near(y, 0.6), share: 0 });
    out.slice(1).forEach((q) => { q.share = m.int(20, 34) / 100; out[0].share -= q.share; });
    return tidy(out);
  };
  const at = (day: string, from = 8, to = 23) => `${day}T${pad(d.int(from, to))}:${pad(d.int(0, 59))}:${pad(d.int(0, 59))}`;
  const good = (date: string) => STREAKS.some(([x, y]) => date >= x && date <= y);

  const told: Told[] = [];
  const days = daysBetween(YEAR_START, YEAR_END);
  for (const who of ['me', 'friend'] as const) {
    const [id, other] = who === 'me' ? [me, friend] : [friend, me];
    const done: string[] = [];
    for (let n = 0; n <= days; n++) {
      const date = addDays(YEAR_START, n);
      if (AWAY[who].includes(date) || (!good(date) && d.chance(0.03))) continue;
      const again = date !== TWINS && done.length > 40 && d.chance(0.05);
      let albumId = again ? d.of(done.slice(0, -30)) : queue[who].shift() ?? d.of(done.slice(0, -30));
      if (date === TWINS) {
        // An album neither of you has had yet.
        const mine = told.find((t) => t.log.date === TWINS)?.log.albumId;
        if (mine) {
          queue[who] = [albumId, ...queue[who]].filter((x) => x !== mine);
          albumId = mine;
        } else albumId = queue.me.find((x) => queue.friend.includes(x)) ?? albumId;
        queue.me = queue.me.filter((x) => x !== albumId);
      }
      const createdAt = !good(date) && d.chance(0.05) ? at(addDays(date, d.int(1, 3))) : at(date);
      const track = favs.get(albumId) ?? [];
      const rating = d.of([1.5, 2, 2.5, 3, 3, 3.5, 3.5, 3.5, 4, 4, 4, 4, 4.5, 4.5, 4.5, 5, 5]);
      const log: Log = {
        id: `demo-${who}-${n}`, userId: id, albumId, date, createdAt, relisten: done.includes(albumId),
        rating, mood: felt(albumId, rating),
        review: d.chance(0.74) ? review[who]() : '',
        favTrack: track.length && d.chance(0.8) ? d.of(track) : '',
        likes: d.chance(0.45) ? [{ userId: other, at: pushed(createdAt, d.int(20, 900)) }] : []
      };
      const comments: Comment[] = [];
      if (d.chance(0.42)) {
        let t = pushed(createdAt, d.int(15, 500));
        thread().forEach((text, i) => {
          comments.push({ id: `${log.id}-c${i}`, logId: log.id, userId: i % 2 ? id : other, text, createdAt: t });
          t = pushed(t, d.int(1, 40));
        });
      }
      const fresh = !done.includes(albumId);
      done.push(albumId);
      const x: Told = { log, comments };
      x.seen = addDays(date, (who === 'friend' ? d : s).int(1, 6));
      // One in six of yours was a pick, and one in ten of theirs.
      const ahead = d.int(2, 15);
      if (fresh && n > ahead && d.chance(who === 'me' ? 0.17 : 0.1)) {
        x.rec = { id: `demo-rec-${log.id}`, from: other, to: id, albumId, note: note(), createdAt: at(addDays(date, -ahead)), status: 'pending' };
      } else if (who === 'me' && fresh && d.chance(0.5)) {
        const kept = d.int(3, Math.min(60, Math.max(4, n)));
        x.saved = {
          id: `demo-later-${n}`, userId: me, albumId, addedAt: at(addDays(date, -kept)), source: d.of(['self', 'self', 'feed']), scheduledFor: date,
          from: d.chance(0.6) ? addDays(date, -d.int(1, Math.min(9, kept))) : null
        };
      }
      told.push(x);
    }
  }

  // Some waited in the reserve for a day it was needed. Never more than four at a time: it holds five, and one is yours to try.
  const r = dice(38);
  for (const id of [me, friend]) {
    const theirs = told.filter((t) => t.log.userId === id).sort((x, y) => (x.log.date < y.log.date ? -1 : 1));
    const from = (t: Told) => t.kept!.slice(0, 10);
    for (const t of theirs) {
      const ahead = r.int(5, 34);
      const day = addDays(t.log.date, -ahead);
      if (t.log.relisten || t.rec || t.saved || day < addDays(YEAR_START, 3) || !r.chance(0.24)) continue;
      const busy = theirs.filter((x) => x.kept && from(x) <= t.log.date && x.log.date >= day);
      if (busy.length < 4 && !busy.some((x) => from(x) === day)) t.kept = `${day}T${pad(r.int(18, 23))}:${pad(r.int(0, 59))}:00`;
    }
  }

  const had = new Set(told.filter((t) => t.log.userId === me).map((t) => t.log.albumId));
  const never = d.shuffle(all.map((x) => `it${x.id}`).filter((id) => !had.has(id)));
  const passed = Array.from({ length: 11 }, (_, i) => {
    const day = addDays(YEAR_START, 9 + i * 32);
    return { rec: { id: `demo-pass-${i}`, from: friend, to: me, albumId: never.pop()!, note: note(), createdAt: at(day), status: 'pending' as const }, on: addDays(day, d.int(2, 5)) };
  });
  const left = Array.from({ length: 22 }, (_, i): LaterItem => (
    { id: `demo-left-${i}`, userId: me, albumId: never.pop()!, addedAt: at(addDays(YEAR_START, 2 + i * 16)), source: d.of(['self', 'feed', 'self']), scheduledFor: null }
  ));
  // By itself too. A few words every day or two, and what you put on what the other said.
  const c = dice(1009);
  const chat = (() => {
    let cards: string[][] = [];
    return () => (cards.length ? cards : (cards = c.shuffle(CHATS))).pop()!;
  })();
  const talk: Message[] = [];
  const loved = (who: UserId, day: string) => told.filter((t) => t.log.userId === who && t.log.favTrack && t.log.date < day && t.log.date > addDays(day, -24) && t.log.rating >= 3.5);
  for (let n = 0; n <= days; n += c.int(1, 2)) {
    const day = addDays(YEAR_START, n);
    const [x, y] = c.chance(0.5) ? [me, friend] : [friend, me];
    const about = loved(x, day);
    const older = about.length && c.chance(0.12) ? c.of(about) : null;
    if (older) {
      older.comments.push({ id: `demo-card-${n}`, logId: older.log.id, userId: x, text: c.of(BROUGHT), createdAt: `${day}T${pad(c.int(10, 22))}:${pad(c.int(0, 59))}:00`, card: true, ...(c.chance(0.5) && { reacts: { [y]: c.of(['heart', 'laugh', 'side'] as const) } }) });
      continue;
    }
    let t = `${day}T${pad(n ? c.int(9, 22) : 9)}:${pad(c.int(0, 40))}:${pad(c.int(0, 59))}`;
    const ids: string[] = [];
    let had: string | undefined;
    for (const line of chat()) {
      const [, sender, name, liked] = /^([ab]): <(\w+)>(?:\{(\w+)\})?$/.exec(line) ?? [];
      if (sender) {
        // What they were talking about, or else the last one the other logged.
        const [by, them] = sender === 'a' ? [x, y] : [y, x];
        const albumId = hasAlbum(name as StickerName) ? had ?? told.filter((q) => q.log.userId === them && q.log.date < day).at(-1)?.log.albumId : undefined;
        if (albumId || !hasAlbum(name as StickerName)) talk.push({ id: `demo-stick-${n}`, userId: by, text: '', createdAt: t, send: { kind: 'sticker', name: name as StickerName, ...(albumId && { albumId }) }, ...(liked && { reacts: { [them]: liked as Reaction } }) });
        continue;
      }
      const [, who, to, song, words, face] = /^([ab]): (?:\[(\d)\] )?(\*)?\s?(.*?)(?:\{(\w+)\})?$/.exec(line)!;
      const by = who === 'a' ? x : y;
      const theirs = song ? loved(by, day) : [];
      const it = theirs.length ? c.of(theirs).log : null;
      if (it) had = it.albumId;
      const id = `demo-talk-${n}-${ids.length}`;
      if (it || words) {
        talk.push({
          id, userId: by, text: words, createdAt: t, ...(it && { send: { kind: 'song' as const, albumId: it.albumId, track: it.favTrack } }),
          ...(to && { re: ids[Number(to)] }), ...(face && { reacts: { [by === me ? friend : me]: face as Reaction } })
        });
      }
      ids.push(id);
      t = pushed(t, c.chance(0.6) ? 0 : c.int(1, 9));
      t = `${t.slice(0, 17)}${pad(Math.min(59, Number(t.slice(17)) + c.int(6, 12)))}`;
    }
  }
  return { told, passed, left, talk: talk.sort((p, q) => (p.createdAt < q.createdAt ? -1 : 1)) };
}

/** What the two of them call their ratings, from ½ to 5. */
export const demoWords = (me: UserId, friend: UserId): Record<UserId, string[]> => ({
  [me]: ['Crime', 'Who let this out', 'My ears hurt', 'Respectfully, no', 'Elevator', 'Fine, honestly', 'Solid', 'Bought the shirt', 'Could’ve been a 5', 'Nobody talk to me'],
  [friend]: ['I want my hour back', 'Delete', 'Not for humans', 'Skipped ahead', 'Hmm', 'It was playing', 'Slaps a bit', 'Yes yes yes', 'All week long', 'Obsessed']
});

/** What there is of it now, on the day it is in the demo. */
export function demoState(base: State, friend: UserId, { told, passed, left, talk }: Year): State {
  const { me } = base;
  const now = toStamp(clock());
  const today = now.slice(0, 10);
  const logs: Log[] = [];
  const comments: Comment[] = [];
  const recs: Rec[] = [];
  const later: LaterItem[] = [];
  const revealed: string[] = [];
  const guesses: Record<string, number> = {};
  const reserve: Kept[] = [];
  const settle = (day: string) => day <= today;
  /** The day someone first had an album: before that there's nothing to guess with. */
  const first = new Map<string, string>();
  for (const { log } of told) {
    const key = `${log.userId}|${log.albumId}`;
    if (!first.has(key) || log.date < first.get(key)!) first.set(key, log.date);
  }
  for (const { log, comments: said, seen, rec, saved, kept } of told) {
    // Today is yours to log, and your friend already has.
    const theirs = log.userId === friend && log.date === today;
    const there = theirs || (log.createdAt <= now && log.date < today);
    if (there) {
      const createdAt = theirs && log.createdAt > now ? pushed(now, -40) : log.createdAt;
      logs.push({ ...log, ...(kept && { heard: kept.slice(0, 10) }), createdAt: createdAt < today && theirs ? `${today}T00:00:00` : createdAt, likes: log.likes.filter((l) => l.at <= now) });
      comments.push(...said.filter((c) => c.createdAt <= now));
      if (seen && settle(seen)) {
        const other = log.userId === me ? friend : me;
        const key = `${other}:${log.id}`;
        revealed.push(key);
        const knew = (first.get(`${other}|${log.albumId}`) ?? '9') <= seen;
        // Mostly close, sometimes far off. Now and then nobody feels like guessing.
        const off = [0, -0.5, 1, 0.5, null, 0, -1, 0.5, -0.5, 1.5, null, 0][[...log.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 12];
        if (knew && off !== null) guesses[key] = Math.min(5, Math.max(0.5, log.rating + off));
      }
    }
    if (rec && rec.createdAt <= now) recs.push({ ...rec, status: there ? 'logged' : 'pending' });
    if (kept && kept <= now && !there) {
      const { id, userId, albumId, rating, review, favTrack, relisten, mood } = log;
      reserve.push({ id: `demo-kept-${id}`, userId, albumId, createdAt: kept, rating, review, favTrack, relisten, mood });
    }
    if (saved && saved.addedAt <= now && !there) {
      const { from, ...item } = saved;
      later.push({ ...item, scheduledFor: from && settle(from) && log.date > today ? log.date : null });
    }
  }
  // Today's she still has with her.
  const signs = SIGNS.filter(([date]) => settle(date)).map(([date, who, text], i): Sign => (
    { id: `demo-sign-${i}`, userId: who === 'me' ? me : friend, text, createdAt: `${date}T0${date === today ? 0 : 9}:0${i % 10}:00`, seen: date < today, down: false }
  ));
  for (const { rec, on } of passed) if (rec.createdAt <= now) recs.push({ ...rec, status: settle(on) ? 'passed' : 'pending' });
  later.push(...left.filter((i) => i.addedAt <= now));
  // The friend's own list: what's next for them, some of it with a day.
  const next = told.filter((t) => t.log.userId === friend && t.log.date > today).slice(0, 60);
  const taken = new Set(logs.filter((l) => l.userId === friend).map((l) => l.albumId));
  const mineToo = new Set(recs.filter((r) => r.from === me && r.status === 'pending').map((r) => r.albumId));
  reserve.forEach((k) => k.userId === friend && taken.add(k.albumId));
  next.filter((t) => !taken.has(t.log.albumId) && !mineToo.has(t.log.albumId)).forEach((t, i) => {
    const n = i < 14 && [0, 1, 3, 4, 7, 12].includes(i) ? t.log.date : null;
    if (n || i % 2) later.push({ id: `demo-theirs-${i}`, userId: friend, albumId: t.log.albumId, addedAt: `${addDays(today, -i - 1)}T12:00:00`, source: 'self', scheduledFor: n });
  });
  return {
    ...base,
    users: { ...base.users, [me]: { ...base.users[me], joined: `${YEAR_START}T09:00:00` }, [friend]: { ...base.users[friend], joined: `${YEAR_START}T09:20:00` } },
    logs, comments, recs, later, signs, reserve, revealed, guesses, messages: talk.filter((x) => x.createdAt <= now),
    lastSeen: { [me]: `${addDays(today, -1)}T12:00:00`, [friend]: `${addDays(today, -1)}T12:00:00` },
    // Your friend reads everything at once. You haven't looked since yesterday.
    talkSeen: { [me]: `${addDays(today, -1)}T12:00:00`, [friend]: now },
    read: {}
  };
}
