// The morning and evening reminders: each minute, whoever has a reminder set for that minute
// (in their phone's time zone) gets one, unless today is already rated.
import { dinner } from '../../src/data/dinner';
import { reminderFor, type ReminderSlot } from '../../src/data/reminders';
import type { Log } from '../../src/data/types';
import { db, once, people, pushTo, titleOf, type Person } from './push';

const FALLBACK_TZ = 'Europe/Stockholm';

/** The day ("YYYY-MM-DD") and time ("HH:MM") it is at a moment, in a time zone. */
export function localTime(at: Date, tz: string): { day: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** How Fiona's doing, worked out from everyone's logs just like the app does it. */
async function catOf(p: Person, everyone: Person[], today: string): Promise<'hungry' | 'gone' | null> {
  const friend = everyone.find((q) => q.id !== p.id && q.joined);
  if (!friend || !p.joined || p.settings.cat === false) return null;
  const logs = await db().collection('logs').select('userId', 'date', 'albumId', 'createdAt').get();
  const d = dinner(logs.docs.map((x) => x.data() as Log), p, friend, today);
  return d && (d.gone ? 'gone' : 'hungry');
}

/** Send the reminders due at this minute. Returns who got what, for logs and tests. */
export async function sendReminders(at: Date): Promise<string[]> {
  const [everyone, devices] = await Promise.all([people(), db().collectionGroup('devices').get()]);
  // Each person's time zone: the one their most recently saved device is in.
  const tz = new Map<string, { tz: string; savedAt: string }>();
  for (const d of devices.docs) {
    const uid = d.ref.parent.parent?.id;
    const x = d.data();
    if (!uid) continue;
    const prev = tz.get(uid);
    if (!prev || String(x.savedAt) > prev.savedAt) tz.set(uid, { tz: typeof x.tz === 'string' ? x.tz : FALLBACK_TZ, savedAt: String(x.savedAt) });
  }

  const out: string[] = [];
  const sending: Promise<number>[] = [];
  for (const p of everyone) {
    const zone = tz.get(p.id);
    if (!zone) continue; // no device with push on
    let local: { day: string; time: string };
    try {
      local = localTime(at, zone.tz);
    } catch {
      local = localTime(at, FALLBACK_TZ);
    }
    const s = p.settings;
    const slot: ReminderSlot | null =
      s.morningOn && s.morning === local.time ? 'morning' : s.eveningOn && s.evening === local.time ? 'evening' : null;
    if (!slot) continue;

    const [logs, later] = await Promise.all([
      db().collection('logs').where('userId', '==', p.id).where('date', '==', local.day).get(),
      db().collection('later').where('userId', '==', p.id).get()
    ]);
    const planned = later.docs.map((d) => d.data()).find((x) => x.scheduledFor === local.day);
    const albumId = logs.docs[0]?.data().albumId ?? planned?.albumId;
    const cat = slot === 'evening' && !albumId ? await catOf(p, everyone, local.day) : null;
    const title = reminderFor(slot, s, { date: local.day, album: albumId ? { title: await titleOf(albumId) } : null, rated: !logs.empty, cat });
    if (!title || !(await once(`remind-${p.id}-${local.day}-${slot}`))) continue;
    sending.push(pushTo(p.id, { title, url: '#/today', tag: `remind-${slot}` }));
    out.push(`${p.name} ${slot}: ${title}`);
  }
  await Promise.all(sending);
  return out;
}
