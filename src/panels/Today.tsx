import { album } from '../data/albums';
import { fmtLong, fmtShort, logWhen, YEAR_END, YEAR_START } from '../data/dates';
import { usePanel } from '../data/inPanel';
import { usePane } from '../data/shape';
import { friendJoined, friendOf, hasNoDay, logOn, openSheet, pendingRecs, reserveOf, scheduledOn, todayKey, useData, userName } from '../data/store';
import { AMBER, toneVars } from '../data/tone';
import type { Log } from '../data/types';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { viewOf } from '../components/Log';
import { Pane, Shut } from '../components/Pane';
import { Title } from '../components/Title';
import { StarInput } from '../components/ui';
import { usePickSoon } from '../screens/Pick';
import { Calendar, Today } from '../screens/Today';
import { Tile } from './Tile';

const QUESTION = 'What are you listening to today?';
const at = (l: Log) => (l.createdAt.slice(0, 10) === l.date ? l.createdAt.slice(11, 16) : logWhen(l.createdAt, l.date, todayKey()));

/** Yours and hers, next to each other or one above the other, both whole. In a square the month is under them. */
export function TodayPane() {
  const { ready, failed } = useData();
  const { w, h, shape } = usePane();
  const today = todayKey();
  const plain = shape === 'tall' || shape === 'large';
  return plain || !ready || failed || today < YEAR_START || today > YEAR_END ? <Today /> : <Two shape={shape} w={w} h={h} />;
}

function Two({ shape, w, h }: { shape: 'strip' | 'rail' | 'low' | 'small'; w: number; h: number }) {
  const { state } = useData();
  const many = !!usePanel()?.many;
  const today = todayKey();
  const me = state.me;
  const friend = friendOf(me);
  const mine = logOn(state, me, today);
  const plan = mine ? undefined : scheduledOn(state, me, today);
  const theirs = logOn(state, friend, today);
  const row = shape === 'low' || shape === 'strip';
  const all = row ? w : h;
  const shut = shape === 'strip' || shape === 'rail';
  // What there's more to do with, or to see, gets more of the room.
  const share = mine || plan ? (theirs ? 0.5 : shut ? 0.62 : 0.66) : theirs ? (row ? 0.5 : 0.56) : 0.64;
  const first = Math.round(!mine && !plan && theirs && shape === 'low' ? Math.max(w * 0.42, Math.min(w * 0.5, w - h - 214)) : !mine && !plan && !row ? Math.max(Math.min(all - 96, 168), all * share) : all * share);
  const [W1, H1, W2, H2] = row ? [first, h, w - first, h] : [w, first, w, h - first];
  const x = many && !shut;
  const date = fmtLong(today);

  const yours = mine ? <Tile key={mine.id} a={album(mine.albumId)} v={viewOf(state, mine)} top={at(mine)} w={W1} h={H1} x={x && !row} slot="today" part="me" />
    : plan ? <Tile key={plan.id} a={album(plan.albumId)} top={shut ? 'Today' : date} short={fmtShort(today)} w={W1} h={H1} x={x && !row} slot="today" part="me"
      end={<StarInput value={0} size={Math.max(14, Math.min(shape === 'strip' ? 24 : 44, (W1 - (W1 - H1 >= 150 ? H1 : 0)) / 6.6))} label={`Rate ${album(plan.albumId).title}`} onChange={(v) => openSheet({ kind: 'log', albumId: plan.albumId, date: today, rating: v })} />} />
    : <Ask w={W1} h={H1} x={x && !row} />;
  const name = userName(friend);
  const quiet = <b>{friendJoined() ? name : 'Your friend'}</b>;
  const hers = theirs ? <Tile key={theirs.id} a={album(theirs.albumId)} v={viewOf(state, theirs)} top={at(theirs)} w={W2} h={H2} x={x && row} slot="friend" part="them" />
    : <section className="tl-none" aria-label={name} style={{ width: W2, height: H2 }}>{quiet}<span>{friendJoined() ? 'hasn’t logged yet' : 'hasn’t joined yet'}</span></section>;
  const both = <div className={`tl-two${row ? '' : ' down'}`} style={{ width: w, height: h }}>{yours}{hers}</div>;
  if (shut) return <Shut label="Today" shape={shape}>{both}</Shut>;
  const corner = row ? (theirs ? album(theirs.albumId).cover.bg : undefined) : mine ? album(mine.albumId).cover.bg : plan ? album(plan.albumId).cover.bg : AMBER;
  return <Pane label="Today" shape={shape} xOn={corner}>{row ? both : <div className="downward" data-scroll="">{both}<Calendar cols={7} /></div>}</Pane>;
}

/** Nothing yet: the question, the search, and what you have saved if there's room for it. */
function Ask({ w, h, x }: { w: number; h: number; x: boolean }) {
  const { state } = useData();
  usePickSoon(state);
  const today = todayKey();
  const ask = () => openSheet({ kind: 'log', date: today, search: true });
  const recs = pendingRecs(state, state.me).map((r) => r.albumId);
  const saved = [...recs, ...state.later.filter((i) => i.userId === state.me && hasNoDay(i, today) && !recs.includes(i.albumId)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1)).map((i) => i.albumId)];
  const strip = saved.length ? saved : reserveOf(state, state.me).map((k) => k.albumId);
  /** What you have saved, `n` next to each other and right up to the edges. */
  const covers = (n: number, rows = 1) => <div className="ask-strip" style={{ flexWrap: 'wrap' }}>{strip.slice(0, n * rows).map((id) => <button key={id} type="button" className="flat" aria-label={album(id).title} title={album(id).title} style={{ width: w / n }} onClick={() => openSheet({ kind: 'log', albumId: id, date: today })}><Cover album={album(id)} px={w / n} /></button>)}</div>;
  if (h < 150 || w < 200) {
    const rail = w < 200;
    const rows = rail ? Math.min(Math.floor((h - 210) / (w / 2)), Math.floor(strip.length / 2)) : 0;
    return (
      <section className="tl-ask shut tone" aria-label="Today" style={{ ...toneVars(AMBER), width: w, height: h }}>
        <button type="button" className="flat" style={{ padding: rail ? '14px 10px' : '0 18px' }} onClick={ask}>{rail && <Icon name="search" size={24} stroke={2.3} />}<Title text={QUESTION} w={w - (rail ? 20 : 78)} h={rail ? h - 70 - Math.max(0, rows) * (w / 2) : 64} max={rail ? 23 : 32} min={14} lh={1.05} />{!rail && <Icon name="search" size={24} stroke={2.3} />}</button>
        {rows > 0 && covers(2, rows)}
      </section>
    );
  }
  const pad = w < 300 ? 16 : 20;
  const W = w - pad * 2;
  const fixed = 14 + 22 + 6 + 12 + 46 + 14;
  // As many whole covers as fit under it, at least as large as you can tell them apart.
  const left = h - fixed - 62;
  const n = left >= 48 && strip.length ? Math.max(3, Math.ceil(w / Math.min(104, left))) : 0;
  const cell = n ? w / n : 0;
  return (
    <section className="tl-ask tone" aria-label="Today" style={{ ...toneVars(AMBER), width: w, height: h }}>
      <div style={{ padding: `14px ${pad}px 0` }}>
        <b className="tl-date">{W - (x ? 36 : 0) > 210 ? fmtLong(today) : fmtShort(today)}</b>
        <Title as="h1" text={QUESTION} w={W} h={h - fixed - cell} max={56} min={18} lh={1} track={-0.035} />
        <button type="button" className="field dark" onClick={ask}><Icon name="search" size={19} stroke={2.1} /><span>Search any album</span></button>
      </div>
      {n > 0 && covers(n)}
    </section>
  );
}
