import { useEffect, useRef, useState } from 'react';
import { useStill } from '../router';
import { fmtDur, lengthOf, useTracks } from '../data/music';
import { songLyrics } from '../data/lyrics';
import { togglePreview, usePreview, useWarm } from '../data/player';
import type { Album } from '../data/types';
import { Icon, PlayIcon } from './Icon';
import { Bone } from './ui';

export function Glyph({ size, playing, loading }: { size: number; playing: boolean; loading: boolean }) {
  return loading ? <span className="spin" style={{ width: size, height: size }} aria-hidden="true" /> : <PlayIcon size={size} on={playing} />;
}

function Progress({ p, w }: { p: number; w: number }) {
  return <span className="progress" aria-hidden="true" style={{ width: w }}><i style={{ transform: `scaleX(${p.toFixed(3)})` }} /></span>;
}

/** On the screen, and not just passing by. */
function useOnScreen(ref: { current: HTMLElement | null }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let timer = 0;
    const eye = new IntersectionObserver(([e]) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(setOn, e.isIntersecting ? 500 : 0, e.isIntersecting);
    });
    eye.observe(ref.current!);
    return () => {
      eye.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return on;
}

/** A favourite track. Tapping it plays 30 seconds of it. */
export function TrackLine({ albumId, name, size = 16 }: { albumId: string; name: string; size?: number }) {
  const pv = usePreview(albumId, name);
  const ref = useRef<HTMLButtonElement>(null);
  useWarm(albumId, name, useOnScreen(ref));
  return (
    <button ref={ref} type="button" className="track" data-song={name} data-of={albumId} style={{ fontSize: size }} aria-label={`${pv.playing ? 'Pause' : 'Play'} ${name}`}
      onClick={(e) => { e.stopPropagation(); void togglePreview(albumId, name); }}>
      <Glyph size={12} playing={pv.playing} loading={pv.loading} />
      <span className="ellipsis">{name}</span>
      {pv.on && <Progress p={pv.p} w={110} />}
    </button>
  );
}

/** One of an album's tracks, on its page: 30 seconds of it, and its lyrics. */
function TrackRow({ album: a, n, name, ms, next }: { album: Album; n: number; name: string; ms: number; next?: string }) {
  const pv = usePreview(a.id, name);
  // Most go down the list.
  useWarm(a.id, next, pv.playing);
  return (
    <div className={`track-row${pv.on ? ' on' : ''}`}>
      <button type="button" className="track-play" data-song={name} data-of={a.id} aria-label={`${pv.playing ? 'Pause' : 'Play'} ${name}`} onClick={() => void togglePreview(a.id, name)}>
        <span className="n">{pv.on ? <Glyph size={12} playing={pv.playing} loading={pv.loading} /> : n}</span>
        <span className="ellipsis grow">{name}</span>
        {pv.on && <Progress p={pv.p} w={90} />}
        <span className="t">{pv.on ? fmtDur(pv.p * 30_000) : ms ? fmtDur(ms) : ''}</span>
      </button>
      <a className="ib lyrics" href={songLyrics(a, name)} target="_blank" rel="noreferrer" aria-label={`Lyrics to ${name}`} title="Lyrics"><Icon name="mic" size={18} stroke={2.1} /></a>
    </div>
  );
}

/** 38 min, or 1 h 12 min. */
export const fmtLength = (ms: number) => {
  const min = Math.max(1, Math.round(ms / 60_000));
  return [min >= 60 && `${Math.floor(min / 60)} h`, (min % 60 || min < 60) && `${min % 60} min`].filter(Boolean).join(' ');
};

/** How many tracks there are and how long it all takes: "11 tracks, 39 min". One line, which has its place from the start. */
export function HowLong({ album: a }: { album: Album }) {
  const t = useTracks(a);
  if (!t || t.status === 'loading') return <span className="how-long"><Bone on w={120} h={13} /></span>;
  const list = t.status === 'ok' ? t.tracks : [];
  const n = list.length || a.tracks;
  const ms = lengthOf(list);
  return <span className="how-long soft">{[n > 0 && `${n} ${n === 1 ? 'track' : 'tracks'}`, ms > 0 && fmtLength(ms)].filter(Boolean).join(', ')}</span>;
}

/** Each of an album's tracks. */
export function AlbumTracks({ album: a }: { album: Album }) {
  const t = useTracks(a);
  // Ones that arrive while the page is still opening wait for it to finish.
  const still = useStill();
  const [here] = useState(t?.status === 'ok');
  if (!t || t.status === 'loading' || !(still || here)) {
    return <div aria-busy="true" aria-label="Loading tracks">{[24, 46, 34, 58, 40, 52, 30].map((w, i) => <div key={i} className="track-row waiting-row"><Bone on w={`${w}%`} h={13} /></div>)}</div>;
  }
  if (t.status === 'none') return null;
  return <div className="rv">{t.tracks.map((x, i) => <TrackRow key={`${x.disc}-${x.n}-${x.name}`} album={a} n={i + 1} name={x.name} ms={x.ms} next={t.tracks[i + 1]?.name} />)}</div>;
}

export function PlayButton({ albumId, name }: { albumId: string; name: string }) {
  const pv = usePreview(albumId, name);
  return (
    <button type="button" className={`ib play${pv.on ? ' on' : ''}`} data-song={name} data-of={albumId} aria-label={`${pv.playing ? 'Pause' : 'Play'} ${name}`} onClick={() => void togglePreview(albumId, name)}>
      <Glyph size={14} playing={pv.playing} loading={pv.loading} />
    </button>
  );
}

/** Choosing a favourite track. Tapping the one you have takes it off again. Without a track list, you type it. */
export function TrackPicker({ album: a, value, onPick }: { album: Album; value: string; onPick: (v: string) => void }) {
  const t = useTracks(a);
  const [typed, setTyped] = useState(value);
  if (!t || t.status === 'loading') {
    return <div className="pick-list" aria-busy="true" aria-label="Loading tracks">{[60, 45, 70, 50, 65, 40, 55, 48].map((w, i) => <div key={i} className="pick-row"><Bone w={`${w}%`} h={14} /></div>)}</div>;
  }
  if (t.status === 'none') {
    return (
      <form className="type-track" onSubmit={(e) => { e.preventDefault(); onPick(typed.trim()); }}>
        <label className="field"><Icon name="note" size={20} /><input aria-label="Track name" placeholder="Track name" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={80} enterKeyHint="done" autoFocus autoComplete="off" autoCorrect="off" spellCheck={false} /></label>
        <button type="submit" className="btn">Done</button>
      </form>
    );
  }
  const own = value && !t.tracks.some((x) => x.name === value);
  const row = (n: number | string, name: string, key: string) => (
    <div key={key} className="pick-row">
      <button type="button" className="pick" aria-pressed={name === value} onClick={() => onPick(name === value ? '' : name)}>
        <span className="n">{n}</span><span className="ellipsis">{name}</span>{name === value && <Icon name="check" size={20} stroke={2.6} />}
      </button>
      <PlayButton albumId={a.id} name={name} />
    </div>
  );
  return (
    <div className="pick-list">
      {own && row('', value, 'own')}
      {t.tracks.map((x, i) => row(i + 1, x.name, `${x.disc}-${x.n}-${x.name}`))}
    </div>
  );
}
