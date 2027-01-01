import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useCat } from '../data/cat';
import { usePref } from '../data/prefs';
import { album } from '../data/albums';
import { daysBetween, fmtLong, fmtShort, fmtTiny, logWhen, relDay, YEAR, YEAR_END, YEAR_START } from '../data/dates';
import { fitBox } from '../data/fit';
import { useSeen } from '../data/front';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import {
  friendJoined, friendOf, hasNoDay, logOn, logsOf, longestStreak, openSheet, pendingRecs, reserveOf, scheduledOn, startDay, todayKey, useData, userName
} from '../data/store';
import { pickDay, removeFromDay } from '../data/actions';
import { AMBER, toneVars } from '../data/tone';
import type { Album, Log } from '../data/types';
import { go } from '../router';
import { Cover } from '../components/Cover';
import { useSplit } from '../components/Edge';
import { Icon, PlayIcon } from '../components/Icon';
import { By, colour, LogBlock, openAlbum, openLog, Opens, Quiet, Rating, viewOf, whenOf, type LogView } from '../components/Log';
import { MoodLine } from '../components/Mood';
import { MonthArrows, monthName, monthOf, useMonthDays } from '../components/Month';
import { Settles } from '../components/moves';
import { Page } from '../components/Page';
import { PlayLink } from '../components/PlayLink';
import { YearPicture } from '../components/Tiny';
import { Title } from '../components/Title';
import { TrackLine } from '../components/Tracks';
import { BellButton, FionaButton, Bone, Empty, MeButton, StarInput, Stars, TalkButton, Words } from '../components/ui';
import { openPick, usePickSoon } from './Pick';

/** What today looks like for you. */
type Day = { kind: 'ask' | 'before' | 'wait' } | { kind: 'done'; log: Log } | { kind: 'planned'; a: Album };

function useToday(): Day {
  const { state, ready } = useData();
  const today = todayKey();
  if (!ready) return { kind: 'wait' };
  const log = logOn(state, state.me, today);
  if (log) return { kind: 'done', log };
  const plan = scheduledOn(state, state.me, today);
  if (plan) return { kind: 'planned', a: album(plan.albumId) };
  return { kind: today < YEAR_START ? 'before' : 'ask' };
}

export function Today() {
  const { state, ready, failed } = useData();
  const { bp, w, h } = useSize();
  const today = todayKey();
  const day = useToday();
  const phone = bp === 'phone';
  const panel = usePanel();
  // Side by side when there's room for two; otherwise one under the other.
  const two = w >= 900;
  const [my, line] = useSplit('today', w, 'How wide your album is', [420, 420]);
  const cat = useCat();
  const color = day.kind === 'done' ? album(day.log.albumId).cover.bg : day.kind === 'planned' ? day.a.cover.bg : AMBER;

  // The longest date there is has to fit next to the buttons.
  const left = w - (cat ? 4 : 3) * 44;
  const date = left > 214 ? fmtLong(today) : left > 162 ? fmtShort(today) : fmtTiny(today);
  const bar = phone && <><span className="today-date">{date}</span><div className="bar-end">{!panel && <>{cat && <FionaButton />}<TalkButton /><BellButton /><MeButton /></>}</div></>;
  if (failed) {
    return (
      <Page bar={bar} barColor={AMBER}>
        <Ask w={w} h={phone ? 0 : 430} short={h < 720} />
        <Empty title="Couldn’t load your logs" top={96}><button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button></Empty>
      </Page>
    );
  }
  if (today > YEAR_END && ready) return <Page bar={bar} barColor={AMBER}><TheEnd w={w} phone={phone} /></Page>;

  // One album makes way for another, or for the question.
  const theirs = logOn(state, friendOf(state.me), today)?.id;
  const settles = <Settles swap what=":scope > section, :scope > article, :scope > .quiet, .halves > :not(.edge)" of={[ready, day.kind, day.kind === 'done' ? day.log.id : day.kind === 'planned' ? day.a.id : '', theirs].join()} />;
  if (phone) {
    return (
      <Page bar={bar} barColor={color} busy={!ready}>
        {day.kind === 'done' ? <Done log={day.log} w={w} /> : day.kind === 'planned' ? <Planned a={day.a} w={w} /> : <Ask w={w} h={0} short={h < 720} before={day.kind === 'before'} wait={!ready} />}
        <Friend w={w} />
        <Calendar cols={7} />
        {settles}
      </Page>
    );
  }

  const W = two ? my : w;
  // As high as when they're the same width: pulling the line only moves the line.
  const H = Math.round(two ? Math.min(720, Math.max(440, Math.min(w * 0.447, h * 0.6))) : 430);
  const mine = day.kind === 'done' ? <Half v={viewOf(state, day.log)} w={W} h={H} stacked={!two} />
    : day.kind === 'planned' ? <HalfPlanned a={day.a} w={W} h={H} stacked={!two} />
    : <Ask w={W} h={H} before={day.kind === 'before'} wait={!ready} stacked={!two} />;
  return (
    <Page busy={!ready} barColor={two ? undefined : color} className={two ? undefined : 'status-pad'}>
      <div className={two ? 'halves' : 'halves one'} style={two ? { '--left': `${my}px` } as CSSProperties : undefined}>{mine}<Friend w={two ? w - my : w} h={two ? H : 156} two={two} />{two && line}</div>
      <Calendar cols={two ? 14 : 7} />
      {settles}
    </Page>
  );
}

// ---------------------------------------------------------------------------
// Nothing picked yet: the search, and what you have saved

const QUESTION = 'What are you listening to today?';

/** `h` is its height side by side; 0 lets it be as tall as it needs. */
function Ask({ w, h, short, before, wait, stacked }: { w: number; h: number; short?: boolean; before?: boolean; wait?: boolean; stacked?: boolean }) {
  const { state } = useData();
  usePickSoon(state);
  const me = state.me;
  const today = todayKey();
  const phone = !h;
  const n = phone ? 5 : Math.round(w / 100);
  const recs = pendingRecs(state, me).map((r) => r.albumId);
  const saved = [...recs, ...state.later
    .filter((i) => i.userId === me && hasNoDay(i, today) && !recs.includes(i.albumId))
    .sort((x, y) => (x.addedAt < y.addedAt ? 1 : -1))
    .map((i) => i.albumId)].slice(0, n);
  // Before the year starts, the album to choose is the first one of the year.
  const first = before && !scheduledOn(state, me, YEAR_START);
  const date = first ? YEAR_START : before ? undefined : today;
  const left = daysBetween(today, YEAR_START);
  const cell = w / n;
  // Already heard, for a day like this. Without anything saved, their covers have the strip.
  const kept = before ? [] : reserveOf(state, me).map((k) => k.albumId);
  const strip = saved.length ? saved : kept;

  const pad = phone ? 16 : 24;
  const room = h - (stacked ? 58 : 44) - 12 - 76 - (strip.length || wait ? 46 + cell : 24) - 8;
  const max = phone ? Math.round(Math.min(56, w * 0.123) * (short ? 0.92 : 1)) : 120;
  const lh = phone ? 0.98 : 0.95;
  const track = phone ? -0.035 : -0.04;
  const size = before
    ? fitBox(`${left}_days`, w - pad * 2, phone ? 90 : room / 2, phone ? Math.round(w * 0.195) : 150, 40, 0.92, -0.045)
    : fitBox(QUESTION, w - pad * 2, phone ? Math.round(max * lh) * 3 : room, max, 34, lh, track);

  return (
    <section className={`ask tone${phone ? '' : ' wide'}`} aria-label="Today" style={{ ...toneVars(AMBER), height: h || undefined }}>
      {!phone && <div className="half-top"><b>{fmtLong(today)}</b></div>}
      <h1 className="title" style={{ fontSize: size, lineHeight: `${Math.round(size * (before ? 0.92 : lh))}px`, letterSpacing: `${before ? -0.045 : track}em` }}>
        {before ? <>{left} {left === 1 ? 'day' : 'days'}<br />to go</> : QUESTION}
      </h1>
      <button type="button" className="field dark" onClick={() => openSheet({ kind: 'log', date, search: true })}>
        <Icon name="search" size={20} stroke={2.1} /><span>{first ? 'Pick your first album' : 'Search any album'}</span>
      </button>
      {strip.length > 0 ? (
        <div className="ask-saved">
          <div className="ask-links">
            {saved.length > 0 && <a href="#/later" className="ask-more">Listen later<Icon name="right" size={phone ? 18 : 20} stroke={2.6} /></a>}
            {saved.length > 1 && <button type="button" className="ask-more" onClick={openPick}>Pick one<Icon name="right" size={phone ? 18 : 20} stroke={2.6} /></button>}
            {kept.length > 0 && <button type="button" className="ask-more" onClick={() => openSheet({ kind: 'log', date })}>Reserve<Icon name="right" size={phone ? 18 : 20} stroke={2.6} /></button>}
          </div>
          <div className="ask-strip">
            {strip.map((id) => <button key={id} type="button" className="flat" aria-label={album(id).title} title={album(id).title} style={{ width: cell }} onClick={() => openSheet({ kind: 'log', albumId: id, date })}><Cover album={album(id)} px={cell} /></button>)}
          </div>
        </div>
      ) : wait ? <div className="ask-saved" aria-hidden="true"><div className="ask-more" /><div className="ask-strip">{Array.from({ length: n }, (_, i) => <i key={i} style={{ width: cell, height: cell }} />)}</div></div> : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Today's album, on a phone

function Head({ a, w, onClick, label }: { a: Album; w: number; onClick: () => void; label: string }) {
  return (
    <Opens className="today-head" label={label} onClick={onClick}>
      <Title text={a.title} as="h1" w={w - 32} h={104} max={48} one={36} min={20} lh={1.04} track={-0.035} />
      <By a={a} year />
    </Opens>
  );
}

function Done({ log, w }: { log: Log; w: number }) {
  const a = album(log.albumId);
  const cover = Math.round(w * 0.55);
  const open = () => openLog(log.id);
  return (
    <section className="today-mine tone" aria-label="Your album today" style={colour(a)}>
      <Head a={a} w={w} onClick={open} label={`Your log of ${a.title}`} />
      <div className="today-row">
        <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} size={cover} slot="today" /></button>
        <div className="today-side">
          <button type="button" className="flat" aria-label="Your log" onClick={open}>
            <Stars rating={log.rating} size={Math.min(25, Math.floor((w - cover - 36) / 5))} />
            {log.review && <p className="said clamp" style={{ WebkitLineClamp: Math.floor((cover - 25 - 18 - (log.favTrack ? 48 : 0) - (log.mood.length ? 42 : 0)) / 23) }}>{log.review}</p>}
          </button>
          <div className="to-end"><MoodLine log={log} a={a} />{log.favTrack && <TrackLine albumId={a.id} name={log.favTrack} />}</div>
        </div>
      </div>
    </section>
  );
}

/** Play it, choose another, give it another day, or take it off. */
function DayActions({ a, size }: { a: Album; size: number }) {
  const today = todayKey();
  const row = (icon: 'again' | 'today' | 'x', text: string, run: () => void) => <button type="button" className="today-act" onClick={run}><span><Icon name={icon} size={size} stroke={2.2} /></span>{text}</button>;
  return (
    <div className="today-acts">
      <PlayLink a={a} className="today-act"><span><PlayIcon size={16} /></span>Play</PlayLink>
      {row('again', 'Change', () => openSheet({ kind: 'log', date: today }))}
      {row('today', 'Move', () => pickDay(a.id))}
      {row('x', 'Remove', () => removeFromDay(a.id))}
    </div>
  );
}

/** Tapping a star opens the log with that rating, for a review and a favourite track before it's saved. */
const RateIt = ({ a, size, className }: { a: Album; size: number; className?: string }) => (
  <StarInput value={0} size={size} className={className} label={`Rate ${a.title}`} onChange={(v) => openSheet({ kind: 'log', albumId: a.id, date: todayKey(), rating: v })} />
);

function Planned({ a, w }: { a: Album; w: number }) {
  const cover = Math.round(w * 0.55);
  return (
    <section className="today-mine tone" aria-label="Your album today" style={colour(a)}>
      <Head a={a} w={w} onClick={() => openAlbum(a.id)} label={`${a.title}, the album`} />
      <div className="today-row">
        <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} size={cover} slot="today" /></button>
        <DayActions a={a} size={21} />
      </div>
      <div className="today-rate"><RateIt a={a} size={Math.min(66, Math.floor((w - 28) / 5.2))} className="spread" /></div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Today's albums on tablets and computers: a half each

/** Its cover in the corner, as large as the room under the title. */
const halfCover = (w: number, h: number, stacked: boolean) => Math.floor(stacked ? h - 176 : Math.min(h - 192, w * 0.576));

/** `ground`: another colour than its own. */
function HalfFrame({ a, log, w, h, stacked, label, top, onHead, onCover, slot, ground, children }: {
  a: Album; log?: Log; w: number; h: number; stacked: boolean; label: string; top: ReactNode; onHead: () => void; onCover: () => void; slot: string; ground?: string; children: ReactNode;
}) {
  const cover = halfCover(w, h, stacked);
  const max = Math.round(Math.min(72, stacked ? 60 : h * 0.104));
  const ref = useRef<HTMLElement>(null);
  useSeen(ref, log);
  return (
    <section ref={ref} className={`half tone${stacked ? ' stacked' : ''}`} aria-label={label} style={{ ...toneVars(ground ?? a.cover.bg), height: h }}>
      <div className="half-top">{top}</div>
      <Opens className="half-head" label={a.title} onClick={onHead}>
        <Title text={a.title} as="h2" w={w - 48} h={max * 1.12} max={max} one={Math.round(max * 0.62)} min={18} lh={1.02} track={-0.035} />
        <By a={a} year />
      </Opens>
      <div className="half-row" style={{ height: cover }}>
        <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={onCover}><Cover album={a} size={cover} slot={slot} /></button>
        <div className="half-side">{children}</div>
      </div>
    </section>
  );
}

/** `last`: it's from another day, and there's none for today yet. In grey, so it only gets a colour once there is. */
function Half({ v, w, h, stacked = false, last }: { v: LogView; w: number; h: number; stacked?: boolean; last?: boolean }) {
  const { log, a } = v;
  const cover = halfCover(w, h, stacked);
  const side = w - cover - 42;
  const stars = Math.min(32, Math.floor((side - 12) / 5));
  const long = log.review.length * 9.6 * 27 / side > cover - 120;
  const [size, line] = long ? [17, 24] : [19, 27];
  const slot = v.mine ? 'today' : 'friend';
  const today = todayKey();
  const when = last ? (today < YEAR_START ? '' : 'hasn’t logged yet') : whenOf(v, timeOf(log));
  const day = relDay(log.date, today);
  return (
    <HalfFrame a={a} log={log} w={w} h={h} stacked={stacked} label={v.mine ? 'Your album today' : last ? `${v.who}’s last album` : `${v.who}’s album today`} slot={slot} ground={last ? GREY : undefined}
      top={stacked && v.mine ? <b>{fmtLong(log.date)}</b> : <><b>{v.who}</b> <span className="soft">{when}</span></>} onHead={() => openLog(log.id)} onCover={() => openAlbum(a.id)}>
      {last && <b className="half-day">{day[0].toUpperCase() + day.slice(1)}</b>}
      <Rating v={v} size={stars} text={17} />
      {!v.hidden && log.review && <button type="button" className="flat" tabIndex={-1} onClick={() => openLog(log.id)}><p className="said clamp" style={{ fontSize: size, lineHeight: `${line}px`, WebkitLineClamp: Math.floor((cover - stars - 30 - (last ? 32 : 0) - (log.favTrack ? 52 : 0) - (log.mood.length ? 48 : 0)) / line) }}>{log.review}</p></button>}
      {!v.hidden && (log.favTrack || log.mood.length > 0) && <div className="to-end"><MoodLine log={log} a={a} size={17} />{log.favTrack && <TrackLine albumId={a.id} name={log.favTrack} size={17} />}</div>}
    </HalfFrame>
  );
}

function HalfPlanned({ a, w, h, stacked }: { a: Album; w: number; h: number; stacked: boolean }) {
  const side = w - halfCover(w, h, stacked) - 42;
  return (
    <HalfFrame a={a} w={w} h={h} stacked={stacked} label="Your album today" top={<b>{fmtLong(todayKey())}</b>} slot="today" onHead={() => openAlbum(a.id)} onCover={() => openAlbum(a.id)}>
      <RateIt a={a} size={Math.min(stacked ? 52 : 38, Math.floor((side - 24) / 5))} />
      <div className="to-end"><DayActions a={a} size={22} /></div>
    </HalfFrame>
  );
}

// ---------------------------------------------------------------------------
// Your friend

const timeOf = (log: Log) => (log.createdAt.slice(0, 10) === log.date ? log.createdAt.slice(11, 16) : logWhen(log.createdAt, log.date, todayKey()));

/** The ground of `.quiet-big`. */
const GREY = '#1f1f22';

/** Their day: an album once they've logged one. Until then a quiet line, or side by side with yours, their last one. */
function Friend({ w, h = 0, two = false }: { w: number; h?: number; two?: boolean }) {
  const { state, ready } = useData();
  const [copied, setCopied] = useState(false);
  const f = friendOf(state.me);
  const today = todayKey();
  const log = logOn(state, f, today);
  if (!ready) {
    return two
      ? <div className="half bones" aria-hidden="true" style={{ height: h }}><div className="bone-lines"><Bone on w={90} h={14} /><Bone on w={Math.min(420, w * 0.7)} h={46} /><Bone on w={150} h={16} /></div><Bone on w={h - 192} h={h - 192} /></div>
      : <div className="block bones" aria-hidden="true"><Bone on w={h || 132} h={h || 132} /><div className="bone-lines"><Bone on w={40} h={12} /><Bone on w={180} h={22} /><Bone on w={90} h={14} /></div></div>;
  }
  if (log) {
    if (two) return <Half key={log.id} v={viewOf(state, log)} w={w} h={h} />;
    return <LogBlock key={log.id} log={log} slot="friend" when={timeOf(log)} w={w} cover={h || undefined} title={h ? 32 : 24} acts={false} />;
  }
  const last = two && logsOf(state, f).filter((l) => l.date < today).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  if (last) return <Half key={last.id} v={viewOf(state, last)} w={w} h={h} last />;
  const name = userName(f);
  const joined = friendJoined();
  const text = !joined ? 'hasn’t joined yet' : today < YEAR_START ? 'has joined' : 'hasn’t logged yet';
  const copy = () => void navigator.clipboard?.writeText(window.location.origin).then(() => setCopied(true), () => {});
  const link = !joined && <button type="button" className="text-btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>;
  return <Quiet who={joined ? name : 'Your friend'} text={text} big={h ? { h, size: two ? Math.min(56, w * 0.093) : 34 } : undefined}>{link}</Quiet>;
}

// ---------------------------------------------------------------------------
// The month

export function Calendar({ cols }: { cols: number }) {
  const { state } = useData();
  const { w } = useSize();
  const me = state.me;
  const friend = friendOf(me);
  const today = todayKey();
  const [showFriend, setShowFriend] = usePref('todayFriend');
  const [left, setMonth] = usePref('todayMonth');
  const fresh = today < YEAR_START && !state.logs.length; // nothing to look back on yet: January is what matters
  const isMe = !showFriend || fresh;
  const who = isMe ? me : friend;
  const current = monthOf(today);
  const min = fresh ? monthOf(YEAR_START) : Math.min(current, monthOf(startDay(state, who)));
  const max = Math.max(current, monthOf(YEAR_END));
  const month = Math.min(max, Math.max(min, left || current));

  const { days, dragging } = useMonthDays({ month, who, cols, px: cols > 7 ? 90 : 60 });

  return (
    <section className={`month${cols > 7 ? ' wide' : ''}`} aria-label={`${monthName(month)}, ${isMe ? 'your' : `${userName(who)}’s`} albums`}>
      <div className="month-bar">
        {dragging ? <h2 className="h-24" aria-live="polite">{dragging}</h2> : (
          <>
            <a href="#/year" className="month-name" aria-label={`${monthName(month)}, see the year`}><h2 className="h-24">{monthName(month, w < 360 || (w < 480 && Math.floor(month / 12) !== YEAR))}</h2></a>
            <MonthArrows month={month} min={min} max={max} onChange={(m) => setMonth(m === current ? 0 : m)} />
            {!fresh && <Words label="Whose calendar" value={isMe ? 'me' : 'friend'} onChange={(v) => setShowFriend(v === 'friend')} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friend) }]} />}
          </>
        )}
      </div>
      {days}
    </section>
  );
}

// ---------------------------------------------------------------------------
// After New Year's Eve

function TheEnd({ w, phone }: { w: number; phone: boolean }) {
  const { state } = useData();
  const me = state.me;
  const logs = logsOf(state, me).filter((l) => l.date <= YEAR_END && l.date >= YEAR_START);
  const pad = phone ? 16 : 24;
  const avg = logs.length ? (logs.reduce((n, l) => n + l.rating, 0) / logs.length).toFixed(1) : '0';
  const best = logs.filter((l) => l.rating === 5).sort((x, y) => (x.date < y.date ? 1 : -1));
  const n = phone ? 4 : Math.floor((w - 40) / 116);
  const figures: [string | number, string][] = [[logs.length, 'albums'], [longestStreak(state, me), 'longest streak'], [avg, 'average']];
  const max = phone ? 76 : 120;
  return (
    <>
      <section className="ask the-end tone" style={toneVars(AMBER)}>
        <Title text={`That was ${YEAR}`} as="h1" w={w - pad * 2} h={max * 2} max={max} min={40} lh={0.92} track={-0.045} />
        <div className="figures">{figures.map(([v, t]) => <div key={t}><b>{v}</b><span>{t}</span></div>)}</div>
      </section>
      <a href="#/year" className="flat" aria-label="Your year, day by day"><YearPicture who={me} w={w} /></a>
      <div style={{ padding: `16px ${pad}px 0`, display: 'flex' }}><button type="button" className="btn grow" onClick={() => go('/stats')}>See your year</button></div>
      {best.length > 0 && (
        <>
          <h2 className="h-24 head">Your five stars</h2>
          <div className="covers" style={{ '--n': n } as React.CSSProperties}>{best.map((l) => <button key={l.id} type="button" className="flat" aria-label={album(l.albumId).title} onClick={() => openAlbum(l.albumId)}><Cover album={album(l.albumId)} px={108} slot={`end-${l.id}`} /></button>)}</div>
        </>
      )}
    </>
  );
}
