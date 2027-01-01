// What one of you said, told to the other without a push for every line of it: one go is one push, and as long as
// Rotation is open on their computer, that's where they'll see it.
import { logger } from 'firebase-functions';
import type { Said } from '../../src/data/inbox';
import { stickerSays } from '../../src/data/stickers';
import { around, db, people, pushTo, titleOf, unheardBy, type Unheard } from './push';

/** Nobody pauses this long in the middle of something. What comes after it is new again. */
const ONE_GO = 10 * 60_000;
/** This long after they last had Rotation in front of them on their computer, they're no longer at it: then it's the phone's turn. */
const LEFT = 5 * 60_000;

/** rung/{uid}: the last time this rang for someone. */
interface Rung {
  /** What it rang for: the first of that go, by the name it has in `read`. */
  id: string;
  /** When something was last said, by the clock here and by what was said itself. */
  last: number;
  until: string;
  /** It hasn't rung yet, and is waiting for them to leave their computer. */
  waiting: boolean;
}

/** `name`: who said it. */
export async function tell(uid: string, name: string, id: string): Promise<void> {
  const where = await around(uid);
  if (where.front) return;
  const said = await unheardBy(uid);
  const now = Date.now();
  const mine = said.list.find((x) => x.id === `n-${id}`);
  if (!mine) return; // read by now
  const wait = where.open && where.left + LEFT > now;
  const ref = db().collection('rung').doc(uid);
  // Three at once come in here at once as well, and only one of them may ring.
  const first = await db().runTransaction(async (t) => {
    const was = (await t.get(ref)).data() as Rung | undefined;
    const until = was && was.until > mine.at ? was.until : mine.at;
    const unseen = !!was && said.list.some((x) => x.id === was.id);
    if (was && unseen && (was.waiting || now - was.last < ONE_GO)) {
      t.update(ref, { last: now, until });
      return null;
    }
    const start = (was && said.list.find((x) => x.at > was.until)) ?? mine;
    t.set(ref, { id: start.id, last: now, until, waiting: wait } satisfies Rung);
    return start;
  });
  if (!first) return logger.info('push: part of the same go', { uid, id });
  if (wait) return logger.info('push: waiting, open on a computer', { uid, id });
  await ring(uid, name, said, first.id);
}

/** Each minute: whoever had it open on their computer, hasn't looked, and isn't there any more. Returns who it rang for. */
export async function tellLater(): Promise<string[]> {
  const waiting = await db().collection('rung').where('waiting', '==', true).get();
  const out: string[] = [];
  const everyone = waiting.empty ? [] : await people();
  for (const d of waiting.docs) {
    const uid = d.id;
    const said = await unheardBy(uid);
    const { id } = d.data() as Rung;
    const seen = !said.list.some((x) => x.id === id);
    if (!seen) {
      const where = await around(uid, false);
      if (where.front || (where.open && where.left + LEFT > Date.now())) continue;
    }
    const mine = await db().runTransaction(async (t) => {
      const now = (await t.get(d.ref)).data() as Rung | undefined;
      if (!now?.waiting || now.id !== id) return false;
      t.update(d.ref, { waiting: false });
      return true;
    });
    if (!mine || seen) continue;
    if (!everyone.find((p) => p.id === uid)?.settings.notifyTalk) continue;
    await ring(uid, everyone.find((p) => p.id !== uid)?.name ?? 'Your friend', said, id);
    out.push(uid);
  }
  return out;
}

/** "Alex sent Low" and what came with it. When more was said by now: "Alex", and all of it. */
async function ring(uid: string, name: string, said: Unheard, from: string) {
  const at = said.list.findIndex((x) => x.id === from);
  const lines = (await Promise.all(said.list.slice(at).map((x) => wordsOf(said, x)))).filter((x) => x !== null);
  if (!lines.length) return;
  const [one] = lines;
  const title = lines.length > 1 || !one.what ? name : `${name} ${one.what}`;
  const body = lines.length > 1 ? lines.map((x) => x.text || x.what[0].toUpperCase() + x.what.slice(1)).join('\n') : one.text;
  await pushTo(uid, { title, body: body.length > 300 ? `${body.slice(0, 299)}…` : body, url: '#/messages', tag: from, shown: true });
}

/** What was said, and what came with it or what it's about. Nothing if that's gone. */
async function wordsOf(said: Unheard, { id }: Said): Promise<{ what: string; text: string } | null> {
  const is = (x: { id: string }) => `n-${x.id}` === id;
  const m = said.messages.find(is);
  if (m) {
    const x = m.send;
    const what = !x ? '' : x.kind === 'photo' ? 'sent a photo' : x.kind === 'song' ? `sent ${x.track}` : `sent ${stickerSays(x.name, x.albumId && await titleOf(x.albumId))}`;
    return { what, text: m.text.trim() };
  }
  const r = said.recs.find(is);
  if (r) return { what: `sent ${await titleOf(r.albumId)}`, text: r.note.trim() };
  const c = said.comments.find(is);
  const log = c && (await db().collection('logs').doc(c.logId).get()).data();
  return log ? { what: `${c.card ? 'sent' : 'on'} ${await titleOf(log.albumId)}`, text: c.text.trim() } : null;
}
