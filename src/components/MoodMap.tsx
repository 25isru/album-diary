import { useMemo } from 'react';
import { album } from '../data/albums';
import { MONTHS } from '../data/dates';
import { bySize, clamp, mostly, wordAt, words } from '../data/mood';
import type { Log, Mood } from '../data/types';
import { Cover } from './Cover';
import { openLog } from './Log';
import { MoodFace } from './Mood';
import type { Piece, Setting } from './pieces';

// The year in moods: every album where it felt like, and Fiona's face for every month, at the age she was.

/** The corners are hers. */
const FACE = { w: 90, h: 80 };
const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]];

interface Spot { log: Log; x: number; y: number }
/** Side by side, never on top of each other, and not in front of her. Once it's full, the newest of what's in one place stay. */
function place(logs: Log[], w: number, h: number, phone: boolean): { s: number; spots: Spot[] } {
  const least = phone ? 32 : 44;
  const area = w * h - 4 * FACE.w * FACE.h;
  const all = [...logs].reverse().map((log) => ({ log, m: bySize(log.mood)[0] }));
  let picked = all;
  const most = Math.floor((area * 0.58) / least ** 2);
  if (all.length > most) {
    // In turns, one from every kind of mood, so what's left is still what the year was like.
    const kinds = new Map<string, typeof all>();
    for (const x of all) kinds.set(wordAt(x.m.x, x.m.y), [...(kinds.get(wordAt(x.m.x, x.m.y)) ?? []), x]);
    const share = most / all.length;
    picked = [...kinds.values()].flatMap((k) => k.slice(0, Math.max(1, Math.round(k.length * share))));
  }
  const s = Math.round(clamp(Math.sqrt((area * 0.5) / Math.max(1, picked.length)), least, phone ? w / 6.6 : 104));
  const [fw, fh] = [FACE.w + 4 + s / 2, FACE.h + 4 + s / 2];
  const at = picked.map(({ log, m }) => ({ log, x: s / 2 + m.x * (w - s), y: s / 2 + m.y * (h - s) }));
  for (let n = 0; n < 400; n++) {
    let still = true;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const [a, b] = [at[i], at[j]];
        const dx = b.x - a.x;
        const ox = s - Math.abs(dx);
        if (ox <= 0.5) continue;
        const dy = b.y - a.y;
        const oy = s - Math.abs(dy);
        if (oy <= 0.5) continue;
        still = false;
        if (ox < oy) {
          const by = (ox / 2 + 0.1) * (dx < 0 ? -1 : 1);
          a.x -= by;
          b.x += by;
        } else {
          const by = (oy / 2 + 0.1) * (dy < 0 ? -1 : 1);
          a.y -= by;
          b.y += by;
        }
      }
    }
    for (const q of at) {
      for (const [cx, cy] of CORNERS) {
        const ox = fw - Math.abs(q.x - cx * w);
        const oy = fh - Math.abs(q.y - cy * h);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) q.x += cx ? -ox : ox;
        else q.y += cy ? -oy : oy;
      }
      q.x = clamp(q.x, s / 2, w - s / 2);
      q.y = clamp(q.y, s / 2, h - s / 2);
    }
    if (still) break;
  }
  return { s, spots: at };
}

function Map_({ logs, w, h, phone, day }: { logs: Log[]; w: number; h: number; phone: boolean; day: string }) {
  const { s, spots } = useMemo(() => place(logs, w, h, phone), [logs, w, h, phone]);
  return (
    <div className="mood-map" style={{ width: w, height: h }}>
      {CORNERS.map(([x, y]) => <div key={`${x}${y}`} title={wordAt(x, y)} style={{ left: x * (w - FACE.w), top: y * (h - FACE.h) }}><MoodFace mood={[{ x, y, share: 1 }]} h={FACE.h} day={day} /></div>)}
      {spots.map(({ log, x, y }) => {
        const a = album(log.albumId);
        const label = `${a.title}: ${words(log.mood).toLowerCase()}`;
        return <button key={log.id} type="button" className="flat" aria-label={label} title={label} style={{ width: s, transform: `translate(${Math.round(x - s / 2)}px, ${Math.round(y - s / 2)}px)` }} onClick={() => openLog(log.id)}><Cover album={a} px={s} /></button>;
      })}
    </div>
  );
}

export interface MonthMood { m: number; mood: Mood; day: string }
/** Months with enough in them to say what they were like. */
export function monthMoods(logs: Log[], today: string): MonthMood[] {
  return MONTHS.flatMap((_, m) => {
    const key = `${today.slice(0, 4)}-${String(m + 1).padStart(2, '0')}`;
    const of = logs.filter((l) => l.date.startsWith(key) && l.mood.length);
    const mood = of.length >= 3 ? mostly(of.flatMap((l) => l.mood)) : null;
    return mood ? [{ m, mood, day: `${key}-15` }] : [];
  });
}

function Months({ months, cols, high, onMonth }: { months: MonthMood[]; cols: number; high: number; onMonth: (m: number) => void }) {
  return (
    <div className="mood-months" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoRows: high }}>
      {months.map(({ m, mood, day }) => {
        const word = wordAt(mood.x, mood.y);
        return <button key={m} type="button" className="flat" aria-label={`${MONTHS[m]}, mostly ${word.toLowerCase()}`} onClick={() => onMonth(m)}><i><MoodFace mood={[mood]} h={Math.min(112, high - 48)} day={day} aged /></i><b>{MONTHS[m].slice(0, 3)}</b><span className="soft">{word}</span></button>;
      })}
    </div>
  );
}

const HEAD = 74;
const MONTH = 134;
export function moods(s: Setting, key: string, title: string, logs: Log[], months: MonthMood[], today: string, onMonth: (m: number) => void): Piece {
  const side = 336;
  // One by itself says nothing about the year yet.
  if (months.length < 2) months = [];
  const cols = (w: number) => (s.phone ? 4 : w > 900 ? 3 : 6);
  const below = (w: number) => Math.ceil(months.length / cols(w)) * MONTH + (months.length ? 14 : 0);
  /** The map is as high as there's something to put on it. */
  const map = (w: number) => Math.round(s.phone ? w * clamp(0.9 + logs.length / 130, 1, 1.4) : w * clamp(0.42 + logs.length / 500, 0.46, 0.7));
  return {
    key, tag: 'mood',
    room: (w) => {
      if (w > 900) {
        const h = HEAD + Math.max(Math.min(560, 380 + logs.length), months.length > 3 ? below(w) : 0);
        return { min: h, max: h + 30, cost: 0 };
      }
      if (w < 300) return null;
      const h = HEAD + map(w) + below(w);
      return s.phone || w >= 590 ? { min: h, max: h, cost: 0 } : null;
    },
    draw: (w, h) => {
      const wide = w > 900;
      const beside = wide && months.length > 0;
      const head = <div className="stat-head" style={{ paddingInline: s.pad }}><h2 className="h-24">{title}</h2></div>;
      const mapW = beside ? w - side : w;
      return (
        <>
          {head}
          <div className={beside ? 'mood-year beside' : 'mood-year'}>
            <Map_ logs={logs} w={mapW} h={wide ? h - HEAD : map(w)} phone={s.phone} day={today} />
            {months.length > 0 && <div style={beside ? { width: side } : { paddingTop: 14 }}><Months months={months} cols={cols(w)} high={beside ? Math.min(168, Math.floor((h - HEAD) / Math.ceil(months.length / cols(w)))) : MONTH} onMonth={onMonth} /></div>}
          </div>
        </>
      );
    }
  };
}
