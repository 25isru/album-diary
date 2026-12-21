import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { album } from '../data/catalog';
import { fmtShort, parseKey, weekdayShort } from '../data/dates';
import { friendOf, getState, openSheet, pendingRecs, pickForMe, removeFromLater, swapDays, todayKey, toast, undoPoint, useStore, userName } from '../data/store';
import type { LaterItem } from '../data/types';
import { useBreakpoint } from '../data/media';
import { go } from '../router';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { BellButton, Empty, Sk, SkRow } from '../components/ui';
import { UnscheduleButton } from './Today';
import { BADGE_CAL as CAL, BADGE_CAL_X as CAL_X, useDragSwap } from '../components/useDragSwap';
import { pickDay } from '../data/actions';

/** Drop target that opens the day picker. */
const NEW_DAY = '__new-day';


/** Day an album in your list is planned for (today or later), or null. */
function dayOf(albumId: string): string | null {
  const s = getState();
  const d = s.later.find((i) => i.userId === s.me && i.albumId === albumId)?.scheduledFor;
  return d && d >= todayKey() ? d : null;
}

/** Drag handle hint for mouse users; the whole row drags. */
function Grip() {
  return <span className="drag-grip" aria-hidden="true" title="Drag to swap days"><Icon name="grip" size={16} stroke={2.4} /></span>;
}

export function Later() {
  const { state, ui } = useStore();
  const me = state.me;
  const friend = userName(friendOf(me));
  const today = todayKey();
  const bp = useBreakpoint();

  const mine = state.later.filter((i) => i.userId === me);
  const scheduled = mine.filter((i) => i.scheduledFor && i.scheduledFor >= today).sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!));
  const undated = mine.filter((i) => !i.scheduledFor || i.scheduledFor < today).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const picks = pendingRecs(state, me).filter((r) => !mine.some((i) => i.albumId === r.albumId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  // Drag a row onto a scheduled one to swap days. An album with no date takes the day; the other loses it.
  const { drag, onPointerDown } = useDragSwap({
    opensSomething: (to) => to === NEW_DAY,
    canDrop: (from, to) => to === NEW_DAY || !!(dayOf(from) || dayOf(to)),
    badge: (_from, to) => {
      if (to === NEW_DAY) return { text: 'Pick a day', icon: CAL };
      const d = dayOf(to);
      return d ? { text: d === today ? 'Today' : fmtShort(d), icon: CAL } : { text: 'No date', icon: CAL_X };
    },
    onDrop: (from, to) => {
      if (to === NEW_DAY) return pickDay(from);
      const undo = undoPoint();
      const df = dayOf(from);
      const dt = dayOf(to);
      swapDays(from, to);
      const a = album(from).title;
      const b = album(to).title;
      toast(df && dt ? `Swapped ${a} and ${b}` : dt ? `${a} scheduled for ${fmtShort(dt)}` : `${b} scheduled for ${fmtShort(df!)}`, undo);
    }
  });
  const dragProps = (albumId: string) => ({
    'data-drag-id': albumId,
    className: `row-wrap drag-row${drag?.id === albumId ? ' drag-src' : ''}${drag?.over === albumId ? ' drop-over' : ''}`
  });
  const press = (albumId: string) => ({ onPointerDown: onPointerDown(albumId) as (e: ReactPointerEvent<HTMLButtonElement>) => void });

  const origin = (i: LaterItem) => (i.source === 'rec' ? `Recommended by ${friend}` : i.source === 'feed' ? `Saved from ${friend}’s feed` : 'Added by you');

  const pick = () => {
    const r = pickForMe();
    if (r) toast(r.date === today ? `${album(r.albumId).title} is today’s album` : `${album(r.albumId).title} on ${fmtShort(r.date)}`);
  };

  const head = (
    <div className="top-row">
      <h1 className="h page-title">Listen later</h1>
      <div className="row-8">
        <button type="button" className="icon-btn" aria-label="Add an album" onClick={() => go('/search')}><Icon name="plus" size={22} /></button>
        <BellButton />
      </div>
    </div>
  );

  if (!ui.ready) {
    return (
      <main className="page" aria-busy="true" aria-label="Loading your list">
        {head}
        <div className="section"><Sk w={90} h={12} /><div className="list">{[0, 1, 2].map((i) => <SkRow key={i} />)}</div></div>
        <div className="section"><Sk w={110} h={12} /><Sk h={64} r={16} /><div className="list">{[0, 1, 2, 3].map((i) => <SkRow key={i} />)}</div></div>
      </main>
    );
  }

  if (!mine.length && !picks.length) {
    return (
      <main className="page">
        {head}
        <div style={{ marginTop: 16 }}>
          <Empty icon="later" title="Nothing saved yet" text="Albums you save show up here.">
            <div className="row-12" style={{ alignSelf: 'stretch' }}>
              <a href="#/feed" className="btn btn-glass grow">Browse the feed</a>
              <a href="#/search" className="btn btn-primary grow">Add an album</a>
            </div>
          </Empty>
        </div>
      </main>
    );
  }

  const picksSec = picks.length > 0 && (
        <section className="section rise" style={{ '--i': 0 } as CSSProperties} aria-label={`Picks from ${friend}`}>
          <div className="section-head"><span className="caps">Picks from {friend}</span><span className="meta">{picks.length} new</span></div>
          <div className="list">
            {picks.map((r) => {
              const a = album(r.albumId);
              return (
                <button key={r.id} type="button" className="row" onClick={() => openSheet({ kind: 'album', albumId: a.id })} style={{ background: 'rgba(125,166,255,0.06)' }}>
                  <Cover album={a} size={48} />
                  <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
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

  const schedSec = (
      <section className="section rise" style={{ '--i': 1 } as CSSProperties} aria-label="Scheduled">
        <div className="section-head"><span className="caps">Scheduled</span></div>
        {scheduled.length > 0 && (
          <div className="list">
            {scheduled.map((i) => {
              const a = album(i.albumId);
              const d = i.scheduledFor!;
              const isToday = d === today;
              return (
                <div key={i.id} {...dragProps(a.id)}>
                <Grip />
                <button type="button" className="row" {...press(a.id)} onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
                  <span aria-hidden="true" data-day style={{ width: 40, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span className="label" style={{ color: isToday ? 'var(--amber)' : 'var(--faint)' }}>{isToday ? 'Today' : weekdayShort(d)}</span>
                    <span style={{ font: 'var(--head)', color: isToday ? 'var(--amber)' : 'var(--text)' }}>{parseKey(d).getDate()}</span>
                  </span>
                  <Cover album={a} size={48} />
                  <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                    <span className={`meta ellipsis${i.source === 'rec' ? ' blue' : ''}`}>{i.source === 'rec' ? origin(i) : a.artist}</span>
                  </span>
                  <span className="sr-only">{fmtShort(d)}</span>
                </button>
                <UnscheduleButton albumId={a.id} />
                {drag?.over === a.id && <span className="drop-swap" aria-hidden="true"><Icon name="swap" size={18} stroke={2} /></span>}
                </div>
              );
            })}
          </div>
        )}
        {drag ? (
          <div data-drag-id={NEW_DAY} className={`drop-new${drag.over === NEW_DAY ? ' drop-over' : ''}`}>
            <Icon name="plus" size={20} stroke={2} />Pick a day
          </div>
        ) : !scheduled.length && (
          <div className="dash-panel" style={{ padding: '16px', textAlign: 'center' }}>
            <span className="soft">No days planned</span>
          </div>
        )}
      </section>
  );

  const undatedSec = (
      <section className="section rise" style={{ '--i': 2 } as CSSProperties} aria-label="No date yet">
        <div className="section-head"><span className="caps">No date yet</span>{undated.length > 1 && <span className="meta">Newest first</span>}</div>
        {undated.length > 0 && (
          <button type="button" className="panel row" onClick={pick} style={{ minHeight: 64, borderRadius: 16 }}>
            <span className="empty-icon" style={{ width: 40, height: 40, flex: 'none' }}><Icon name="shuffle" size={18} stroke={2} /></span>
            <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 600 }}>Pick for me</span>
              <span className="meta">From {undated.length} album{undated.length === 1 ? '' : 's'}</span>
            </span>
            <Icon name="chevronRight" size={16} stroke={2} style={{ color: 'var(--muted)' }} />
          </button>
        )}
        {undated.length ? (
          <div className="list">
            {undated.map((i) => {
              const a = album(i.albumId);
              return (
                <div key={i.id} {...dragProps(a.id)}>
                <Grip />
                <button type="button" className="row" {...press(a.id)} onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
                  <Cover album={a} size={48} />
                  <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                    <span className="meta ellipsis">{a.artist} · <span className={i.source !== 'self' ? 'blue' : undefined}>{origin(i)}</span></span>
                  </span>
                </button>
                <button type="button" className="row-act" aria-label={`Remove ${a.title} from Listen later`} title="Remove from Listen later"
                  onClick={() => { const undo = undoPoint(); removeFromLater(a.id); toast(`Removed ${a.title}`, undo); }}>
                  <Icon name="trash" size={18} />
                </button>
                {drag?.over === a.id && <span className="drop-swap" aria-hidden="true"><Icon name="swap" size={18} stroke={2} /></span>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="dash-panel" style={{ padding: '16px', textAlign: 'center' }}>
            <span className="soft">Everything has a day</span>
          </div>
        )}
      </section>
  );

  return (
    <main className="page">
      {head}
      {bp === 'desktop' ? (
        <div className="later-desk">
          <div className="flush stack-24">{picksSec}{schedSec}</div>
          <div className="flush stack-24">{undatedSec}</div>
        </div>
      ) : (
        <>{picksSec}{schedSec}{undatedSec}</>
      )}
    </main>
  );
}
