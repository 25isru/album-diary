// Rotation's push notifications.
// When your friend logs, picks an album for you, likes your log, comments (on your log, or on theirs) or gives Fiona a sign, you get a push
// (each kind has its own switch in Settings), and the morning and evening reminders go out at your times.
// Tapping one opens what's under the bell. It also looks up saved albums' genres and links.
import { initializeApp } from 'firebase-admin/app';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { fmtShort } from '../../src/data/dates';
import { pickOf } from '../../src/data/picks';
import type { Log, Rec } from '../../src/data/types';
import { findDetails } from './genres';
import { db, once, people, pushTo, titleOf, VAPID_PRIVATE_KEY } from './push';
import { sendReminders } from './reminders';

initializeApp();

// Database triggers run where the database is. The reminder clock runs in Belgium, where Cloud Scheduler always is.
const DB_REGION = 'europe-north1';
const CLOCK_REGION = 'europe-west1';
/** Where tapping a push about your friend leads: the notifications in the app. */
const BELL = '#/notifications';
const opts = { region: DB_REGION, secrets: [VAPID_PRIVATE_KEY], maxInstances: 2, memory: '256MiB' as const };

/** Your friend logged: "Alex logged Abbey Road", or "logged your pick Abbey Road", and under it "For Thu 24 Dec" when it's for another day. */
export const onLog = onDocumentCreated({ ...opts, document: 'logs/{id}' }, async (event) => {
  const log = event.data?.data();
  if (!log || !(await once(`log-${event.params.id}`))) return;
  const everyone = await people();
  const by = everyone.find((p) => p.id === log.userId);
  const recs = (await db().collection('recs').where('albumId', '==', log.albumId).get()).docs.map((d) => d.data() as Rec);
  const title = `${by?.name ?? 'Your friend'} logged ${pickOf({ recs }, log as Log) ? 'your pick ' : ''}${await titleOf(log.albumId)}`;
  const body = typeof log.createdAt === 'string' && log.createdAt.slice(0, 10) !== log.date ? `For ${fmtShort(log.date)}` : '';
  await Promise.all(everyone
    .filter((p) => p.id !== log.userId && p.settings.notifyLogs)
    .map((p) => pushTo(p.id, { title, body, url: BELL, tag: `log-${event.params.id}` })));
});

/** Your friend liked your log. Once per log and person, however often it's unliked and liked again. */
export const onLike = onDocumentUpdated({ ...opts, document: 'logs/{id}' }, async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  const had = new Set(((before.likes ?? []) as { userId: string }[]).map((l) => l.userId));
  const added = ((after.likes ?? []) as { userId: string }[]).filter((l) => !had.has(l.userId) && l.userId !== after.userId);
  if (!added.length) return;
  const everyone = await people();
  const owner = everyone.find((p) => p.id === after.userId);
  if (!owner?.settings.notifySocial) return;
  const title = await titleOf(after.albumId);
  for (const like of added) {
    if (!(await once(`like-${event.params.id}-${like.userId}`))) continue;
    const by = everyone.find((p) => p.id === like.userId);
    await pushTo(owner.id, { title: `${by?.name ?? 'Your friend'} liked ${title}`, url: BELL, tag: `like-${event.params.id}` });
  }
});

/** Your friend commented: on your log, or on their own, which is an answer to you. */
export const onComment = onDocumentCreated({ ...opts, document: 'comments/{id}' }, async (event) => {
  const c = event.data?.data();
  if (!c) return;
  const log = (await db().collection('logs').doc(c.logId).get()).data();
  if (!log || !(await once(`comment-${event.params.id}`))) return;
  const everyone = await people();
  const by = everyone.find((p) => p.id === c.userId);
  const title = `${by?.name ?? 'Your friend'} commented on ${await titleOf(log.albumId)}`;
  await Promise.all(everyone
    .filter((p) => p.id !== c.userId && p.settings.notifySocial)
    .map((p) => pushTo(p.id, { title, body: String(c.text ?? ''), url: BELL, tag: `comment-${c.logId}` })));
});

/** Your friend picked an album for you. */
export const onPick = onDocumentCreated({ ...opts, document: 'recs/{id}' }, async (event) => {
  const rec = event.data?.data();
  if (!rec || !(await once(`pick-${event.params.id}`))) return;
  const everyone = await people();
  const by = everyone.find((p) => p.id === rec.from);
  const title = `${by?.name ?? 'Your friend'} picked ${await titleOf(rec.albumId)}`;
  await Promise.all(everyone
    .filter((p) => p.id !== rec.from && (!rec.to || rec.to === p.id) && p.settings.notifyPicks)
    .map((p) => pushTo(p.id, { title, body: rec.note ? String(rec.note) : '', url: BELL, tag: `pick-${event.params.id}` })));
});

/** Your friend gave Fiona a sign. What's on it is hers to show: she brings it once the app is open. */
export const onSign = onDocumentCreated({ ...opts, document: 'signs/{id}' }, async (event) => {
  const sign = event.data?.data();
  if (!sign || !(await once(`sign-${event.params.id}`))) return;
  const everyone = await people();
  await Promise.all(everyone
    .filter((p) => p.id !== sign.userId && p.settings.notifySigns && p.settings.cat)
    .map((p) => pushTo(p.id, { title: 'Fiona has something for you', url: '#/today', tag: 'sign' })));
});

/** Morning and evening reminders, checked every minute against everyone's times. */
export const reminders = onSchedule(
  { schedule: 'every 1 minutes', region: CLOCK_REGION, secrets: [VAPID_PRIVATE_KEY], maxInstances: 1, memory: '256MiB', retryCount: 0 },
  async (event) => {
    const sent = await sendReminders(new Date(event.scheduleTime || Date.now()));
    if (sent.length) logger.info('reminders', { sent });
  }
);

/**
 * The genres of every album you save and its link to Spotify, from MusicBrainz. It allows one request a second and is often too busy, so
 * albums go one at a time, and one that didn't work out is tried again later, for up to six hours.
 */
export const genres = onDocumentWritten(
  { region: DB_REGION, document: 'albums/{id}', maxInstances: 1, concurrency: 1, cpu: 'gcf_gen1', memory: '256MiB', timeoutSeconds: 300, retry: true },
  async (event) => {
    const a = event.data?.after.data();
    if (!a || (a.genres && a.spotify !== undefined)) return;
    const last = Date.now() - Date.parse(event.time) > 6 * 3600_000;
    try {
      const found = await findDetails(event.params.id);
      if (found) logger.info('genres', { album: event.params.id, ...found });
    } catch (e) {
      logger.warn('genres: trying again later', { album: event.params.id, error: String(e), last });
      if (!last) throw e;
    }
  }
);
