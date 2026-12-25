// Sending a push to everyone's devices, and the small lookups the messages need.
import { randomUUID } from 'node:crypto';
import { getFirestore, type Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import webpush from 'web-push';
import { VAPID_PUBLIC_KEY } from '../../src/data/pushKey';
import { inbox, newer } from '../../src/data/inbox';
import { cleanTitle, shortTitle } from '../../src/data/titles';
import type { Comment, Log, Rec, Settings } from '../../src/data/types';

export const VAPID_PRIVATE_KEY = defineSecret('VAPID_PRIVATE_KEY');

export const db = () => getFirestore();

export interface Message {
  title: string;
  body?: string;
  /** Where tapping it opens: "#/notifications", "#/today". */
  url: string;
  /** A newer push with the same tag replaces the older one on the phone. */
  tag: string;
}

/** While the app is open in front of someone, it says so every 20 seconds (stayQuiet in src/data/push.ts). */
const BEAT = 25_000;
async function lastBeat(uid: string): Promise<number> {
  const open = await db().collection('users').doc(uid).collection('open').get();
  const at = open.docs.map((d) => ({ ref: d.ref, ms: (d.data().at as Timestamp | undefined)?.toMillis?.() ?? 0 }));
  // Left behind by an app that was closed before it could say so.
  await Promise.all(at.filter((x) => Date.now() - x.ms > 10 * 60_000).map((x) => x.ref.delete()));
  return Math.max(0, ...at.map((x) => x.ms));
}
/** Is the app open in front of them, on any device? Someone who's just left it counts as gone, so this can take until the next beat. */
async function inFront(uid: string): Promise<boolean> {
  const beat = await lastBeat(uid);
  const wait = beat + BEAT - Date.now();
  if (wait <= 0) return false;
  await new Promise((next) => setTimeout(next, wait));
  return (await lastBeat(uid)) > beat;
}

/** What's new under someone's bell, for the number on the app's icon. */
async function unread(uid: string): Promise<number> {
  const at = (name: string) => db().collection(name);
  const users = (await at('users').get()).docs;
  const friend = users.find((d) => d.id !== uid)?.id ?? '';
  const you = users.find((d) => d.id === uid)?.data();
  const seen = String(you?.lastSeen ?? '');
  const [mine, logs, comments, recs] = await Promise.all([
    at('logs').where('userId', '==', uid).get(),
    ...['logs', 'comments', 'recs'].map((c) => at(c).where('createdAt', '>', seen).get())
  ]);
  const list = <T>(docs: { id: string; data: () => object | undefined }[]) => docs.map((d) => ({ likes: [], ...d.data(), id: d.id }) as T);
  const said = list<Comment>(comments.docs);
  const known = [...list<Log>(mine.docs), ...list<Log>(logs.docs).filter((l) => l.userId !== uid)];
  // A new comment can be on an older log of your friend's.
  const older = [...new Set(said.map((c) => c.logId))].filter((id) => !known.some((l) => l.id === id));
  const rest = (await Promise.all(older.map((id) => at('logs').doc(id).get()))).filter((d) => d.exists);
  return newer(inbox({
    logs: [...known, ...list<Log>(rest)],
    comments: said,
    recs: list<Rec>(recs.docs)
  }, uid, friend), seen, (you?.read ?? []) as string[]);
}

/**
 * Send to every device a person has turned push on for, unless they have the app open in front of them.
 * Addresses the push service no longer knows are removed.
 */
export async function pushTo(uid: string, msg: Message): Promise<number> {
  const devices = await db().collection('users').doc(uid).collection('devices').get();
  if (devices.empty) return 0;
  if (await inFront(uid)) {
    logger.info('push skipped: the app is open', { uid, tag: msg.tag });
    return 0;
  }
  // The id is how a browser that gets it twice knows it's the same one (see sw.js).
  const payload = JSON.stringify({ ...msg, id: randomUUID(), unread: await unread(uid) });
  let sent = 0;
  await Promise.all(devices.docs.map(async (d) => {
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
  logger.info('push', { uid, tag: msg.tag, devices: devices.size, sent });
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
        notifyPicks: s.notifyPicks !== false,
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
