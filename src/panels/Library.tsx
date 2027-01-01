import { useMemo } from 'react';
import { album } from '../data/albums';
import { setPrefs, usePref } from '../data/prefs';
import { usePane } from '../data/shape';
import { factsOf } from '../data/stats';
import { friendOf, todayKey, useData, userName } from '../data/store';
import { lineWidth } from '../data/fit';
import { Cover } from '../components/Cover';
import { openAlbum } from '../components/Log';
import { Pane, Shut } from '../components/Pane';
import { YearIn } from '../components/Tiny';
import { Words } from '../components/ui';
import { useGrow } from '../components/useGrow';
import { Library, LibraryTabs, shelvesOf } from '../screens/Library';
import { Stats } from '../screens/Stats';
import { Sideways } from './Tile';

type Low = 'low' | 'strip' | 'rail';
const isLow = (s: string): s is Low => s === 'low' || s === 'strip' || s === 'rail';

/** All your albums: in a low panel a wall of covers that goes on to the right, pulled shut a single row of them. */
export function AlbumsPane() {
  const { w, h, shape } = usePane();
  return isLow(shape) ? <Wall shape={shape} w={w} h={h} /> : <Library />;
}
export function StatsPane() {
  const { w, h, shape } = usePane();
  return isLow(shape) ? <Count shape={shape} w={w} h={h} /> : <Stats />;
}

const Whose = ({ theirs }: { theirs: boolean }) => {
  const { state } = useData();
  return <Words label="Whose" value={theirs ? 'friend' : 'me'} onChange={(v) => setPrefs({ statsFriend: v === 'friend', libraryWho: v, librarySort: '', libraryRating: null, libraryMood: null })} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friendOf(state.me)) }]} />;
};

function Wall({ shape, w, h }: { shape: Low; w: number; h: number }) {
  const { state } = useData();
  const [whose] = usePref('libraryWho');
  const theirs = whose === 'friend';
  const who = theirs ? friendOf(state.me) : state.me;
  const logs = useMemo(() => [...shelvesOf(state.logs, who).values()].sort((a, b) => (a.date < b.date ? 1 : -1)), [state.logs, who]);
  const { count, end } = useGrow(logs.length, 60);
  const n = logs.length;
  // Whole covers, as many above each other as make each about as large as in the library.
  const rows = shape === 'low' ? Math.max(1, Math.round(h / 128)) : 1;
  const cell = shape === 'rail' ? w / 2 : h / rows;
  const covers = (
    <>
      {logs.slice(0, count).map((l) => {
        const a = album(l.albumId);
        return <button key={l.id} type="button" className="flat" style={{ width: cell, height: cell }} aria-label={`${a.title}, ${a.artist}`} title={`${a.title}\n${a.artist}`} onClick={() => openAlbum(a.id)}><Cover album={a} size={cell} slot="lib" /></button>;
      })}
      {end && <div ref={end} className="grow-end" />}
    </>
  );
  if (shape === 'rail') {
    return (
      <Shut label="Albums" shape="rail">
        <div className="wl-head"><b>Albums</b><span>{n}</span></div>
        <div className="wl-two" data-scroll="">{covers}</div>
      </Shut>
    );
  }
  const row = <Sideways label="Albums" className="wl"><div style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: `repeat(${rows}, ${cell}px)` }}>{covers}</div></Sideways>;
  if (shape === 'strip') return <Shut label="Albums" shape="strip"><div className="wl-head"><b>Albums</b><span>{n}</span></div>{row}</Shut>;
  return <Pane label="Albums" shape="low" x="cover"><div className="wl-lead"><LibraryTabs on="albums" /><span className="count" style={{ fontSize: Math.min(104, h * 0.34, 156 / (String(n).length * 0.56)) }}>{n}</span><Whose theirs={theirs} /></div>{row}</Pane>;
}

function Count({ shape, w, h }: { shape: Low; w: number; h: number }) {
  const { state } = useData();
  const [theirs] = usePref('statsFriend');
  const who = theirs ? friendOf(state.me) : state.me;
  const today = todayKey();
  const f = useMemo(() => factsOf(state, who, today), [state, who, today]);
  const n = f.logs.length;
  const run = `${f.run} day${f.run === 1 ? '' : 's'} in a row`;
  const rest = [f.missed ? `${f.missed} missed` : 'None missed', f.average === null ? '' : `${f.average.toFixed(1)} average`].filter(Boolean);
  const year = (W: number, H: number) => <a href="#/year" className="flat ct-year" aria-label="The year, day by day" onClick={() => setPrefs({ todayFriend: theirs })}><YearIn who={who} w={W} h={H} /></a>;
  const figure = (size: number) => <span className="count" style={{ fontSize: size, letterSpacing: size > 110 ? '-0.07em' : undefined }}>{n}</span>;
  if (shape === 'rail') {
    const size = Math.min(64, (w - 20) / (String(n).length * 0.53));
    return <Shut label="Stats" shape="rail"><div className="ct-rail">{figure(size)}<b>{run}</b>{rest.map((x) => <span key={x}>{x}</span>)}</div><div className="pn-push" />{year(w, h - 190)}</Shut>;
  }
  if (shape === 'strip') {
    const by = Math.ceil(lineWidth(run, 15, 700));
    const first = 20 + String(n).length * 78 * 0.53 + 16 + by + 24;
    return <Shut label="Stats" shape="strip"><div className="ct-strip">{figure(78)}<div><b>{run}</b>{rest.map((x) => <span key={x}>{x}</span>)}</div></div><div className="pn-push" />{w - first > 160 && year(w - first, h)}</Shut>;
  }
  const lead = Math.max(236, Math.min(330, w * 0.33));
  const size = Math.min(150, h * 0.46, (lead - 44) / (String(n).length * 0.52));
  return (
    <Pane label="Stats" shape="low" x="cover">
      <div className="ct-lead" style={{ width: lead }}><LibraryTabs on="stats" />{figure(size)}<div className="ct-by"><b>{run}</b>{h >= 230 && <span>{rest.join(', ')}</span>}</div><div className="pn-push" /><Whose theirs={theirs} /></div>
      {year(w - lead, h)}
    </Pane>
  );
}
