import type { Comment, Dataset, LaterItem, LaterSource, Log, Rec, Settings, State, UserId } from './types';

export const USERS = {
  deandra: { id: 'deandra' as const, name: 'Deandra', initial: 'D' },
  alex: { id: 'alex' as const, name: 'Alex', initial: 'A' }
};

export const DEMO_NOW: Record<Dataset, string> = {
  full: '2027-01-12T08:30',
  empty: '2027-01-01T09:00'
};

const defaultSettings = (): Settings => ({ reminder: '19:00', notifyLogs: true, notifyPicks: true, notifySocial: true });

let n = 0;
const id = (p: string) => `${p}${++n}`;

function L(userId: UserId, date: string, albumId: string, rating: number, favTrack: string, review: string, at = `${date}T21:30`, likes: Log['likes'] = [], relisten = false): Log {
  return { id: id('log'), userId, albumId, date, createdAt: at, rating, review, favTrack, relisten, likes };
}

function later(userId: UserId, albumId: string, addedAt: string, source: LaterSource, scheduledFor: string | null = null): LaterItem {
  return { id: id('later'), userId, albumId, addedAt, source, scheduledFor };
}

function fullState(): State {
  n = 0;
  const d = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;

  const deandra: Log[] = [
    L('deandra', d(1), 'oil', 5, 'Immaterial', 'Starting the year with the best album ever made. Not up for debate.', `${d(1)}T14:02`, [{ userId: 'alex', at: `${d(1)}T18:00` }], true),
    L('deandra', d(2), 'cc2', 4.5, 'Celestica', 'Still sounds like a broken arcade machine falling in love.', `${d(2)}T23:41`, [], true),
    L('deandra', d(3), 'wallsocket', 4.5, 'Locals (Girls like us)', 'The world-building on this is unreal. A whole fake town in 13 songs.', `${d(3)}T20:15`),
    L('deandra', d(4), 'revolver', 4, 'Tomorrow Never Knows', 'Ok, the last track is basically hyperpop. I get it now.', `${d(4)}T21:48`, [{ userId: 'alex', at: `${d(4)}T22:10` }]),
    L('deandra', d(6), '1000-gecs', 4, 'money machine', 'Chaos, but very precise chaos. Over before you can get tired of it.', `${d(6)}T19:30`, [], true),
    L('deandra', d(7), 'apple', 3.5, 'Beautiful Superstar', 'Softer than 7G, which I didn’t expect. Grew on me by the end.', `${d(7)}T22:05`),
    L('deandra', d(8), 'hounds', 4.5, 'Cloudbusting', 'Played it twice on the walk home. The second side is the whole reason it exists.', `${d(8)}T21:12`, [{ userId: 'alex', at: `${d(8)}T21:40` }]),
    L('deandra', d(9), 'hifn', 4, 'claws', 'A lockdown album that somehow still feels hopeful.', `${d(9)}T18:50`, [], true),
    L('deandra', d(10), 'cc1', 4.5, 'Alice Practice', 'Ran to this. Ruined my ears. Worth it.', `${d(10)}T08:05`, [], true),
    L('deandra', d(11), '10000-gecs', 3.5, 'Dumbest Girl Alive', 'Fun, but I miss the mess of the first one.', `${d(11)}T22:40`)
  ];

  const alex: Log[] = [
    L('alex', d(1), 'abbey-road', 5, 'Something', 'New year, best side two in music.', `${d(1)}T12:30`, [{ userId: 'deandra', at: `${d(1)}T15:00` }], true),
    L('alex', d(2), 'stooges', 4.5, 'I Wanna Be Your Dog', 'Three chords and a dog collar. Perfect.', `${d(2)}T20:20`, [], true),
    L('alex', d(3), 'exile', 4.5, 'Tumbling Dice', 'Sounds like it was recorded in a damp basement. Because it was.', `${d(3)}T21:00`, [], true),
    L('alex', d(4), 'doors', 4, 'Break On Through (To the Other Side)', 'The End is still too long. Everything else rules.', `${d(4)}T19:45`),
    L('alex', d(5), 'wlwh', 4, 'Sister Ray', 'Seventeen minutes of feedback and I loved every one of them.', `${d(5)}T22:30`),
    L('alex', d(6), 'cc1', 3, 'Crimewave', 'Way too loud for me, but Crimewave has been stuck in my head all day.', `${d(6)}T21:10`, [{ userId: 'deandra', at: `${d(6)}T21:30` }]),
    L('alex', d(7), 'fun-house', 5, '1970', 'The sax at the end sounds like a building coming down. Best thing ever recorded.', `${d(7)}T23:00`, [], true),
    L('alex', d(8), 'let-it-bleed', 4.5, 'Gimme Shelter', 'Gimme Shelter might be the best opening track ever.', `${d(8)}T20:40`, [], true),
    L('alex', d(9), 'marquee-moon', 4.5, 'See No Evil', 'The two guitars talk to each other the whole time.', `${d(9)}T21:25`, [{ userId: 'deandra', at: `${d(9)}T22:00` }]),
    L('alex', d(10), 'la-woman', 3.5, 'Riders on the Storm', 'Bluesier than I remembered. Riders on the Storm carries it.', `${d(11)}T09:02`),
    L('alex', d(11), 'rubber-soul', 4, 'In My Life', 'The sound of them getting weird, gently.', `${d(11)}T21:50`, [], true),
    L('alex', d(12), 'brat', 3.5, '360', 'I don’t fully know what’s happening but I’m into it.', `${d(12)}T08:14`)
  ];

  const logs = [...deandra, ...alex];
  const logOf = (u: UserId, albumId: string) => logs.find((l) => l.userId === u && l.albumId === albumId)!.id;

  const comments: Comment[] = [
    { id: id('c'), logId: logOf('deandra', 'revolver'), userId: 'alex', text: 'Told you.', createdAt: `${d(4)}T22:11` },
    { id: id('c'), logId: logOf('deandra', 'revolver'), userId: 'deandra', text: 'fine. you were right.', createdAt: `${d(4)}T22:20` },
    { id: id('c'), logId: logOf('alex', 'cc1'), userId: 'deandra', text: 'Too loud is the point!!', createdAt: `${d(6)}T21:31` },
    { id: id('c'), logId: logOf('alex', 'fun-house'), userId: 'deandra', text: 'Ok I’m adding this one.', createdAt: `${d(8)}T09:15` },
    { id: id('c'), logId: logOf('deandra', '10000-gecs'), userId: 'alex', text: 'Hollywood Baby is a stadium song and I won’t hear otherwise.', createdAt: `${d(11)}T23:10` }
  ];

  const recs: Rec[] = [
    { id: id('rec'), from: 'alex', to: 'deandra', albumId: 'revolver', note: 'Start with Tomorrow Never Knows. Then go back to the start.', createdAt: `${d(2)}T19:00`, status: 'logged' },
    { id: id('rec'), from: 'alex', to: 'deandra', albumId: 'vu-nico', note: 'The drone on Venus in Furs is very you.', createdAt: `${d(6)}T18:20`, status: 'saved' },
    { id: id('rec'), from: 'alex', to: 'deandra', albumId: 'fun-house', note: 'Turn it up. All the way. Then turn it up again.', createdAt: `${d(11)}T20:02`, status: 'pending' },
    { id: id('rec'), from: 'alex', to: 'deandra', albumId: 'forever-changes', note: 'Something gentle for a Tuesday.', createdAt: `${d(12)}T07:50`, status: 'pending' },
    { id: id('rec'), from: 'deandra', to: 'alex', albumId: 'cc1', note: 'Too loud is the point.', createdAt: `${d(3)}T12:00`, status: 'logged' },
    { id: id('rec'), from: 'deandra', to: 'alex', albumId: 'brat', note: 'Just trust me on this one.', createdAt: `${d(8)}T17:00`, status: 'logged' },
    { id: id('rec'), from: 'deandra', to: 'alex', albumId: 'oil', note: 'Play it loud. Start with Faceshopping if you’re scared.', createdAt: `${d(11)}T13:45`, status: 'pending' }
  ];

  const laterItems: LaterItem[] = [
    later('deandra', 'product', `${d(9)}T10:00`, 'self', d(12)),
    later('deandra', 'census', `${d(10)}T12:00`, 'self', d(13)),
    later('deandra', 'vu-nico', `${d(6)}T18:30`, 'rec', d(14)),
    later('deandra', 'flamboyant', `${d(8)}T11:00`, 'self', d(16)),
    later('deandra', 'harlecore', `${d(10)}T22:00`, 'self'),
    later('deandra', 'marquee-moon', `${d(9)}T22:01`, 'feed'),
    later('deandra', 'pop2', `${d(9)}T09:00`, 'self'),
    later('deandra', 'fishmonger', `${d(7)}T10:00`, 'self'),
    later('deandra', 'britpop', `${d(5)}T13:00`, 'self'),
    later('deandra', 'stooges', `${d(3)}T08:00`, 'feed'),
    later('deandra', 'bonito', `${d(3)}T07:00`, 'self'),
    later('deandra', 'cc3', `${d(2)}T10:00`, 'self'),
    later('alex', 'beggars', `${d(9)}T10:00`, 'self', d(13)),
    later('alex', 'vu-1969', `${d(10)}T10:00`, 'self', d(15)),
    later('alex', 'wallsocket', `${d(4)}T09:00`, 'feed'),
    later('alex', 'sticky', `${d(8)}T09:00`, 'self'),
    later('alex', 'raw-power', `${d(7)}T09:00`, 'self'),
    later('alex', 'village-green', `${d(6)}T09:00`, 'self'),
    later('alex', 'number-one', `${d(5)}T09:00`, 'self'),
    later('alex', 'strange-days', `${d(3)}T09:00`, 'self'),
    later('alex', 'loaded', `${d(2)}T09:00`, 'self')
  ];

  const hiddenForDeandra = new Set(['la-woman', 'rubber-soul', 'brat']);
  const hiddenForAlex = new Set(['10000-gecs']);
  const revealed = [
    ...alex.filter((l) => !hiddenForDeandra.has(l.albumId)).map((l) => `deandra:${l.id}`),
    ...deandra.filter((l) => !hiddenForAlex.has(l.albumId)).map((l) => `alex:${l.id}`)
  ];

  return {
    version: 1,
    signedIn: true,
    me: 'deandra',
    dataset: 'full',
    clock: DEMO_NOW.full,
    logs,
    comments,
    recs,
    later: laterItems,
    revealed,
    lastSeen: { deandra: `${d(11)}T23:30`, alex: `${d(12)}T08:10` },
    settings: { deandra: defaultSettings(), alex: defaultSettings() }
  };
}

function emptyState(): State {
  return {
    version: 1,
    signedIn: true,
    me: 'deandra',
    dataset: 'empty',
    clock: DEMO_NOW.empty,
    logs: [],
    comments: [],
    recs: [],
    later: [],
    revealed: [],
    lastSeen: { deandra: '2027-01-01T00:00', alex: '2027-01-01T00:00' },
    settings: { deandra: defaultSettings(), alex: defaultSettings() }
  };
}

export function seed(dataset: Dataset): State {
  return dataset === 'full' ? fullState() : emptyState();
}
