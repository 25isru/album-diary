import type { CSSProperties } from 'react';
import { usePref } from '../data/prefs';
import { album } from '../data/catalog';
import { addDays, parseKey, weekdayShort } from '../data/dates';
import { useBreakpoint } from '../data/media';
import { friendOf, isHidden, logOn, openSheet, todayKey, useStore, userName } from '../data/store';
import type { UserId } from '../data/types';
import { go } from '../router';
import { morphFrom } from '../vt';
import { Cover } from '../components/Cover';
import { PostCard } from '../components/PostCard';
import { Avatar, BellButton, Empty, RatingTag, Sk } from '../components/ui';
import { Picks } from './Today';

export function Feed() {
  const { state, ui } = useStore();
  const bp = useBreakpoint();
  const me = state.me;
  const friend = friendOf(me);
  const [filter, setFilter] = usePref('feedFilter');

  const logs = state.logs
    .filter((l) => filter === 'both' || (filter === 'me' ? l.userId === me : l.userId === friend))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const seg = (
    <div className={`seg${bp === 'phone' ? '' : ' inline'}`} role="group" aria-label="Show" style={bp === 'phone' ? { marginTop: 12 } : undefined}>
      <button type="button" aria-pressed={filter === 'both'} onClick={() => setFilter('both')}>Both</button>
      <button type="button" aria-pressed={filter === 'friend'} onClick={() => setFilter('friend')}>{userName(friend)}</button>
      <button type="button" aria-pressed={filter === 'me'} onClick={() => setFilter('me')}>You</button>
    </div>
  );

  const posts = !ui.ready ? (
    [0, 1].map((i) => <PostSkeleton key={i} />)
  ) : logs.length === 0 ? (
    <div style={{ marginTop: 16 }}>
      <Empty icon="feed" title={filter === 'both' ? 'Nothing here yet' : filter === 'me' ? 'You haven’t logged anything' : `${userName(friend)} hasn’t logged anything`}
        text={filter === 'both' ? `When you or ${userName(friend)} log an album, it shows up here.` : undefined}>
        {filter !== 'friend' && <button type="button" className="btn btn-primary" onClick={() => openSheet({ kind: 'log' })}>Log today’s album</button>}
      </Empty>
    </div>
  ) : (
    logs.map((l, i) => <PostCard key={`${filter}-${l.id}`} log={l} index={i} />)
  );

  if (bp === 'phone') {
    return (
      <>
        <main className="page" style={{ paddingTop: 'calc(var(--safe-top) + 128px)', gap: 16 }}>{posts}</main>
        <header className="frost-header">
          <div className="top-row">
            <h1 className="h">Feed</h1>
            <BellButton />
          </div>
          {seg}
        </header>
      </>
    );
  }

  const title = <div className="top-row"><h1 className="h page-title">Feed</h1>{seg}</div>;
  return (
    <>
      <main className="page" style={{ paddingTop: 'calc(var(--safe-top) + 72px)' }}>
        {bp === 'desktop' ? (
          <div className="feed-cols">
            <div className="stack-0" style={{ gap: 16 }}>{posts}</div>
            {ui.ready && (
              <aside className="feed-rail flush" aria-label="On the side">
                <Week />
                <Picks />
                <BothLogged />
              </aside>
            )}
          </div>
        ) : (
          <div className="stack-0" style={{ gap: 16 }}>{posts}</div>
        )}
      </main>
      <header className="frost-header">
        {bp === 'desktop' ? <div className="feed-cols"><div>{title}</div><div /></div> : title}
      </header>
    </>
  );
}

/** The last seven days for both of you, side by side. */
function Week() {
  const { state } = useStore();
  const me = state.me;
  const f = friendOf(me);
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const cells = (u: UserId) => days.map((k) => {
    const log = logOn(state, u, k);
    const label = `${u === me ? 'You' : userName(f)}, ${weekdayShort(k)} ${parseKey(k).getDate()}`;
    if (log) {
      const a = album(log.albumId);
      return (
        <button key={`${u}${k}`} type="button" className="cal-cell" aria-label={`${label}: ${a.title}`} onClick={() => { morphFrom(log.id, 'week'); go(`/post/${log.id}`); }}>
          <Cover album={a} size={0} morph={log.id} slot="week" />
        </button>
      );
    }
    if (u === me && k === today) {
      return <button key={`${u}${k}`} type="button" className="cal-cell today" aria-label={`${label}: log an album`} onClick={() => openSheet({ kind: 'log', date: k })}>{parseKey(k).getDate()}</button>;
    }
    return <span key={`${u}${k}`} className="cal-cell" aria-label={`${label}: nothing`} />;
  });
  return (
    <section className="card rise" style={{ '--i': 1 } as CSSProperties} aria-label="Last 7 days">
      <div className="card-in">
        <h2 className="card-title">Last 7 days</h2>
        <div className="week">
          <span />
          {days.map((k) => <span key={k} className={`week-d${k === today ? ' now' : ''}`} aria-hidden="true">{weekdayShort(k).slice(0, 1)}</span>)}
          <Avatar user={me} me={me} size={24} />
          {cells(me)}
          <Avatar user={f} me={me} size={24} />
          {cells(f)}
        </div>
      </div>
    </section>
  );
}

/** Albums you've both logged, with both ratings (theirs stays hidden until revealed). */
function BothLogged() {
  const { state } = useStore();
  const me = state.me;
  const f = friendOf(me);
  const rows = state.logs
    .filter((l) => l.userId === me)
    .map((m) => ({ m, t: state.logs.find((t) => t.userId === f && t.albumId === m.albumId) }))
    .filter((x) => !!x.t)
    .sort((x, y) => (x.m.createdAt < y.m.createdAt ? 1 : -1))
    .slice(0, 4);
  if (!rows.length) return null;
  return (
    <section className="card rise" style={{ '--i': 3 } as CSSProperties} aria-label="You both logged">
      <div className="card-in" style={{ gap: 4 }}>
        <div className="top-row" style={{ minHeight: 32 }}><h2 className="card-title">You both logged</h2></div>
        {rows.map(({ m, t }) => {
          const a = album(m.albumId);
          const hidden = isHidden(state, t!, me);
          return (
            <button key={m.id} type="button" className="row" style={{ minHeight: 60, padding: '4px 8px', margin: '0 -8px', width: 'calc(100% + 16px)', borderRadius: 12 }}
              onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
              <Cover album={a} size={44} />
              <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="meta ellipsis">{a.artist}</span>
              </span>
              <span className="stack-4" style={{ gap: 2, flex: 'none' }}>
                <RatingTag rating={m.rating} />
                <RatingTag rating={t!.rating} color="#7DA6FF" hidden={hidden} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PostSkeleton() {
  return (
    <div className="card" aria-hidden="true">
      <div className="card-in">
        <div className="row-8"><Sk w={32} h={32} r={16} /><Sk w={120} h={14} /></div>
        <div className="row-12" style={{ gap: 16 }}>
          <Sk w={88} h={88} r={12} />
          <div className="grow stack-8"><Sk w="80%" h={24} /><Sk w="60%" h={14} /><Sk w="35%" h={10} /></div>
        </div>
        <Sk h={60} r={16} />
        <Sk w={140} h={44} r={22} />
      </div>
    </div>
  );
}
