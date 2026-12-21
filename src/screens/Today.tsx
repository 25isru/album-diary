import type { CSSProperties, ReactNode } from 'react';
import { usePref } from '../data/prefs';
import { album, serviceLinks } from '../data/catalog';
import { dayOfYear, fmtLong, fmtMedium, fmtShort, monthDays, mondayOffset, MONTHS, parseKey, weekdayShort } from '../data/dates';
import { useBreakpoint, useMedia } from '../data/media';
import {
  friendOf, getState, isHidden, isLate, logOn, logsOf, openSheet, pendingRecs, reveal, schedule, scheduledOn, streak, swapDays, swapLogDates, todayKey, toast,
  undoPoint, useStore, userName
} from '../data/store';
import { BADGE_CAL, useDragSwap } from '../components/useDragSwap';
import type { Album, Log, UserId } from '../data/types';
import { go } from '../router';
import { morphFrom } from '../vt';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { TrackChip } from '../components/Tracks';
import { Avatar, BellButton, RatingTag, Sk, Stars } from '../components/ui';

const BLUE = '#7DA6FF';
type Wide = 'tablet' | 'desktop' | null;

export function Today() {
  const { state, ui } = useStore();
  const bp = useBreakpoint();
  const me = state.me;
  const today = todayKey();
  const s = streak(state, me, today);
  const wide: Wide = bp === 'phone' ? null : bp;
  // Landscape tablets have room for the desktop grid.
  const roomy = useMedia('(min-width: 960px)');

  const head = (
    <div className="top-row">
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="caps">{fmtMedium(today)}</span>
        <h1 className="h page-title" style={{ whiteSpace: 'nowrap' }}>
          Day {dayOfYear(today)} <span className="muted" style={{ font: '500 15px Inter, system-ui, sans-serif', letterSpacing: 0 }}>of 365</span>
        </h1>
      </div>
      <div className="row-8">
        {!ui.ready ? <Sk w={128} h={44} r={22} /> : s > 0 && (
          <span className="pill" aria-label={`${s}-day streak`}>
            <Icon name="flame" size={18} style={{ color: '#FFB547' }} />{s}-day streak
          </span>
        )}
        <BellButton />
      </div>
    </div>
  );

  const hero = !ui.ready ? <HeroSkeleton wide={!!wide} /> : <Hero wide={wide} />;

  if (bp === 'desktop' || roomy) {
    return (
      <main className="page">
        {head}
        <div className="today-desk flush">
          {hero}
          <Calendar key={me} />
        </div>
        <div className="today-row flush">
          <FriendToday />
          <UpNext />
          <Picks />
        </div>
        <Recent wide />
      </main>
    );
  }

  if (bp === 'tablet') {
    return (
      <main className="page">
        {head}
        <div className="flush stack-24" style={{ marginTop: 24 }}>
          {hero}
          <div className="pair flush">
            <FriendToday />
            <UpNext />
          </div>
          <Calendar key={me} />
          <Picks />
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      {head}
      {hero}
      <Calendar key={me} />
    </main>
  );
}

// ---------------------------------------------------------------------------
// Hero: what to do today. Nothing picked → choose; album lined up → log it; logged → your take.

function Hero({ wide }: { wide: Wide }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const myLog = logOn(state, me, today);
  const sched = scheduledOn(state, me, today);

  if (myLog) {
    const a = album(myLog.albumId);
    return (
      <HeroCard a={a} label="Today’s album" wide={wide} morph={myLog.id} onOpen={() => { morphFrom(myLog.id, 'hero'); go(`/post/${myLog.id}`); }}>
        <div className="panel rv" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="row-8"><Stars rating={myLog.rating} /><span className="h">{myLog.rating.toFixed(1)}</span></div>
          {myLog.review && <p className="soft clamp-3">{myLog.review}</p>}
          {myLog.favTrack && <TrackChip albumId={a.id} name={myLog.favTrack} />}
        </div>
        <div className="row-12 hero-btns">
          <button type="button" className="btn btn-glass grow" onClick={() => openSheet({ kind: 'log', editId: myLog.id })}>
            <Icon name="edit" size={16} stroke={2} />Edit
          </button>
          <ServiceButton a={a} i={0} wide={!!wide} />
        </div>
      </HeroCard>
    );
  }

  if (sched) {
    const a = album(sched.albumId);
    const change = () => {
      const undo = undoPoint();
      schedule(a.id, null);
      toast(`${a.title} unscheduled`, undo);
    };
    return (
      <HeroCard a={a} label="Today’s album" wide={wide} onOpen={() => openSheet({ kind: 'album', albumId: a.id })}
        corner={<button type="button" className="ghost" onClick={change}>Change</button>}>
        <div className="row-12 hero-btns">
          <button type="button" className="btn btn-primary grow" onClick={() => openSheet({ kind: 'log', albumId: a.id, date: today })}>Log it</button>
          <ServiceButton a={a} i={0} wide={!!wide} />
          {wide && <ServiceButton a={a} i={1} wide />}
        </div>
      </HeroCard>
    );
  }

  return <PickCard wide={wide} />;
}

function PickCard({ wide }: { wide: Wide }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const friend = userName(friendOf(me));
  const n = wide === 'desktop' ? 5 : wide ? 4 : 3;
  const recs = pendingRecs(state, me);
  const tiles: { a: Album; sub: string; blue: boolean }[] = [
    ...recs.map((r) => ({ a: album(r.albumId), sub: `${friend}’s pick`, blue: true })),
    ...state.later
      .filter((i) => i.userId === me && !i.scheduledFor && !recs.some((r) => r.albumId === i.albumId))
      .sort((x, y) => (x.addedAt < y.addedAt ? 1 : -1))
      .map((i) => ({ a: album(i.albumId), sub: album(i.albumId).artist, blue: false }))
  ].slice(0, n);

  return (
    <div className="glow-wrap rise" style={{ marginTop: 16 }}>
      <div className="glow" style={{ left: 40, right: 40, background: 'linear-gradient(135deg, #FFB547, #7DA6FF)', opacity: 0.2, filter: 'blur(40px)' }} />
      <section className="card" aria-label="Today’s album">
        <div className="card-in" style={{ gap: 16, padding: wide ? 24 : 16 }}>
          <h2 className={`h${wide ? ' h-xl' : ''}`}>What are you listening to today?</h2>
          <button type="button" className="search-btn" onClick={() => openSheet({ kind: 'log', date: today, search: true })}>
            <Icon name="search" size={20} />Search any album
          </button>
          {tiles.length > 0 && (
            <div className="tiles" style={{ '--n': n } as CSSProperties}>
              {tiles.map(({ a, sub, blue }, i) => (
                <button key={a.id} type="button" className="tile rise" style={{ '--i': i + 1 } as CSSProperties} onClick={() => openSheet({ kind: 'log', albumId: a.id, date: today })}>
                  <span className="tile-art"><Cover album={a} size={0} radius={12} /></span>
                  <span className="ellipsis" style={{ fontWeight: 600, fontSize: 14, lineHeight: '20px' }}>{a.title}</span>
                  <span className={`meta ellipsis${blue ? ' blue' : ''}`}>{sub}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function HeroCard({ a, label, children, wide, onOpen, corner, morph }: {
  a: Album; label: string; children: ReactNode; wide: Wide; onOpen: () => void; corner?: ReactNode; morph?: string;
}) {
  const size = wide === 'desktop' ? 176 : wide ? 144 : 96;
  const cover = <Cover album={a} size={size} radius={wide ? 16 : 12} glow morph={morph} slot="hero" />;
  const text = (
    <>
      <span className="caps">{label}</span>
      <span className={`h${wide ? ' h-xl' : ''}`}>{a.title}</span>
      <span className="soft">{a.artist} · {a.year}{wide ? ` · ${a.genre}` : ''}</span>
    </>
  );
  return (
    <div className="glow-wrap rise" style={{ marginTop: 16 }}>
      <div className="glow" style={{ background: `linear-gradient(135deg, ${a.cover.bg} 10%, ${a.cover.fg} 90%)` }} />
      <section className="card" aria-label="Today’s album">
        <div className="card-tint" style={{ background: `radial-gradient(110% 70% at 0% 0%, ${a.cover.bg}, rgba(0,0,0,0) 70%)` }} />
        {wide ? (
          <div className="card-in hero-wide">
            <button type="button" className="album-link" onClick={onOpen} aria-label={`${a.title} by ${a.artist}`}>{cover}</button>
            <div className="stack-4 grow hero-text">
              <div className="stack-4" style={{ paddingRight: corner ? 88 : 0 }}>{text}</div>
              <div className="stack-12" style={{ marginTop: 16 }}>{children}</div>
            </div>
          </div>
        ) : (
          <div className="card-in">
            <button type="button" className="album-link" onClick={onOpen}>
              {cover}
              <span className="stack-4" style={{ minWidth: 0, paddingRight: corner ? 72 : 0 }}>{text}</span>
            </button>
            {children}
          </div>
        )}
        {corner && <div className="hero-corner">{corner}</div>}
      </section>
    </div>
  );
}

function ServiceButton({ a, i, wide }: { a: Album; i: number; wide: boolean }) {
  const s = serviceLinks(a)[i];
  return (
    <a href={s.href} target="_blank" rel="noreferrer" className={`btn btn-glass grow${i > 0 ? ' svc-2' : ''}`}>
      {wide ? s.name : `Open in ${s.name}`}<Icon name="external" size={16} stroke={2} />
    </a>
  );
}

function HeroSkeleton({ wide }: { wide: boolean }) {
  const c = wide ? 144 : 96;
  return (
    <div className="card" aria-hidden="true" style={{ marginTop: 16 }}>
      <div className="card-in" style={{ padding: wide ? 24 : 16 }}>
        <div className="row-12" style={{ gap: 16 }}>
          <Sk w={c} h={c} r={12} />
          <div className="grow stack-8"><Sk w="55%" h={12} /><Sk w="85%" h={24} /><Sk w="65%" h={14} /></div>
        </div>
        {!wide && <div className="row-12"><Sk w="50%" h={48} r={24} style={{ flex: 1 }} /><Sk w="50%" h={48} r={24} style={{ flex: 1 }} /></div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cards that only show on tablet and desktop.

function CardHead({ title, link, avatar }: { title: string; link?: { href: string; text: string }; avatar?: ReactNode }) {
  return (
    <div className="top-row" style={{ minHeight: 32 }}>
      <div className="row-8">{avatar}<h2 className="card-title">{title}</h2></div>
      {link && <a href={link.href} className="ghost link-sm">{link.text}<Icon name="chevronRight" size={16} stroke={2} /></a>}
    </div>
  );
}

const listRow: CSSProperties = { minHeight: 56, padding: '4px 8px', margin: '0 -8px', width: 'calc(100% + 16px)', borderRadius: 12 };

function FriendToday() {
  const { state, ui } = useStore();
  const me = state.me;
  const f = friendOf(me);
  const log = logOn(state, f, todayKey());
  const a = log ? album(log.albumId) : null;
  return (
    <section className="card rise" style={{ '--i': 1 } as CSSProperties} aria-label={`${userName(f)} today`}>
      <div className="card-in">
        <div className="row-8" style={{ minHeight: 32 }}>
          <Avatar user={f} me={me} size={24} />
          <h2 className="card-title">{userName(f)} today</h2>
          {log && <span className="meta" style={{ marginLeft: 'auto' }}>{log.createdAt.slice(11, 16)}</span>}
        </div>
        {!ui.ready ? <Sk h={56} r={12} /> : log && a ? (
          <>
            <button type="button" className="album-link" style={{ gap: 12 }} onClick={() => { morphFrom(log.id, 'friend'); go(`/post/${log.id}`); }}>
              <Cover album={a} size={56} morph={log.id} slot="friend" />
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="meta ellipsis">{a.artist} · {a.year}</span>
              </span>
            </button>
            {isHidden(state, log, me) ? (
              <button type="button" className="reveal" onClick={() => reveal(log.id)} aria-label={`Reveal ${userName(f)}’s rating`} style={{ height: 52 }}>
                <span aria-hidden="true" className="row-8" style={{ gap: 4 }}>
                  <Icon name="star" size={18} style={{ color: '#FFB547' }} />
                  <span style={{ fontWeight: 700 }}>?.?</span>
                </span>
                <span className="grow" />
                <span className="go" aria-hidden="true" style={{ height: 36 }}><Icon name="eye" size={16} stroke={2} />Reveal</span>
              </button>
            ) : (
              <div className="row-8 rv" style={{ minHeight: 52 }}><Stars rating={log.rating} color={BLUE} /><span style={{ fontWeight: 700 }}>{log.rating.toFixed(1)}</span></div>
            )}
          </>
        ) : (
          <p className="soft">Nothing logged yet.</p>
        )}
      </div>
    </section>
  );
}

function UpNext({ max = 3 }: { max?: number }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const items = state.later
    .filter((i) => i.userId === me && i.scheduledFor && i.scheduledFor > today)
    .sort((x, y) => x.scheduledFor!.localeCompare(y.scheduledFor!))
    .slice(0, max);
  return (
    <section className="card rise" style={{ '--i': 2 } as CSSProperties} aria-label="Up next">
      <div className="card-in" style={{ gap: 4 }}>
        <CardHead title="Up next" link={{ href: '#/later', text: 'Listen later' }} />
        {items.length ? items.map((i) => {
          const a = album(i.albumId);
          return (
            <div key={i.id} className="row-wrap" style={{ margin: '0 -8px' }}>
            <button type="button" className="row" style={{ ...listRow, margin: 0, width: '100%' }} onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
              <span aria-hidden="true" style={{ width: 32, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span className="meta">{weekdayShort(i.scheduledFor!)}</span>
                <span style={{ fontWeight: 700 }}>{parseKey(i.scheduledFor!).getDate()}</span>
              </span>
              <Cover album={a} size={44} />
              <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className={`meta ellipsis${i.source === 'rec' ? ' blue' : ''}`}>{i.source === 'rec' ? `Picked by ${userName(friendOf(me))}` : a.artist}</span>
              </span>
              <span className="sr-only">{fmtShort(i.scheduledFor!)}</span>
            </button>
            <UnscheduleButton albumId={a.id} />
            </div>
          );
        }) : <p className="soft" style={{ padding: '8px 0' }}>Nothing planned.</p>}
      </div>
    </section>
  );
}

export function UnscheduleButton({ albumId }: { albumId: string }) {
  const a = album(albumId);
  return (
    <button type="button" className="row-act" aria-label={`Unschedule ${a.title}`} title="Unschedule"
      onClick={() => {
        const undo = undoPoint();
        schedule(albumId, null);
        toast(`${a.title} unscheduled`, undo);
      }}>
      <Icon name="x" size={18} stroke={2} />
    </button>
  );
}

function Recent({ wide = false }: { wide?: boolean }) {
  const { state } = useStore();
  const me = state.me;
  const logs = [...state.logs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, wide ? 6 : 5);
  if (!logs.length) return null;
  // Wide: newest first down the left column, then the right.
  const rows = wide ? { gridTemplateRows: `repeat(${Math.ceil(logs.length / 2)}, auto)` } : undefined;
  return (
    <section className="card rise" style={{ '--i': 3, marginTop: wide ? 24 : undefined } as CSSProperties} aria-label="Recent">
      <div className="card-in" style={{ gap: 4 }}>
        <CardHead title="Recent" link={{ href: '#/feed', text: 'Feed' }} />
        <div className={wide ? 'recent-cols' : 'stack-4'} style={rows}>
          {logs.map((l) => <RecentRow key={l.id} log={l} me={me} />)}
        </div>
      </div>
    </section>
  );
}

function RecentRow({ log, me }: { log: Log; me: UserId }) {
  const { state } = useStore();
  const a = album(log.albumId);
  const hidden = isHidden(state, log, me);
  const when = isLate(log) ? `for ${fmtShort(log.date)}` : fmtShort(log.date);
  return (
    <button type="button" className="row" style={{ ...listRow, minHeight: 60 }} onClick={() => { morphFrom(log.id, 'recent'); go(`/post/${log.id}`); }}>
      <Avatar user={log.userId} me={me} size={24} />
      <Cover album={a} size={44} morph={log.id} slot="recent" />
      <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
        <span className="meta ellipsis">{a.artist} · {when}</span>
      </span>
      <RatingTag rating={log.rating} color={log.userId === me ? '#FFB547' : BLUE} hidden={hidden} />
    </button>
  );
}

export function Picks() {
  const { state } = useStore();
  const me = state.me;
  const f = friendOf(me);
  const recs = pendingRecs(state, me);
  if (!recs.length) return null;
  return (
    <section className="card rise" style={{ '--i': 2 } as CSSProperties} aria-label={`Picks from ${userName(f)}`}>
      <div className="card-in" style={{ gap: 4 }}>
        <CardHead title={`Picks from ${userName(f)}`} avatar={<Avatar user={f} me={me} size={24} />} />
        {recs.map((r) => {
          const a = album(r.albumId);
          return (
            <button key={r.id} type="button" className="row" style={{ ...listRow, minHeight: 64 }} onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
              <Cover album={a} size={48} />
              <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="meta ellipsis">{r.note ? `“${r.note}”` : a.artist}</span>
              </span>
              <Icon name="chevronRight" size={16} stroke={2} style={{ color: 'var(--muted)', flex: 'none' }} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function Calendar() {
  const { state, ui } = useStore();
  const me = state.me;
  const friend = friendOf(me);
  const [showFriend, setShowFriend] = usePref('todayFriend');
  const who: UserId = showFriend ? friend : me;
  const setWho = (u: UserId) => setShowFriend(u !== me);
  const today = todayKey();
  const d = parseKey(today);
  const y = d.getFullYear();
  const m = d.getMonth();
  const days = monthDays(y, m);
  const logged = logsOf(state, who).filter((l) => l.date.slice(0, 7) === today.slice(0, 7)).length;
  const isMe = who === me;

  // Your calendar: drag a logged day onto another past day (or today) to swap them;
  // drag a planned album onto another future day to move it.
  const { drag, onPointerDown } = useDragSwap({
    slots: true,
    occupied: (key) => {
      const s = getState();
      return !!(logOn(s, s.me, key) || (key > todayKey() && scheduledOn(s, s.me, key)));
    },
    canDrop: (from, to) => {
      const t = todayKey();
      if (from <= t) return to <= t;
      const s = getState();
      return to > t || (to === t && !logOn(s, s.me, t));
    },
    badge: (_from, to) => ({ text: to === todayKey() ? 'Today' : fmtShort(to), icon: BADGE_CAL }),
    onDrop: (from, to) => {
      const s = getState();
      const t = todayKey();
      const undo = undoPoint();
      const when = to === t ? 'today' : fmtShort(to);
      if (from <= t) {
        const moved = logOn(s, s.me, from)!;
        const other = logOn(s, s.me, to);
        swapLogDates(from, to);
        toast(other ? `Swapped ${fmtShort(from)} and ${fmtShort(to)}` : `${album(moved.albumId).title} moved to ${when}`, undo);
      } else {
        const moved = scheduledOn(s, s.me, from)!;
        const other = to > t ? scheduledOn(s, s.me, to) : undefined;
        if (other) swapDays(moved.albumId, other.albumId);
        else schedule(moved.albumId, to);
        toast(other ? `Swapped ${fmtShort(from)} and ${fmtShort(to)}` : `${album(moved.albumId).title} moved to ${when}`, undo);
      }
    }
  });
  /** Props that make a day a drop target (and, with `grab`, draggable) on your own calendar. */
  const dnd = (key: string, cls: string, grab = false) => isMe ? {
    'data-drag-id': key,
    className: `${cls} drag-cell${drag?.id === key ? ' drag-src' : ''}${drag?.over === key ? ' drop-over' : ''}`,
    ...(grab ? { onPointerDown: onPointerDown(key) } : {})
  } : { className: cls };

  return (
    <section className="card rise" aria-label={`${MONTHS[m]}, ${isMe ? 'your' : `${userName(who)}’s`} calendar`} style={{ marginTop: 24, '--i': 2 } as CSSProperties}>
      <div className="card-in" style={{ gap: 8 }}>
        <div className="top-row" style={{ minHeight: 28 }}>
          <p className="row-8" style={{ alignItems: 'baseline', whiteSpace: 'nowrap' }}>
            <span className="h">{MONTHS[m]}</span>
            {ui.ready && <span className="meta">{logged ? `${logged} logged` : 'Nothing yet'}</span>}
          </p>
          <div className="seg small" role="group" aria-label="Whose calendar">
            <button type="button" className="me" aria-pressed={isMe} onClick={() => setWho(me)}>You</button>
            <button type="button" className="friend" aria-pressed={!isMe} onClick={() => setWho(friend)}>{userName(friend)}</button>
          </div>
        </div>
        <div className="cal-grid" aria-hidden="true" style={{ fontSize: 12, lineHeight: '16px', fontWeight: 600, color: 'var(--faint)', textAlign: 'center' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i}>{x}</span>)}
        </div>
        <div className="cal-grid cal-swap" key={who}>
          {Array.from({ length: mondayOffset(y, m) }, (_, i) => <span key={`b${i}`} className="cal-cell blank" />)}
          {days.map((key) => {
            const label = fmtLong(key);
            const num = Number(key.slice(8));
            if (!ui.ready) return <span key={key} className="cal-cell sk" />;
            const log = logOn(state, who, key);
            if (log) {
              const a = album(log.albumId);
              return (
                <button key={key} type="button" {...dnd(key, 'cal-cell', true)} aria-label={`${label}: ${a.title}`} onClick={() => { morphFrom(log.id, 'cal'); go(`/post/${log.id}`); }}>
                  <Cover album={a} size={0} morph={log.id} slot="cal" />
                </button>
              );
            }
            if (key === today && isMe) {
              const s = scheduledOn(state, me, key);
              return (
                <button key={key} type="button" {...dnd(key, 'cal-cell today')} aria-label={`Today, ${label}: log an album`}
                  onClick={() => openSheet({ kind: 'log', albumId: s?.albumId, date: key })}>{num}</button>
              );
            }
            if (key < today) {
              return isMe
                ? (
                  <button key={key} type="button" {...dnd(key, 'cal-cell missed')} aria-label={`${label}, missed: fill in`} onClick={() => openSheet({ kind: 'log', date: key })}>
                    <Icon name="plus" size={16} stroke={2} />
                  </button>
                )
                : <span key={key} className="cal-cell" aria-label={`${label}, nothing logged`} />;
            }
            const sched = scheduledOn(state, who, key);
            if (sched) {
              const a = album(sched.albumId);
              return (
                <button key={key} type="button" {...dnd(key, 'cal-cell', isMe)} aria-label={`${label}, scheduled: ${a.title}`} onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
                  <Cover album={a} size={0} opacity={0.4} />
                </button>
              );
            }
            return <span key={key} {...dnd(key, 'cal-cell')} />;
          })}
        </div>
      </div>
    </section>
  );
}
