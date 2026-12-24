import { useState, type ReactNode } from 'react';
import { album } from '../data/albums';
import { fmtDay, fmtLong, monthDays, mondayOffset, MONTHS, YEAR, YEAR_END } from '../data/dates';
import { getState, logOn, openSheet, scheduledOn, skipped, startDay, swapDayItems, todayKey, toast, undoPoint, useData } from '../data/store';
import type { UserId } from '../data/types';
import { Cover } from './Cover';
import { openAlbum, openLog } from './Log';
import { Bone, IconButton } from './ui';
import { useDragSwap } from './useDragSwap';

/** Months are counted as year * 12 + month, so paging crosses New Year. */
export const monthOf = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;
export const monthName = (m: number, short = false) => `${short ? MONTHS[m % 12].slice(0, 3) : MONTHS[m % 12]}${Math.floor(m / 12) === YEAR ? '' : ` ${Math.floor(m / 12)}`}`;

export const MonthArrows = ({ month, min, max, onChange, size = 20 }: { month: number; min: number; max: number; onChange: (m: number) => void; size?: number }) => (
  <span className="arrows">
    <IconButton icon="left" size={size} stroke={2.2} label="Previous month" disabled={month <= min} onClick={() => onChange(month - 1)} />
    <IconButton icon="right" size={size} stroke={2.2} label="Next month" disabled={month >= max} onClick={() => onChange(month + 1)} />
  </span>
);

/** The days of a month, edge to edge, starting on the right weekday. */
export function MonthDays({ month, cols = 7, className = '', children }: { month: number; cols?: number; className?: string; children: (key: string) => ReactNode }) {
  const y = Math.floor(month / 12);
  const m = month % 12;
  return (
    <div className={`days ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: mondayOffset(y, m) % cols }, (_, i) => <span key={`b${i}`} />)}
      {monthDays(y, m).map(children)}
    </div>
  );
}

/**
 * Someone's month to use: tap a day to open what's on it, or to log something. On your own you can also drag a day's album
 * onto another day; if that one has an album too, they swap. `dragging` says what letting go would do.
 */
export function useMonthDays({ month, who, cols = 7, px, slot = 'cal' }: { month: number; who: UserId; cols?: number; px: number; slot?: string }): { days: ReactNode; dragging: string | null } {
  const { state, ready } = useData();
  const me = state.me;
  const mine = who === me;
  const today = todayKey();
  const first = startDay(state, me);

  const { drag, onPointerDown } = useDragSwap({
    canDrop: (_from, to) => {
      const s = getState();
      return to >= startDay(s, s.me);
    },
    onDrop: (from, to) => {
      const s = getState();
      const undo = undoPoint();
      const other = !!(logOn(s, s.me, to) ?? scheduledOn(s, s.me, to));
      swapDayItems(from, to);
      toast(other ? `Swapped ${fmtDay(from)} and ${fmtDay(to)}` : `Moved to ${to === today ? 'today' : fmtDay(to)}`, undo);
      return { mine: to, theirs: from };
    }
  });
  const swaps = !!drag?.over && !!(logOn(state, me, drag.over) ?? scheduledOn(state, me, drag.over));

  const day = (key: string) => {
    const n = Number(key.slice(8));
    const label = fmtLong(key);
    if (!ready) return <Bone key={key} h="auto" style={{ aspectRatio: '1' }} />;
    const log = logOn(state, who, key);
    const plan = log ? undefined : scheduledOn(state, who, key);
    const on = log ?? plan;
    const cls = `day${drag?.id === key ? ' src' : drag?.over === key ? ' over' : ''}`;
    const dnd = mine ? { 'data-drag-id': key, 'data-n': n, ...(on ? { onPointerDown: onPointerDown(key) } : {}) } : {};
    if (on) {
      const a = album(on.albumId);
      const open = log ? () => openLog(log.id)
        : mine && key <= today ? () => openSheet({ kind: 'log', albumId: a.id, date: key })
        : () => openAlbum(a.id);
      return (
        <button key={key} type="button" className={cls} {...dnd} title={a.title} aria-label={`${label}: ${a.title}${log ? '' : key > today ? ', coming up' : ', not rated yet'}`} onClick={open}>
          <Cover album={a} px={px} faint={!log} slot={slot} />
        </button>
      );
    }
    if (mine && key >= first && key <= YEAR_END) {
      return <button key={key} type="button" className={`${cls}${key === today ? ' now' : ''}`} {...dnd} aria-label={`${label}, ${key === today ? 'today' : key < today ? 'missed' : 'free'}`} onClick={() => openSheet({ kind: 'log', date: key })}>{n}</button>;
    }
    return <span key={key} className={`day${key === today && !mine ? ' now quiet' : mine ? ' out' : ''}`}>{n}</span>;
  };

  return {
    days: <MonthDays key={`${who}-${month}`} month={month} cols={cols}>{day}</MonthDays>,
    dragging: !drag ? null : drag.over ? `${swaps ? 'Swap with' : 'Move to'} ${drag.over === today ? 'today' : fmtDay(drag.over)}` : fmtDay(drag.id)
  };
}

/** Choosing one day. Free days are tiles; taken ones show what's on them, faint. */
export function DayPicker({ mode, selected, allow, albumId, onPick }: {
  /** any: every day you can log, from your first day to the end of 2027. future: days you can plan an album for. */
  mode: 'any' | 'future';
  selected?: string;
  /** A day that stays free even though something is on it (the log being changed, the album's own day). */
  allow?: string;
  /** The album it's for. Days planned for other albums are taken. */
  albumId?: string;
  onPick: (key: string) => void;
}) {
  const { state } = useData();
  const me = state.me;
  const today = todayKey();
  const from = mode === 'any' ? startDay(state, me) : today;
  const to = today > YEAR_END ? today : YEAR_END;
  const min = monthOf(from);
  const max = monthOf(to);
  const free = (key: string) => {
    const planned = scheduledOn(state, me, key);
    return key === allow || (key >= from && key <= to && !logOn(state, me, key) && (!planned || planned.albumId === albumId));
  };
  const [month, setMonth] = useState(() => {
    // The month it's on or this one, unless that's full: then the first one with a free day. For planning, today alone
    // doesn't make a month worth opening on its last day.
    const home = Math.min(max, Math.max(min, monthOf(selected ?? today)));
    const off = skipped(state);
    const room = (m: number) => monthDays(Math.floor(m / 12), m % 12).some((d) => d !== selected && (mode === 'any' || d !== today) && free(d) && !off.includes(d));
    if (room(home)) return home;
    const all = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (mode === 'any' ? [...all.filter((m) => m > home), ...all.reverse()] : all).find(room) ?? home;
  });

  return (
    <>
      <div className="pick-month"><span aria-live="polite">{monthName(month)}</span><MonthArrows month={month} min={min} max={max} onChange={setMonth} /></div>
      <MonthDays month={month} key={month} className="pick-days">
        {(key) => {
          const on = logOn(state, me, key) ?? scheduledOn(state, me, key);
          const label = `${fmtLong(key)}${on ? `: ${album(on.albumId).title}` : ''}`;
          const n = Number(key.slice(8));
          if (key === selected) return <button key={key} type="button" className="day now" aria-pressed="true" aria-label={label} onClick={() => onPick(key)}>{n}</button>;
          if (free(key)) return <button key={key} type="button" className="day free" aria-label={label} onClick={() => onPick(key)}>{n}</button>;
          if (on) return <span key={key} className="day taken" role="img" aria-label={label}><Cover album={album(on.albumId)} px={56} /></span>;
          return <span key={key} className="day out" aria-hidden="true">{n}</span>;
        }}
      </MonthDays>
    </>
  );
}
