import { useMemo, useState, type CSSProperties, type PointerEvent } from 'react';
import { album, shortTitle } from '../data/albums';
import { dayName, holdLog, logKept, pickDay, removeFromDay, removeKept, toggleLater } from '../data/actions';
import { addDays, fmtDay, fmtLong, parseKey, weekdayShort, YEAR_END } from '../data/dates';
import { usePanel } from '../data/inPanel';
import { useMedia, useSize } from '../data/media';
import { usePref } from '../data/prefs';
import {
  friendJoined, friendOf, getState, hasNoDay, openSheet, passRec, pendingRecs, removeFromLater, RESERVE, RESERVED, reserveOf, reserving, schedule, setSkipped, skipped, swapDayItems, todayKey, toast, undoPoint, useData, userName
} from '../data/store';
import type { Album, Log, Rec } from '../data/types';
import { AlbumResults, Field, useAlbumSearch } from '../components/AlbumPicker';
import { CoverGrid, CoverSize, fiveGrid, starsUnder, useCoverGrid } from '../components/Covers';
import { Cover } from '../components/Cover';
import { useSplit } from '../components/Edge';
import { Icon } from '../components/Icon';
import { LaterBones, PickBlock, Picks, WhoseLater } from '../components/LaterParts';
import { By, openAlbum, openLog, Opens } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { Empty, IconButton, Stars } from '../components/ui';
import { Settles } from '../components/moves';
import { useDragSwap } from '../components/useDragSwap';
import { useGrow } from '../components/useGrow';
import { addAlbums } from '../sheets/Sheets';
import { LaterRow, lowShape } from '../panels/Later';
import { openPick, usePickSoon } from './Pick';
import { TheirLater } from './TheirLater';

// Places for the drag: `d:<day>`, `a:<album>` in the grid, `r:<album>` in the reserve, `p:<album>` your friend picked, `none` and
// `reserve`, those two as a whole, and `any`, the plus that opens the calendar.
const NONE = 'none';
const ANY = 'any';
const dayIn = (place: string) => (place.startsWith('d:') ? place.slice(2) : null);
const plannedOn = (day: string) => {
  const s = getState();
  return s.later.find((i) => i.userId === s.me && i.scheduledFor === day)?.albumId;
};

const keptIn = (place: string) => {
  const s = getState();
  return place.startsWith('r:') ? reserveOf(s, s.me).find((k) => k.albumId === place.slice(2)) : undefined;
};

/** The days to show: from tomorrow (or today, if today has an album) to the next free one after the last that has one. */
function daysAhead(planned: Set<string>, today: string, week: boolean): string[] {
  const last = [...planned].sort().at(-1);
  const end = week ? addDays(today, 7) : today;
  const out: string[] = [];
  let free = 0; // in a row
  let day = planned.has(today) ? today : addDays(today, 1);
  for (; day <= YEAR_END; day = addDays(day, 1)) {
    const past = (!last || day > last) && day > end;
    if (past && !week) {
      out.push(day);
      break;
    }
    if (past) break;
    free = planned.has(day) ? 0 : free + 1;
    // A long gap shows as its first days only.
    if (free <= 3 || day <= end) out.push(day);
  }
  return out;
}

export function Later() {
  const [theirs] = usePref('laterFriend');
  return theirs && friendJoined() ? <TheirLater /> : <MyLater />;
}

function MyLater() {
  const { state, ready } = useData();
  usePickSoon(state);
  const { bp, w, h } = useSize();
  const inPanel = usePanel();
  const low = inPanel && lowShape(w, h);
  const mouse = useMedia('(any-hover: hover)');
  const [editing, setEditing] = useState(false);
  const search = useAlbumSearch();
  const me = state.me;
  const today = todayKey();
  const wide = bp === 'desktop';
  const pad = bp === 'phone' ? 16 : wide ? 28 : 24;

  const mine = useMemo(() => state.later.filter((i) => i.userId === me), [state.later, me]);
  const planned = new Map(mine.filter((i) => i.scheduledFor && i.scheduledFor >= today).map((i) => [i.scheduledFor!, i.albumId]));
  // Rated ahead of its day, like one from the reserve. Today's is on Today.
  const ahead = useMemo(() => new Map<string, Log>(state.logs.filter((l) => l.userId === me && l.date > today).map((l) => [l.date, l])), [state.logs, me, today]);
  const kept = reserveOf(state, me);
  // An album whose day went by without a log is back among the ones without a day.
  const undated = mine.filter((i) => hasNoDay(i, today)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const picks = pendingRecs(state, me).filter((r) => !mine.some((i) => i.albumId === r.albumId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const days = daysAhead(new Set([...planned.keys(), ...ahead.keys()]), today, wide || !!low).filter((d) => planned.has(d) || ahead.has(d) || !skipped(state).includes(d));

  const [left, line] = useSplit('later', w, 'How wide the days are');
  const half = wide ? w - left : w;
  const grid = useCoverGrid(bp, half, 103);
  const { count, end } = useGrow(undated.length, grid.n * 8, grid.n * 6);

  // Hold an album and drop it on a day, or a planned one on another day or back among the ones without. Whatever was on
  // that day takes the place the first one had.
  const { drag, onPointerDown } = useDragSwap({
    from: (id) => {
      const day = [...planned].find(([, x]) => x === id)?.[0];
      return day ? `d:${day}` : kept.some((x) => x.albumId === id) ? `r:${id}` : undated.some((x) => x.albumId === id) ? `a:${id}` : `p:${id}`;
    },
    // One that's rated has a day or is in reserve. What goes in reserve you've heard: without a rating yet, it asks for that first.
    canDrop: (from, to) => {
      const rated = from.startsWith('r:') || ahead.has(dayIn(from) ?? '');
      if (to === ANY) return true;
      if (to === NONE) return !rated && !from.startsWith('a:');
      if (to === RESERVE) return !from.startsWith('r:') && reserving(today) && kept.length < RESERVED;
      if (to.startsWith('r:')) return rated && from.startsWith('d:');
      return !!dayIn(to) && (from.startsWith('d:') || rated || !ahead.has(dayIn(to)!));
    },
    onDrop: (from, to) => {
      const undo = undoPoint();
      const day = dayIn(to);
      const was = dayIn(from);
      const id = was ? plannedOn(was)! : from.slice(2);
      const k = keptIn(from);
      const moved = was ? ahead.get(was) : undefined;
      if (to === ANY) {
        if (k || moved) {
          openSheet({ kind: 'date', title: 'Which day?', mode: 'future', albumId: (k ?? moved)!.albumId, selected: was ?? undefined, onPick: (key) => {
            const back = undoPoint();
            if (k) return logKept(k, key);
            swapDayItems(was!, key);
            toast(`Moved to ${fmtDay(key)}`, back);
          } });
        } else pickDay(id);
        return { mine: ANY };
      }
      if (to === RESERVE && !moved) {
        openSheet({ kind: 'log', albumId: id, date: RESERVE });
        return { mine: 'log' };
      }
      // Rated, for a day to come: it goes in reserve, or changes places with one that's there.
      const [log, out] = to === RESERVE ? [moved, undefined] : to.startsWith('r:') ? [moved, keptIn(to)] : k ? [ahead.get(day!), k] : [];
      if (log) {
        holdLog(log, out);
        toast(out ? `Swapped with ${fmtDay(log.date)}` : 'In reserve', undo);
        return k ? { mine: to, theirs: `r:${log.albumId}` } : { mine: `r:${log.albumId}`, theirs: out && from };
      }
      if (k && day) {
        const other = plannedOn(day);
        logKept(k, day);
        return { mine: to, theirs: other && `a:${other}` };
      }
      if (!day) {
        if (was) removeFromDay(id);
        else toggleLater(id);
        return { mine: `a:${id}` };
      }
      const other = plannedOn(day) ?? ahead.get(day)?.albumId;
      if (was) swapDayItems(was, day);
      else schedule(id, day);
      toast(was && other ? `Swapped ${fmtDay(was)} and ${fmtDay(day)}` : moved ? `Moved to ${fmtDay(day)}` : `Saved for ${dayName(day)}`, undo);
      return { mine: to, theirs: other && (was ? from : `a:${other}`) };
    }
  });
  const over = drag?.over ?? null;
  const overDay = over ? dayIn(over) : null;
  const press = (place: string) => (editing ? undefined : onPointerDown(place));

  const out = (a: Album) => {
    const undo = undoPoint();
    removeFromLater(a.id);
    toast(`Removed ${shortTitle(a.title)}`, undo);
  };

  const skip = (day: string) => {
    const was = skipped(state);
    setSkipped([...was, day]);
    toast(`Removed ${fmtDay(day)}`, () => setSkipped(was));
  };

  const title = drag ? (overDay ? fmtLong(overDay) : over === NONE ? 'No day' : over === RESERVE || over?.startsWith('r:') ? 'Reserve' : over === ANY ? 'Pick a day' : 'Listen later') : 'Listen later';
  const some = planned.size + ahead.size + undated.length + kept.length > 0;
  if (low) {
    const loose = (place: string, id: string) => ({ key: place, a: album(id), place, label: `${album(id).title}, ${album(id).artist}`, press: press(place) });
    return <LaterRow shape={low} src={drag?.id} over={over} groups={[
      { title: 'Coming up', spots: days.map((d) => {
        const log = ahead.get(d);
        const id = log?.albumId ?? planned.get(d);
        return { key: d, day: d, place: `d:${d}`, a: id ? album(id) : undefined, label: `${fmtLong(d)}, ${id ? album(id).title : 'pick an album'}`, press: id ? press(`d:${d}`) : undefined, open: () => (log ? openLog(log.id) : id ? openAlbum(id) : openSheet({ kind: 'log', date: d })) };
      }) },
      { id: RESERVE, title: 'Reserve', spots: kept.map((k) => ({ ...loose(`r:${k.albumId}`, k.albumId), open: () => openSheet({ kind: 'log', albumId: k.albumId }) })) },
      { id: NONE, title: 'No day yet', spots: [...picks.map((r) => ({ ...loose(`p:${r.albumId}`, r.albumId), open: () => openAlbum(r.albumId) })), ...undated.slice(0, 60).map((i) => ({ ...loose(`a:${i.albumId}`, i.albumId), open: () => openAlbum(i.albumId) }))],
        end: undated.length + picks.length > 1 && <button type="button" className="text-btn amber-text" onClick={openPick}>Pick one</button> }
    ]} />;
  }
  const bar = (
    <TitleBar title={title}>
      {editing && some ? <button type="button" className="text-btn" onClick={() => setEditing(false)}>Done</button>
        : wide ? <><Field value={search.q} onChange={search.setQ} placeholder="Add an album" className="in-bar" /><WhoseLater /></>
          : <><IconButton icon="search" label="Add an album" onClick={addAlbums} /><WhoseLater /></>}
    </TitleBar>
  );

  if (wide && search.q.trim()) {
    return <Page bar={bar}><div className="two-cols" onKeyDown={(e) => e.key === 'Escape' && search.setQ('')}><AlbumResults search={search} big artists onPick={(a) => openAlbum(a.id)} /></div></Page>;
  }
  if (!ready) return <Page bar={bar} busy label="Loading your list"><LaterBones pad={pad} grid={grid} /></Page>;
  if (!some && !picks.length) {
    return <Page bar={bar}><Empty title="Nothing saved yet" top={bp === 'phone' ? 210 : 260}>{!wide && <button type="button" className="btn" onClick={addAlbums}>Find an album</button>}</Empty></Page>;
  }

  const coming = (
    <section aria-label="Coming up">
      <div className="sec" style={{ paddingInline: pad }}><h2 className="h-24">Coming up</h2>{(!wide || !mouse) && some && !editing && !drag && <button type="button" className="text-btn" onClick={() => setEditing(true)}>Edit</button>}</div>
      {days.map((d) => {
        const log = ahead.get(d);
        const id = log?.albumId ?? planned.get(d);
        const a = id ? album(id) : null;
        const place = `d:${d}`;
        const on = over === place;
        const day = <span className={`day-box${on ? ' on' : d === today ? ' today' : ''}`}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></span>;
        return (
          <div key={d} className={`day-row${drag?.id === place ? ' src' : ''}${on ? ' over' : ''}`} data-drag-id={place} style={{ paddingInline: pad }}>
            {a ? (
              <>
                <Opens className="day-main" label={`${fmtLong(d)}, ${a.title}`} onPointerDown={press(place)} onClick={() => (log ? openLog(log.id) : openAlbum(a.id))}>
                  {day}<Cover album={a} size={56} slot="later" /><span className="row-text"><span className="ellipsis">{a.title}</span><By a={a} className="sub" /></span>
                  {log && <Stars rating={log.rating} size={14} />}
                </Opens>
                {!log && (editing || (mouse && !drag)) && <IconButton icon="x" size={20} label={`Take ${a.title} off ${dayName(d)}`} className={`off${editing ? '' : ' on-hover'}`} onClick={() => removeFromDay(a.id)} />}
              </>
            ) : (
              <>
                <button type="button" className="flat day-main" aria-label={`${fmtLong(d)}, pick an album`} onClick={() => openSheet({ kind: 'log', date: d })}>
                  {day}{on ? <span className="drop-here">Drop here</span> : <span className="day-plus"><Icon name="plus" size={22} stroke={2.2} /></span>}
                </button>
                {(editing || (mouse && !drag)) && <IconButton icon="x" size={20} label={`Remove ${fmtDay(d)}`} className={`off${editing ? '' : ' on-hover'}`} onClick={() => skip(d)} />}
              </>
            )}
          </div>
        );
      })}
      {!days.length && <p className="no-days" style={{ paddingInline: pad }}>Nothing planned</p>}
    </section>
  );

  const spot = fiveGrid(bp, half).cell;
  const five = starsUnder(spot, wide ? 15 : 14);
  const reserve = (reserving(today) || kept.length > 0) && (
    <section aria-label="Reserve" data-drag-id={RESERVE} className={`reserve${over === RESERVE ? ' over' : ''}`}>
      <div className="sec" style={{ paddingInline: pad }}><h2 className="h-24">Reserve</h2></div>
      <div className="covers five" style={{ '--n': RESERVED, gap: grid.gap, padding: `0 ${pad}px` } as CSSProperties}>
        {kept.map((k) => {
          const a = album(k.albumId);
          const place = `r:${a.id}`;
          return (
            <div key={k.id} data-drag-id={place} className={`later-cell${drag?.id === place ? ' src' : ''}${over === place ? ' over' : ''}`}>
              <button type="button" className="flat" aria-label={`${a.title}, ${a.artist}`} title={`${a.title}\n${a.artist}`} onPointerDown={press(place)} onClick={() => !editing && openSheet({ kind: 'log', albumId: a.id })}><Cover album={a} px={Math.max(90, spot)} slot="kept" /><Stars rating={k.rating} size={five} /></button>
              {(editing || (mouse && !drag)) && <button type="button" className={`x-box${editing ? '' : ' on-hover'}`} aria-label={`Remove ${a.title}`} title="Remove" onClick={() => removeKept(k)}><span><Icon name="x" size={18} stroke={2.6} /></span></button>}
            </div>
          );
        })}
        {reserving(today) && Array.from({ length: RESERVED - kept.length }, (_, i) => <button key={i} type="button" className="flat add-tile" aria-label="Put an album in reserve" onClick={() => openSheet({ kind: 'log', date: RESERVE })}><Icon name="plus" size={22} stroke={2.2} /></button>)}
      </div>
    </section>
  );

  const waiting = (
    <section aria-label="No day yet" data-drag-id={NONE} className={`waiting${over === NONE ? ' over' : ''}`}>
      <div className="sec" style={{ paddingInline: pad }}><h2 className="h-24">No day yet</h2>{bp !== 'phone' && undated.length > 1 && <CoverSize />}{undated.length + picks.length > 1 && !editing && !drag && <button type="button" className="text-btn amber-text" onClick={openPick}>Pick one</button>}</div>
      <CoverGrid grid={grid}>
        {undated.slice(0, count).map((i) => {
          const a = album(i.albumId);
          const place = `a:${a.id}`;
          return (
            <div key={i.id} data-drag-id={place} className={`later-cell${drag?.id === place ? ' src' : ''}`}>
              <button type="button" className="flat" aria-label={`${a.title}, ${a.artist}`} title={`${a.title}\n${a.artist}`} onPointerDown={press(place)} onClick={() => !editing && openAlbum(a.id)}><Cover album={a} px={grid.cell} slot="later" /></button>
              {(editing || (mouse && !drag)) && <button type="button" className={`x-box${editing ? '' : ' on-hover'}`} aria-label={`Remove ${a.title}`} title="Remove" onClick={() => out(a)}><span><Icon name="x" size={18} stroke={2.6} /></span></button>}
            </div>
          );
        })}
        {!undated.length && <button type="button" className="flat add-tile" aria-label="Add an album" onClick={() => (wide ? document.querySelector<HTMLInputElement>('.in-bar input')?.focus() : addAlbums())}><Icon name="plus" size={24} stroke={2.2} /></button>}
      </CoverGrid>
      {end && <div ref={end} />}
    </section>
  );

  return (
    <Page bar={bar} className={wide ? 'later wide' : 'later'} left={left}>
      <Picks recs={picks} w={w} left={wide ? left : 0}>{(r, width) => <Pick key={r.id} rec={r} w={width} big={bp !== 'phone'} src={drag?.id === `p:${r.albumId}`} onPointerDown={press(`p:${r.albumId}`)} />}</Picks>
      {wide ? <div className="later-cols">{coming}<div className="later-side">{reserve}{waiting}</div>{line}</div> : <>{coming}{reserve}{waiting}</>}
      <Settles what=".sec, .day-row, .no-days, .later-cell, .add-tile, .pick-block" of={[...picks.map((r) => r.id), ...days.map((d) => `${d} ${ahead.get(d)?.id ?? planned.get(d)}`), ...kept.map((k) => k.id), ...undated.map((i) => i.id)].join()} />
      {drag && <div className={`any-day${over === ANY ? ' over' : ''}`} data-drag-id={ANY} data-drag-dock=""><Icon name="plus" size={26} stroke={2.4} />Pick a day</div>}
    </Page>
  );
}

/** Something your friend picked for you, to save, log or pass on. */
function Pick({ rec, w, big, src, onPointerDown }: { rec: Rec; w: number; big: boolean; src: boolean; onPointerDown?: (e: PointerEvent<HTMLElement>) => void }) {
  const { state } = useData();
  const a = album(rec.albumId);
  const friend = userName(friendOf(state.me));
  const pass = () => {
    const undo = undoPoint();
    passRec(a.id);
    toast(`Passed on ${shortTitle(a.title)}`, undo);
  };
  return <PickBlock rec={rec} who={friend} label={`${friend} picked ${a.title}`} w={w} big={big} place={`p:${a.id}`} src={src} onPointerDown={onPointerDown} end={<IconButton icon="x" size={20} label={`Pass on ${a.title}`} onClick={pass} />} />;
}
