import type { Reaction } from './reactions';
import type { StickerName } from './stickers';

/** Firebase Auth uid. */
export type UserId = string;

export interface Profile {
  id: UserId;
  name: string;
  photo: string | null;
  /** First sign-in (local stamp). Days before it don't count as missed. */
  joined: string;
}

export interface Album {
  /** "it" + Apple's collection id, or "mb" + MusicBrainz's release group id. */
  id: string;
  title: string;
  artist: string;
  year: number;
  /** Apple's genre, for when MusicBrainz has none (see genres.ts). */
  genre: string;
  /** Up to two exact genres from MusicBrainz, best first. Missing until looked up, empty if it has none. */
  genres?: string[];
  /** Its id on Spotify, from MusicBrainz. Missing until looked up, empty if it has none. */
  spotify?: string;
  /** Artwork URL (other sizes can be asked for, see artUrl). Empty if there is none. */
  art: string;
  /** Its colour, from the artwork, and which way of working it out it came from (see tone.ts). */
  cover: { bg: string; v?: number };
  /** Whether `cover` has been worked out from the artwork yet. */
  toned: boolean;
  itunesId: number;
  tracks: number;
  /** Apple Music page. */
  url: string;
  kind: 'album' | 'ep' | 'single';
}

export interface Like {
  userId: UserId;
  at: string;
}

/** How it felt: from calm (0) to loud (1), from bright (0) to dark (1), and how much of the album was like that. */
export interface Mood {
  x: number;
  y: number;
  share: number;
}

export interface Log {
  id: string;
  userId: UserId;
  albumId: string;
  /** The day this log counts for (YYYY-MM-DD). */
  date: string;
  /** When it was saved (ISO, local time). */
  createdAt: string;
  rating: number;
  review: string;
  favTrack: string;
  relisten: boolean;
  /** Up to three. None: you didn’t say. */
  mood: Mood[];
  likes: Like[];
  /** The day you heard it, if it comes from the reserve. */
  heard?: string;
}

/**
 * An album in the reserve: heard and rated, but not on a day yet. The other can see it's there. What you gave it is hidden,
 * like on a log.
 */
export interface Kept extends Pick<Log, 'id' | 'userId' | 'albumId' | 'createdAt' | 'rating' | 'review' | 'favTrack' | 'relisten' | 'mood'> {}

export interface Comment {
  id: string;
  logId: string;
  userId: UserId;
  text: string;
  createdAt: string;
  /** It's the log itself, sent in Messages. What you wrote with it, if anything, is an ordinary comment. */
  card?: boolean;
  re?: string;
  reacts?: Record<UserId, Reaction>;
  edited?: boolean;
}

/** A sticker, and the album she has in it, if it's one of those. */
export interface Stuck { kind: 'sticker'; name: StickerName; albumId?: string }

/** Something you wrote in Messages. Comments and albums you send show up there too, but are kept as what they are. */
export interface Message {
  id: string;
  userId: UserId;
  text: string;
  createdAt: string;
  send?: { kind: 'song'; albumId: string; track: string } | { kind: 'photo'; id: string; w: number; h: number } | Stuck;
  /** What it answers: another message, a comment or an album you sent. */
  re?: string;
  /** What each of you thought of it. */
  reacts?: Record<UserId, Reaction>;
  edited?: boolean;
}

export type RecStatus = 'pending' | 'saved' | 'logged' | 'passed';

export interface Rec {
  id: string;
  from: UserId;
  /** Empty when sent before the friend's first sign-in. The recipient is always whoever didn't send it. */
  to: UserId;
  albumId: string;
  note: string;
  createdAt: string;
  status: RecStatus;
  re?: string;
  reacts?: Record<UserId, Reaction>;
  edited?: boolean;
}

export type LaterSource = 'self' | 'feed' | 'rec';

/**
 * An album in your Listen later list. With a day it's planned: it shows on that day, and becomes a
 * log when you rate it. A planned day that passes stays on its day, not rated yet.
 */
export interface LaterItem {
  id: string;
  userId: UserId;
  albumId: string;
  addedAt: string;
  source: LaterSource;
  scheduledFor: string | null;
}

/**
 * What one of you wrote on a piece of cardboard, for Fiona to take to the other. You each get one for every seven dinners in
 * a row (see signs.ts).
 */
export interface Sign {
  id: string;
  userId: UserId;
  text: string;
  createdAt: string;
  /** She's held it up to them. */
  seen: boolean;
  /** Off the wall again. It still counts. */
  down: boolean;
}

export interface Settings {
  /** Morning push: today's planned album, or a nudge to pick one. "HH:MM". */
  morning: string;
  morningOn: boolean;
  /** Evening push, only if today still isn't rated. "HH:MM". */
  evening: string;
  eveningOn: boolean;
  notifyLogs: boolean;
  /** Whatever your friend says to you: messages, comments, albums they send. */
  notifyTalk: boolean;
  /** Likes. */
  notifySocial: boolean;
  /** Fiona has a sign for you. Only while she's in your app. */
  notifySigns: boolean;
  /** Where Play opens albums. Empty until you've chosen. */
  playIn: '' | 'Apple Music' | 'Spotify' | 'YouTube Music';
  /** Free days you've taken off Coming up. */
  skip?: string[];
  /** `false` once you've sent Fiona away in Settings: then your evening reminder isn't about her. */
  cat?: boolean;
  /** Whether how you use the app is kept (see usage.ts). Not there until you've been asked. */
  usage?: boolean;
  /** How you last dressed her (see unlocks.ts), and when. */
  wear?: { on: string[]; at: string };
}

export interface State {
  me: UserId;
  users: Record<UserId, Profile>;
  logs: Log[];
  comments: Comment[];
  /** The latest ones. Older ones come when you scroll up to them. */
  messages: Message[];
  recs: Rec[];
  later: LaterItem[];
  signs: Sign[];
  /** Yours only: the other's never gets here (in the demo it does, because there you can be either). */
  reserve: Kept[];
  /** `${viewer}:${logId}` for ratings the viewer has revealed. */
  revealed: string[];
  /** What someone thought the other gave it, by the same key. */
  guesses: Record<string, number>;
  /** What each rating means to someone, in their own words: ten of them, from ½ to 5, empty where there are none. */
  words: Record<UserId, string[]>;
  /** When you last closed the bell, and what under it you've seen since then without opening it. */
  lastSeen: Record<UserId, string>;
  read: Record<UserId, string[]>;
  /** Up to where you've read Messages. */
  talkSeen: Record<UserId, string>;
  settings: Record<UserId, Settings>;
}

export type NotificationKind = 'log' | 'like';

export interface Notification {
  id: string;
  kind: NotificationKind;
  at: string;
  albumId: string;
  logId: string;
}
