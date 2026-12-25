import type { CSSProperties, ReactNode } from 'react';
import { album } from '../data/albums';
import { daysBetween, relDay } from '../data/dates';
import { setPrefs, usePref } from '../data/prefs';
import { friendJoined, friendOf, todayKey, useData, userName } from '../data/store';
import type { Rec } from '../data/types';
import { Cover } from './Cover';
import type { coverGrid } from './Covers';
import { By, colour, openAlbum, Opens } from './Log';
import { Title } from './Title';
import { Bone, Words } from './ui';

// What your Listen later and your friend's have in common.

/** Whose list. It's the last thing in the bar on both, so it doesn't move under your finger. */
export function WhoseLater() {
  const { state } = useData();
  const [theirs] = usePref('laterFriend');
  if (!friendJoined()) return null;
  return <Words label="Whose list" value={theirs ? 'friend' : 'me'} onChange={(v) => { setPrefs({ laterFriend: v === 'friend' }); window.scrollTo(0, 0); }} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friendOf(state.me)) }]} />;
}

/** An album one of you picked for the other, in its colour. `end` is what you can do with it. */
export function PickBlock({ rec, who, label, w, big, end }: { rec: Rec; who: string; label: string; w: number; big: boolean; end?: ReactNode }) {
  const a = album(rec.albumId);
  const cover = big ? 124 : 104;
  const day = rec.createdAt.slice(0, 10);
  return (
    <article className="pick-block tone" style={colour(a)} aria-label={label}>
      <Opens className="pick-open" label={a.title} onClick={() => openAlbum(a.id)}>
        <Cover album={a} size={cover} slot="pick" />
        <span className="pick-text">
          <span className="who ellipsis"><b>{who}</b> {daysBetween(day, todayKey()) > 300 ? '' : relDay(day, todayKey())}</span>
          <Title text={a.title} w={w - cover - 62} h={big ? 50 : 26} max={22} min={16} one={16} lh={1.1} track={-0.02} />
          {rec.note ? <span className="pick-note">{rec.note}</span> : <By a={a} className="soft" />}
        </span>
      </Opens>
      {end}
    </article>
  );
}

/** Blocks for all of them: side by side on a computer. */
export const Picks = ({ recs, w, wide, children }: { recs: Rec[]; w: number; wide: boolean; children: (r: Rec, w: number) => ReactNode }) => {
  if (!recs.length) return null;
  const two = wide && recs.length > 1;
  return <div className={two ? 'picks two' : 'picks'}>{recs.map((r) => children(r, two ? Math.floor(w / 2) : w))}</div>;
};

/** The list before it's there. */
export function LaterBones({ pad, grid }: { pad: number; grid: ReturnType<typeof coverGrid> }) {
  return (
    <>
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>Coming up</h2>
      {[140, 190, 110].map((n) => <div key={n} className="day-row" style={{ paddingLeft: pad + 56 }}><Bone w={56} h={56} /><span className="bone-lines"><Bone w={n} h={15} /><Bone w={90} h={12} /></span></div>)}
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>No day yet</h2>
      <div className="covers" style={{ '--n': grid.n, gap: grid.gap, padding: `0 ${pad}px` } as CSSProperties}>{Array.from({ length: grid.n * 3 }, (_, i) => <Bone key={i} h="auto" style={{ aspectRatio: '1' }} />)}</div>
    </>
  );
}
