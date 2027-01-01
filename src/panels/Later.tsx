import type { PointerEvent, ReactNode } from 'react';
import { parseKey, weekdayShort } from '../data/dates';
import { shapeOf, usePane } from '../data/shape';
import { todayKey } from '../data/store';
import type { Album } from '../data/types';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Pane, Shut } from '../components/Pane';
import { Sideways } from './Tile';

/** A day to come, or an album without one. `place`: what it's called while you drag. */
export interface Spot { key: string; day?: string; a?: Album; place?: string; label: string; under?: ReactNode; open?: () => void; press?: (e: PointerEvent<HTMLElement>) => void }
export type LowShape = 'low' | 'strip' | 'rail';
/** Null where it's the page as it always is. */
export const lowShape = (w: number, h: number): LowShape | null => {
  const s = shapeOf(w, h);
  return s === 'low' || s === 'strip' || s === 'rail' ? s : null;
};

/**
 * Listen later in a low panel, or one that's pulled shut: the days next to each other, and after them the reserve and what has no
 * day yet. You can still drag everything to where you want it.
 */
export function LaterRow({ shape, groups, src, over, extra }: { shape: LowShape; groups: { id?: string; title: string; spots: Spot[]; end?: ReactNode }[]; src?: string; over: string | null; extra?: ReactNode }) {
  const { w, h } = usePane();
  const today = todayKey();
  const low = shape === 'low';
  const rail = shape === 'rail';
  // Only what has an album needs the room for what it's called.
  const named = groups.some((g) => g.spots.some((s) => s.day && s.a));
  const cover = low ? Math.min(h - 54 - (named ? 58 : 20), 260) : rail ? w : h;
  const rows = low && cover >= 176 ? 2 : 1;
  const cell = (s: Spot) => {
    const c = s.day || !low ? cover : (cover - 4 * (rows - 1)) / rows;
    // A day that's still free is only as wide as its name.
    const wide = s.a || rail ? c : low ? 76 : 62;
    const day = s.day && <span className={`lt-day${s.day === today ? ' today' : ''}`}>{s.day === today ? 'Today' : weekdayShort(s.day)} <b>{parseKey(s.day).getDate()}</b></span>;
    const on = over !== null && over === s.place;
    return (
      <div key={s.key} data-drag-id={s.place} className={`lt-spot${s.a ? '' : ' free'}${s.day ? '' : ' loose'}${on ? ' over' : ''}${src && src === s.place ? ' src' : ''}`} style={{ width: wide }}>
        {low && day}
        <button type="button" className="flat lt-art" aria-label={s.label} title={s.a ? `${s.a.title}\n${s.a.artist}` : undefined} style={{ width: wide, height: !s.a && rail ? 48 : c }} onPointerDown={s.press} onClick={s.open}>
          {s.a ? <Cover album={s.a} size={c} slot="later" /> : <Icon name="plus" size={low ? 28 : 20} stroke={2.2} />}
          {!low && day}
        </button>
        {low && s.day && named && <span className="lt-name">{s.a && <><b className="ellipsis">{s.a.title}</b><span className="ellipsis">{s.a.artist}</span></>}</span>}
      </div>
    );
  };
  const all = groups.filter((g) => g.spots.length || g.end).map((g) => (
    <section key={g.title} aria-label={g.title} data-drag-id={g.id} className={`lt-group${g.id && over === g.id ? ' over' : ''}`}>
      {low && !g.spots[0]?.day && <div className="lt-title"><b>{g.title}</b>{g.end}</div>}
      <div className={`lt-cells${g.spots[0]?.day ? '' : ' loose'}`} style={low && !g.spots[0]?.day ? { gridTemplateRows: `repeat(${rows}, auto)` } : undefined}>{g.spots.map(cell)}</div>
    </section>
  ));
  if (low) return <Pane label="Listen later" shape="low" x="cover" className="lt"><Sideways label="Listen later">{all}</Sideways>{extra}</Pane>;
  return <Shut label="Listen later" shape={shape} className="lt">{rail ? <div className="downward" data-scroll="">{all}</div> : <Sideways label="Listen later">{all}</Sideways>}{extra}</Shut>;
}
