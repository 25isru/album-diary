// Sending a push to everyone's devices, and the small lookups the messages need.
import { randomUUID } from 'node:crypto';
import { getFirestore, type Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import webpush from 'web-push';
import { VAPID_PUBLIC_KEY } from '../../src/data/pushKey';
import { inbox, madeAt, newer, unheard, type Said as Line } from '../../src/data/inbox';
import { cleanTitle, shortTitle } from '../../src/data/titles';
import type { Comment, Log, Message as Said, Rec, Settings } from '../../src/data/types';

export const VAPID_PRIVATE_KEY = defineSecret('VAPID_PRIVATE_KEY');

export const db = () => getFirestore();

export interface Message {
  title: string;
  body?: string;
  /** Where tapping it opens: "#/messages", "#/today". */
  url: string;
  /** A newer push with the same tag replaces the older one on the phone. */
  tag: string;
  /** The app shows it by itself, and counts it on its icon: no need for it on a computer where that's open. */
  shown?: boolean;
}

// While the app is open in front of someone, it says so every 20 seconds. On a computer it goes on once a minute while it's
// behind something else, with when they left it (stayQuiet in src/data/push.ts). A browser can be late with that.
const BEAT = 25_000;
const BEHIND = 150_000;
async function beats(uid: string) {
  const open = await db().collection('users').doc(uid).collection('open').get();
  const ms = (x: unknown) => (x as Timestamp | undefined)?.toMillis?.() ?? 0;
  const all = open.docs.map((d) => ({ ref: d.ref, at: ms(d.data().at), left: ms(d.data().left) }));
  // Left behind by an app that was closed before it could say so.
  await Promise.all(all.filter((x) => Date.now() - x.at > 10 * 60_000).map((x) => x.ref.delete()));
  const behind = all.filter((x) => x.left && Date.now() - x.at < BEHIND);
  return { front: Math.max(0, ...all.filter((x) => !x.left).map((x) => x.at)), open: behind.length > 0, left: Math.max(0, ...behind.map((x) => x.left)) };
}
export interface Where {
  /** The app is in front of them, on any device. */
  front: boolean;
  /** It's open on a computer, maybe behind something else, and they left it at `left`. */
  open: boolean;
  left: number;
}
/** Someone who's just left the app counts as gone, so `wait`ing for the next beat can take a while. Without that they count as there. */
export async function around(uid: string, wait = true): Promise<Where> {
  const now = await beats(uid);
  const ms = now.front + BEAT - Date.now();
  if (ms <= 0) return { ...now, front: false };
  if (!wait) return { ...now, front: true };
  await new Promise((next) => setTimeout(next, ms));
  const then = await beats(uid);
  return { ...then, front: then.front > now.front };
}

const list = <T>(docs: { id: string; data: () => object | undefined }[]) => docs.map((d) => ({ likes: [], ...d.data(), id: d.id }) as T);

export interface Unheard {
  /** In the order it was said. */
  list: Line[];
  messages: Said[];
  comments: Comment[];
  recs: Rec[];
}
/** What their friend said that they haven't read. */
export async function unheardBy(uid: string): Promise<Unheard> {
  const you = (await db().collection('users').doc(uid).get()).data();
  const heard = String(you?.talkSeen ?? you?.lastSeen ?? '');
  const [messages, comments, recs] = await Promise.all(['messages', 'comments', 'recs'].map((c) => db().collection(c).where('createdAt', '>', heard).get()));
  const said = { messages: list<Said>(messages.docs), comments: list<Comment>(comments.docs), recs: list<Rec>(recs.docs) };
  return { ...said, list: unheard(said, uid, heard, (you?.read ?? []) as string[]).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : madeAt(a.id) - madeAt(b.id))) };
}

/** What's new to someone, under the bell and in Messages, for the number on the app's icon. */
async function unread(uid: string): Promise<number> {
  const at = (name: string) => db().collection(name);
  const users = (await at('users').get()).docs;
  const friend = users.find((d) => d.id !== uid)?.id ?? '';
  const you = users.find((d) => d.id === uid)?.data();
  const seen = String(you?.lastSeen ?? '');
  const [mine, logs, said] = await Promise.all([at('logs').where('userId', '==', uid).get(), at('logs').where('createdAt', '>', seen).get(), unheardBy(uid)]);
  const all = [...list<Log>(mine.docs), ...list<Log>(logs.docs).filter((l) => l.userId !== uid)];
  return newer(inbox({ logs: all }, uid, friend), seen, (you?.read ?? []) as string[]) + said.list.length;
}

/** They both have an iPhone, and those get their pushes from Apple. Any other address is a browser on a computer. */
const isPhone = (endpoint: unknown) => String(endpoint).includes('push.apple.com');

/**
 * Send to every device a person has turned push on for, unless they have the app open in front of them. What the app shows by
 * itself doesn't go to their computers either while it's open on one. Addresses the push service no longer knows are removed.
 */
export async function pushTo(uid: string, { shown, ...msg }: Message): Promise<number> {
  const all = (await db().collection('users').doc(uid).collection('devices').get()).docs;
  if (!all.length) return 0;
  const where = await around(uid);
  const devices = where.front ? [] : shown && where.open ? all.filter((d) => isPhone(d.data().endpoint)) : all;
  if (!devices.length) {
    logger.info('push skipped: the app is open', { uid, tag: msg.tag });
    return 0;
  }
  // The id is how a browser that gets it twice knows it's the same one (see sw.js).
  const payload = JSON.stringify({ ...msg, id: randomUUID(), unread: await unread(uid) });
  let sent = 0;
  await Promise.all(devices.map(async (d) => {
    const x = d.data();
    try {
      await webpush.sendNotification({ endpoint: x.endpoint, keys: x.keys }, payload, {
        TTL: 12 * 60 * 60,
        urgency: 'normal',
        vapidDetails: { subject: 'https://album-listener.firebaseapp.com', publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY.value() }
      });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await d.ref.delete();
      else logger.warn('push failed', { uid, status, error: String(e) });
    }
  }));
  logger.info('push', { uid, tag: msg.tag, devices: devices.length, sent });
  return sent;
}

/** True the first time a key is seen: an event never pushes twice, even if the function runs again or a log is restored. */
export async function once(key: string): Promise<boolean> {
  try {
    await db().collection('sent').doc(key).create({ at: new Date().toISOString() });
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 6) return false; // already exists
    throw e;
  }
}

export interface Person {
  id: string;
  name: string;
  /** Their first sign-in, in their own time. Empty if they've never been. */
  joined: string;
  settings: Settings;
}

/** Everyone in Rotation, with their settings filled in like the app does. */
export async function people(): Promise<Person[]> {
  const snap = await db().collection('users').get();
  return snap.docs.map((d) => {
    const x = d.data();
    const s = (x.settings ?? {}) as Partial<Settings>;
    return {
      id: d.id,
      name: typeof x.name === 'string' && x.name ? x.name : 'Your friend',
      joined: typeof x.joined === 'string' ? x.joined : '',
      settings: {
        morning: s.morning || '09:00',
        morningOn: s.morningOn !== false,
        evening: s.evening || '21:00',
        eveningOn: s.eveningOn !== false,
        notifyLogs: s.notifyLogs !== false,
        notifyTalk: s.notifyTalk !== false,
        notifySocial: s.notifySocial !== false,
        notifySigns: s.notifySigns !== false,
        playIn: s.playIn ?? '',
        cat: s.cat !== false
      }
    };
  });
}

/** An album's title, short enough for a push. */
export async function titleOf(albumId: string): Promise<string> {
  const x = (await db().collection('albums').doc(albumId).get()).data();
  return x?.title ? shortTitle(cleanTitle(String(x.title))) : 'an album';
}
