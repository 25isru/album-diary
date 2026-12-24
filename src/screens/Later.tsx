import { useMemo, useState, type CSSProperties } from 'react';
import { album, shortTitle } from '../data/albums';
import { dayName, pickDay, removeFromDay } from '../data/actions';
import { addDays, daysBetween, fmtDay, fmtLong, parseKey, relDay, weekdayShort, YEAR_END } from '../data/dates';
import { useMedia, useSize } from '../data/media';
import { friendOf, getState, hasNoDay, openSheet, passRec, pendingRecs, removeFromLater, schedule, setSkipped, skipped, swapDayItems, todayKey, toast, undoPoint, useData, userName } from '../data/store';
import type { Album, Rec } from '../data/types';
import { AlbumResults, Field, useAlbumSearch } from '../components/AlbumPicker';
import { coverGrid } from '../components/Covers';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { By, colour, openAlbum, Opens } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { Title } from '../components/Title';
import { Bone, Empty, IconButton } from '../components/ui';
import { useDragSwap } from '../components/useDragSwap';
import { useGrow } from '../components/useGrow';
import { addAlbums } from '../sheets/Sheets';

// Places for the drag: `d:<day>`, `a:<album>` in the grid, `none`, the grid itself, and `any`, the plus that opens the calendar.
const NONE = 'none';
const ANY = 'any';
const dayIn = (place: string) => (place.startsWith('d:') ? place.slice(2) : null);
const plannedOn = (day: string) => {
  const s = getState();
  return s.later.find((i) => i.userId === s.me && i.scheduledFor === day)?.albumId;
};

/** The days to show: from tomorrow (or today, if today has an album) to the next free one after the last that's planned. */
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
  const { state, ready } = useData();
  const { bp, w } = useSize();
  const mouse = useMedia('(hover: hover)');
  const [editing, setEditing] = useState(false);
  const search = useAlbumSearch();
  const me = state.me;
  const today = todayKey();
  const wide = bp === 'desktop';
  const pad = bp === 'phone' ? 16 : wide ? 28 : 24;

  const mine = useMemo(() => state.later.filter((i) => i.userId === me), [state.later, me]);
  const planned = new Map(mine.filter((i) => i.scheduledFor && i.scheduledFor >= today).map((i) => [i.scheduledFor!, i.albumId]));
  const logged = useMemo(() => new Set(state.logs.filter((l) => l.userId === me).map((l) => l.date)), [state.logs, me]);
  // An album whose day went by without a log is back among the ones without a day.
  const undated = mine.filter((i) => hasNoDay(i, today)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const picks = pendingRecs(state, me).filter((r) => !mine.some((i) => i.albumId === r.albumId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const days = daysAhead(new Set(planned.keys()), today, wide).filter((d) => planned.has(d) || !(logged.has(d) || skipped(state).includes(d)));

  const half = wide ? Math.floor(w / 2) : w;
  const grid = coverGrid(bp, half, 103);
  const { count, end } = useGrow(undated.length, grid.n * 8, grid.n * 6);

  // Hold an album and drop it on a day, or a planned one on another day or back among the ones without. Whatever was on
  // that day takes the place the first one had.
  const { drag, onPointerDown } = useDragSwap({
    canDrop: (from, to) => (to === NONE ? from.startsWith('d:') : to === ANY || !!dayIn(to)),
    onDrop: (from, to) => {
      const undo = undoPoint();
      const day = dayIn(to);
      const was = dayIn(from);
      const id = was ? plannedOn(was)! : from.slice(2);
      if (to === ANY) {
        pickDay(id);
        return { mine: ANY };
      }
      if (!day) {
        removeFromDay(id);
        return { mine: `a:${id}` };
      }
      const other = plannedOn(day);
      if (was) swapDayItems(was, day);
      else schedule(id, day);
      toast(was && other ? `Swapped ${fmtDay(was)} and ${fmtDay(day)}` : `Saved for ${dayName(day)}`, undo);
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

  const title = drag ? (overDay ? fmtLong(overDay) : over === NONE ? 'No day' : over === ANY ? 'Pick a day' : 'Listen later') : 'Listen later';
  const some = planned.size + undated.length > 0;
  const bar = (
    <TitleBar title={title}>
      {editing && some ? <button type="button" className="text-btn" onClick={() => setEditing(false)}>Done</button>
        : wide ? <Field value={search.q} onChange={search.setQ} placeholder="Add an album" className="in-bar" />
          : <>{some && <button type="button" className="text-btn" onClick={() => setEditing(true)}>Edit</button>}<IconButton icon="search" label="Add an album" onClick={addAlbums} /></>}
    </TitleBar>
  );

  if (wide && search.q.trim()) {
    return <Page bar={bar}><div className="two-cols" onKeyDown={(e) => e.key === 'Escape' && search.setQ('')}><AlbumResults search={search} big artists onPick={(a) => openAlbum(a.id)} /></div></Page>;
  }
  if (!ready) {
    return (
      <Page bar={bar} busy label="Loading your list">
        <h2 className="h-24 sec" style={{ paddingInline: pad }}>Coming up</h2>
        {[140, 190, 110].map((n) => <div key={n} className="day-row" style={{ paddingLeft: pad + 56 }}><Bone w={56} h={56} /><span className="bone-lines"><Bone w={n} h={15} /><Bone w={90} h={12} /></span></div>)}
        <h2 className="h-24 sec" style={{ paddingInline: pad }}>No day yet</h2>
        <div className="covers" style={{ '--n': grid.n, gap: grid.gap, padding: `0 ${pad}px` } as CSSProperties}>{Array.from({ length: grid.n * 3 }, (_, i) => <Bone key={i} h="auto" style={{ aspectRatio: '1' }} />)}</div>
      </Page>
    );
  }
  if (!some && !picks.length) {
    return <Page bar={bar}><Empty title="Nothing saved yet" top={bp === 'phone' ? 210 : 260}>{!wide && <button type="button" className="btn" onClick={addAlbums}>Find an album</button>}</Empty></Page>;
  }

  const coming = (
    <section aria-label="Coming up">
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>Coming up</h2>
      {days.map((d) => {
        const id = planned.get(d);
        const a = id ? album(id) : null;
        const place = `d:${d}`;
        const on = over === place;
        const day = <span className={`day-box${on ? ' on' : d === today ? ' today' : ''}`}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></span>;
        return (
          <div key={d} className={`day-row${drag?.id === place ? ' src' : ''}${on ? ' over' : ''}`} data-drag-id={place} style={{ paddingInline: pad }}>
            {a ? (
              <>
                <Opens className="day-main" label={`${fmtLong(d)}, ${a.title}`} onPointerDown={press(place)} onClick={() => openAlbum(a.id)}>
                  {day}<Cover album={a} size={56} slot="later" /><span className="row-text"><span className="ellipsis">{a.title}</span><By a={a} className="sub" /></span>
                </Opens>
                {(editing || (mouse && !drag)) && <IconButton icon="x" size={20} label={`Take ${a.title} off ${dayName(d)}`} className={`off${editing ? '' : ' on-hover'}`} onClick={() => removeFromDay(a.id)} />}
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

  const waiting = (
    <section aria-label="No day yet" data-drag-id={NONE} className={`waiting${over === NONE ? ' over' : ''}`}>
      <div className="sec" style={{ paddingInline: pad }}><h2 className="h-24">No day yet</h2>{undated.length > 1 && !editing && !drag && <button type="button" className="text-btn amber-text" onClick={() => openSheet({ kind: 'shuffle' })}>Pick for me</button>}</div>
      <div className="covers" style={{ '--n': grid.n, gap: grid.gap, padding: `0 ${pad}px` } as CSSProperties}>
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
      </div>
      {end && <div ref={end} />}
    </section>
  );

  return (
    <Page bar={bar} className={wide ? 'later wide' : 'later'}>
      {picks.length > 0 && <div className={wide && picks.length > 1 ? 'picks two' : 'picks'}>{picks.map((r) => <Pick key={r.id} rec={r} w={wide && picks.length > 1 ? half : w} big={bp !== 'phone'} />)}</div>}
      {wide ? <div className="later-cols">{coming}{waiting}</div> : <>{coming}{waiting}</>}
      {drag && <div className={`any-day${over === ANY ? ' over' : ''}`} data-drag-id={ANY} data-drag-dock=""><Icon name="plus" size={26} stroke={2.4} />Pick a day</div>}
    </Page>
  );
}

/** Something your friend picked for you, in its colour. */
function Pick({ rec, w, big }: { rec: Rec; w: number; big: boolean }) {
  const { state } = useData();
  const a = album(rec.albumId);
  const cover = big ? 124 : 104;
  const friend = userName(friendOf(state.me));
  const ago = daysBetween(rec.createdAt.slice(0, 10), todayKey());
  const pass = () => {
    const undo = undoPoint();
    passRec(a.id);
    toast(`Passed on ${shortTitle(a.title)}`, undo);
  };
  return (
    <article className="pick-block tone" style={colour(a)} aria-label={`${friend} picked ${a.title}`}>
      <Opens className="pick-open" label={a.title} onClick={() => openAlbum(a.id)}>
        <Cover album={a} size={cover} slot="pick" />
        <span className="pick-text">
          <span className="who ellipsis"><b>{friend}</b> {ago > 300 ? '' : relDay(rec.createdAt.slice(0, 10), todayKey())}</span>
          <Title text={a.title} w={w - cover - 62} h={big ? 50 : 26} max={22} min={16} one={16} lh={1.1} track={-0.02} />
          {rec.note ? <span className="pick-note">{rec.note}</span> : <By a={a} className="soft" />}
        </span>
      </Opens>
      <IconButton icon="x" size={20} label={`Pass on ${a.title}`} onClick={pass} />
    </article>
  );
}
