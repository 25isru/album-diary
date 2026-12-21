import { useState } from 'react';
import { album } from '../data/catalog';
import { fmtMedium, monthDays, mondayOffset, MONTHS, parseKey, YEAR, YEAR_END, YEAR_START } from '../data/dates';
import { logOn, scheduledOn, todayKey, useStore } from '../data/store';
import { Icon } from './Icon';

interface Props {
  /** past: days you can still log. future: days you can schedule. */
  mode: 'past' | 'future';
  selected?: string;
  /** A day that stays pickable even though it has a log (the one being edited). */
  allow?: string;
  onPick: (key: string) => void;
}

/** A month you can page through, for picking one day. */
export function DayGrid({ mode, selected, allow, onPick }: Props) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const [month, setMonth] = useState(parseKey(selected ?? today).getMonth());
  const days = monthDays(YEAR, month);

  const allowed = (key: string) => {
    if (key < YEAR_START || key > YEAR_END) return false;
    if (key === allow) return true;
    if (mode === 'past') return key <= today && !logOn(state, me, key);
    return key >= today && !logOn(state, me, key);
  };
  const minMonth = mode === 'future' ? parseKey(today).getMonth() : 0;
  const maxMonth = mode === 'past' ? parseKey(today).getMonth() : 11;

  return (
    <div className="stack-8">
      <div className="top-row">
        <button type="button" className="icon-btn quiet" aria-label="Previous month" disabled={month <= minMonth} onClick={() => setMonth(month - 1)} style={{ opacity: month <= minMonth ? 0.35 : 1 }}>
          <Icon name="chevronLeft" size={18} stroke={2} />
        </button>
        <span style={{ fontWeight: 600 }} aria-live="polite">{MONTHS[month]} {YEAR}</span>
        <button type="button" className="icon-btn quiet" aria-label="Next month" disabled={month >= maxMonth} onClick={() => setMonth(month + 1)} style={{ opacity: month >= maxMonth ? 0.35 : 1 }}>
          <Icon name="chevronRight" size={18} stroke={2} />
        </button>
      </div>
      <div className="cal-grid" aria-hidden="true" style={{ fontSize: 12, fontWeight: 600, color: 'var(--faint)', textAlign: 'center' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i}>{x}</span>)}
      </div>
      <div className="cal-grid cal-swap" key={month}>
        {Array.from({ length: mondayOffset(YEAR, month) }, (_, i) => <span key={`b${i}`} className="cal-cell blank" />)}
        {days.map((key) => {
          const ok = allowed(key);
          const sel = key === selected;
          const sched = mode === 'future' ? scheduledOn(state, me, key) : undefined;
          const logged = logOn(state, me, key);
          const n = Number(key.slice(8));
          const label = `${fmtMedium(key)}${key === today ? ', today' : ''}${logged ? ', logged' : sched ? `, scheduled: ${album(sched.albumId).title}` : ''}`;
          return (
            <button key={key} type="button" className="cal-cell" disabled={!ok} aria-label={label} aria-pressed={sel} onClick={() => onPick(key)}
              style={{
                position: 'relative', fontSize: 15, fontWeight: key === today ? 700 : 500,
                color: !ok ? 'rgba(255,255,255,0.25)' : sel ? '#0E0E10' : key === today ? 'var(--amber)' : 'var(--text)',
                background: sel ? 'var(--text)' : ok ? 'rgba(255,255,255,0.06)' : 'transparent', cursor: ok ? 'pointer' : 'default'
              }}>
              {n}
              {sched && !sel && <span aria-hidden="true" style={{ position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2, background: 'var(--muted)' }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
