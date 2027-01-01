// How the app gets used, summed up: node scripts/usage.mjs [days, 14] [--raw]
// Reads the `usage` bundles (src/data/usage.ts) with the Firebase login on this computer, which has to be the project's owner's.
// Numbers from the demo are kept apart. --raw saves everything to usage-raw.json, which git leaves alone.
import { createRequire } from 'node:module';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { queryCollection } = require('firebase-tools/lib/gcp/firestore');
const { requireAuth } = require('firebase-tools/lib/requireAuth');
const { getProjectDefaultAccount } = require('firebase-tools/lib/auth');

setDefaultAutoSelectFamilyAttemptTimeout(3000); // the usual 250 ms is too short now and then
const args = process.argv.slice(2);
const days = Number(args.find((a) => /^\d+$/.test(a)) ?? 14);
const test = args.find((a) => a.startsWith('--emulator='))?.split('=')[1];
const project = test ? 'demo-rotation' : JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url), 'utf8')).projects.default;
if (!test) {
  const me = getProjectDefaultAccount(process.cwd()); // the login set for this folder
  await requireAuth({ project, user: me?.user, tokens: me?.tokens });
}
const plain = (v) => ('integerValue' in v ? Number(v.integerValue) : 'mapValue' in v ? undefined : Object.values(v)[0]);
const all = async (from, where) => {
  const { documents = [] } = await queryCollection(project, { from: [{ collectionId: from }], ...(where ? { where } : {}) }, '(default)', test);
  return documents.map((d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, plain(v)])) }));
};
const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const [users, found] = await Promise.all([all('users'), all('usage', { fieldFilter: { field: { fieldPath: 'start' }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: since } } })]);
const name = new Map(users.map((u) => [u.id, u.name]));
const bundles = found.map((b) => ({ ...b, device: JSON.parse(b.device), moments: JSON.parse(b.moments) })).sort((a, b) => (a.start + String(a.part).padStart(3, '0') < b.start + String(b.part).padStart(3, '0') ? -1 : 1));
if (args.includes('--raw')) writeFileSync('usage-raw.json', JSON.stringify(bundles, null, 1));

const every = (list, what) => list.flatMap((b) => b.moments.filter((m) => m[1] === what).map((m) => ({ ...m[2], t: m[0], b })));
const count = (list, key) => [...list.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
const mid = (list) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : 0);
const top = (rows, n = 12) => rows.slice(0, n).map(([k, v]) => `${v}× ${k}`).join('\n    ') || 'none';
const line = (label, text) => console.log(`  ${label}: ${text}`);

/** What there is to use, and how a press on it shows up. */
const PARTS = {
  'Log an album': (p) => /Log (an album|it|again)/.test(p.says ?? ''), 'Bell': (p) => /^Notifications/.test(p.says ?? ''), 'Show or guess a rating': (p) => /Show|show me|Guess/.test(p.says ?? ''),
  'Like': (p) => /^(Like|Unlike)/.test(p.says ?? ''), 'Comment': (p) => /comment/i.test(`${p.says} ${p.el}`), 'Undo': (p) => p.says === 'Undo', 'Play': (p) => /^Play/.test(p.says ?? ''),
  'Lyrics': (p) => /Lyrics/.test(p.says ?? ''), 'Later': (p) => /Later|Save to|Saved/.test(p.says ?? ''), 'Pick one': (p) => /^Pick one/.test(p.says ?? ''), 'Reserve': (p) => /reserve/i.test(`${p.says} ${p.el}`),
  'Messages': (p) => /^Messages/.test(p.says ?? '') || p.where === 'messages', 'Send an album from its page': (p) => p.where === 'album' && /Send/.test(p.says ?? ''), 'Send something else': (p) => /dm-(tiles|photo)/.test(p.el), 'React': (p) => /dm-faces/.test(p.el), 'Look at the stickers': (p) => /dm-fiona/.test(p.el), 'Send a sticker': (p) => /dm-stick/.test(p.el), 'Filters': (p) => /chip/.test(p.el), 'Moods in Library': (p) => p.where === 'moods', 'Ratings list': (p) => p.where === 'ratings', 'Favourite tracks': (p) => p.where === 'tracks' || /fav-play/.test(p.el), 'The other’s list': (p) => p.where === 'later' && /words/.test(p.el), 'Fiona herself': (p) => /cat-hit/.test(p.el), 'Fiona’s page': (p) => p.says === 'Fiona' || p.where === 'fiona',
  'Signs': (p) => /fiona\/signs/.test(p.where), 'Mood': (p) => /mood/i.test(`${p.el} ${p.says}`), 'Month and year': (p) => /^(month|year)$/.test(p.where), 'Settings': (p) => p.where === 'settings'
};

for (const demo of [false, true]) for (const who of new Set(bundles.map((b) => b.userId))) {
  const mine = bundles.filter((b) => b.userId === who && b.demo === demo);
  if (!mine.length) continue;
  console.log(`\n${name.get(who) ?? who}${demo ? ', in the demo' : ''}, since ${since}`);
  const pages = every(mine, 'page');
  const presses = every(mine, 'press');
  const popups = every(mine, 'popup');
  const spent = pages.reduce((n, p) => n + p.s, 0);
  line('sessions', `${new Set(mine.map((b) => b.session)).size} on ${new Set(mine.map((b) => b.start.slice(0, 10))).size} days, ${Math.round(spent / 60)} minutes`);
  line('on', [...new Set(mine.map((b) => `${/iPhone OS (\d+_\d+)/.exec(b.device.ua)?.[0].replace('_', '.') ?? /Windows|Android|Macintosh/.exec(b.device.ua)?.[0] ?? 'other'} ${b.device.w}×${b.device.h}${b.device.app ? ', installed' : ''}`))].join('; '));
  line('pages', [...pages.reduce((m, p) => m.set(p.page, [(m.get(p.page)?.[0] ?? 0) + 1, (m.get(p.page)?.[1] ?? 0) + p.s]), new Map())].sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, s]]) => `${k} ${n}× ${Math.round(s / 6) / 10} min`).join(', '));
  line('popups', [...new Set(popups.map((p) => p.popup))].map((k) => { const l = popups.filter((p) => p.popup === k); return `${k} ${l.length}×, ${Math.round(mid(l.map((p) => p.s)))} s`; }).join('; ') || 'none');
  const logs = every(mine, 'log');
  line('logs', `${logs.filter((l) => !l.edit).length} new, ${logs.filter((l) => l.edit).length} changed, ${popups.filter((p) => p.popup === 'log').length} times the popup`);
  line('pressed', `\n    ${top(count(presses, (p) => `${p.where}: ${p.says ?? p.el}`), 20)}`);
  line('never', Object.entries(PARTS).filter(([, is]) => !presses.some(is)).map(([k]) => k).join(', ') || 'nothing');
  line('pressed, but nothing there', `\n    ${top(count(every(mine, 'nothing'), (p) => `${p.where}: ${p.el}`))}`);
  const s = every(mine, 'search');
  line('searches', `${s.length}, ${mid(s.map((x) => x.ms))} ms in the middle, ${Math.max(0, ...s.map((x) => x.ms))} at most; nothing found: ${s.filter((x) => !x.n).map((x) => x.q).join(' | ') || 'never'}`);
  line('chosen before typing', count(every(mine, 'chosen'), (c) => c.from).map(([k, v]) => `${k} ${v}×`).join(', ') || 'none');
  line('chosen from the results', count(every(mine, 'found'), (f) => `number ${f.i + 1}`).map(([k, v]) => `${k} ${v}×`).join(', ') || 'none');
  const open = every(mine, 'open');
  line('opening', `${mid(open.map((o) => o.ms))} ms in the middle, ${Math.max(0, ...open.map((o) => o.ms))} at most, ${open.length}×`);
  const smooth = every(mine, 'smooth');
  line('smooth', [...new Set(smooth.map((x) => `${x.what} ${x.page}`))].map((k) => { const l = smooth.filter((x) => `${x.what} ${x.page}` === k); return `${k} ${mid(l.map((x) => x.fps))} fps (worst wait ${Math.max(...l.map((x) => x.worst))} ms)`; }).join(', ') || 'none');
  const net = every(mine, 'net');
  line('waiting for', [...new Set(net.map((x) => x.place))].map((k) => { const l = net.filter((x) => x.place === k); const n = l.reduce((a, x) => a + x.n, 0); return `${k} ${Math.round(l.reduce((a, x) => a + x.ms * x.n, 0) / n)} ms (${n}×, at most ${Math.max(...l.map((x) => x.max))})`; }).join(', ') || 'none');
  const deck = every(mine, 'deck');
  if (deck.length) line('picking', `${deck.length}×, ${mid(deck.map((d) => d.seen))} covers in the middle, ${Math.max(...deck.map((d) => d.seen))} at most, with sound ${deck.filter((d) => d.sound).length}×, only the other’s picks ${deck.filter((d) => d.picks).length}×`);
  const mic = every(mine, 'mic');
  if (mic.length) line('microphone', `\n    ${mic.slice(-8).map((m) => (m.no ? `no: ${m.no} ${m.says ?? ''}` : `${m.type} ${m.kb} KB, ${m.s} s, on after ${m.wait} s, ${m.first === undefined ? `loudest ${m.loud}` : `starts at ${m.first}, ends at ${m.last}`}`)).join('\n    ')}`);
  line('went wrong', `\n    ${top(count([...every(mine, 'fault'), ...every(mine, 'sorry')], (f) => `${f.b.version} ${f.page ?? ''} ${f.says}${f.at ? ` (${f.at.slice(0, 120)})` : ''}`))}`);
}
if (!bundles.length) console.log(`Nothing kept since ${since}.`);
process.exit(0);
