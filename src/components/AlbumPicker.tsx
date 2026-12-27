import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { album, searchAlbums } from '../data/albums';
import { artistsIn, nameKey, type Artist } from '../data/artists';
import { fmtDay, fmtLong } from '../data/dates';
import { friendOf, keptAs, laterItem, pendingRecs, reserveOf, todayKey, useData, userName } from '../data/store';
import { toggleLater } from '../data/actions';
import type { Album, Log } from '../data/types';
import { used } from '../data/usage';
import { Cover } from './Cover';
import { By, openArtist, Opens } from './Log';
import { Icon, type IconName } from './Icon';
import { BoneRow, IconButton, Stars } from './ui';

// Finding an album: the search itself, its field, and what it found. The log popup and Listen later both use it.

export interface AlbumSearch {
  q: string;
  setQ: (q: string) => void;
  busy: boolean;
  /** Apple's results are in, and MusicBrainz is being asked for the album itself. */
  asking: boolean;
  failed: boolean;
  results: Album[];
  retry: () => void;
}

/** `typed` keeps what was typed for when you come back to it. */
export function useAlbumSearch(typed?: { current: string }): AlbumSearch {
  const [q, setQ] = useState(typed?.current ?? '');
  const fresh = useRef(true);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<Album[]>([]);
  const [tries, setTries] = useState(0);

  // Search once typing pauses; a newer search cancels the older one.
  useEffect(() => {
    const term = q.trim();
    const pause = fresh.current ? 0 : 350;
    fresh.current = false;
    if (typed) typed.current = q;
    setFailed(false);
    setAsking(false);
    if (!term) {
      setResults([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    const ctl = new AbortController();
    const done = (r: Album[], bad = false) => {
      if (ctl.signal.aborted) return;
      const t1 = performance.now();
      used('search', { q: term.slice(0, 80), n: r.length, ms: Math.round((first || t1) - t0), all: Math.round(t1 - t0), bad: bad || undefined });
      setResults(r);
      setFailed(bad);
      setBusy(false);
      setAsking(false);
    };
    let t0 = 0;
    let first = 0;
    const t = window.setTimeout(() => {
      t0 = performance.now();
      const soFar = (r: Album[]) => {
        if (ctl.signal.aborted || !r.length) return;
        first ||= performance.now();
        setResults(r);
        setBusy(false);
        setAsking(true);
      };
      searchAlbums(term, ctl.signal, soFar).then((r) => done(r), () => done([], true));
    }, pause);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [q, typed, tries]);

  return { q, setQ, busy, asking, failed, results, retry: () => setTries((n) => n + 1) };
}

/** A field to type in, with a × once there's something in it. */
export function Field({ value, onChange, placeholder, label = placeholder, icon = 'search', autoFocus, className = '', onEnter }: {
  value: string; onChange: (v: string) => void; placeholder: string; label?: string; icon?: IconName; autoFocus?: boolean; className?: string; onEnter?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  return (
    <label className={`field ${className}`}>
      <Icon name={icon} size={20} stroke={2.1} />
      <input ref={input} type="search" enterKeyHint="search" placeholder={placeholder} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.metaKey && !e.ctrlKey && (onEnter ? onEnter() : e.currentTarget.blur())} autoComplete="off" autoCorrect="off" spellCheck={false} />
      {value && <IconButton icon="x" size={20} label="Clear" onClick={(e) => { e.preventDefault(); onChange(''); input.current?.focus(); }} />}
    </label>
  );
}

/** An album in a list, on black: its cover, its name, and one line about it. */
export function AlbumRow({ a, sub, onClick, children, on, big }: { a: Album; sub: ReactNode; onClick: (e: MouseEvent<HTMLElement>) => void; children?: ReactNode; on?: boolean; big?: boolean }) {
  return (
    <div className={`row${on ? ' on' : ''}${big ? ' big' : ''}`}>
      <Opens className="row-main" label={a.title} onClick={onClick}>
        <Cover album={a} size={big ? 60 : 56} />
        <span className="row-text"><span className="ellipsis">{a.title}</span><span className="sub ellipsis">{sub}</span></span>
      </Opens>
      {children}
    </div>
  );
}

export const byLine = (a: Album) => [a.artist, a.year].filter(Boolean).join(', ');

export function MarkButton({ a }: { a: Album }) {
  const { state } = useData();
  const saved = !!laterItem(state, state.me, a.id);
  return <IconButton icon="mark" className={`mark${saved ? ' on' : ''}`} filled={saved} aria-pressed={saved} label={saved ? 'Saved, tap to remove' : 'Save to Listen later'} onClick={() => toggleLater(a.id)} />;
}

/** An artist among the albums: four of their covers in the place of one. */
function ArtistRow({ artist: { name, albums }, logged }: { artist: Artist; logged: number }) {
  const covers = albums.filter((a) => a.art).slice(0, 4);
  return (
    <div className="row">
      <Opens className="row-main" label={`${name}, artist`} onClick={() => openArtist(name)}>
        {covers.length > 3 ? <span className="four">{covers.map((a) => <Cover key={a.id} album={a} size={28} />)}</span> : <Cover album={covers[0] ?? albums[0]} size={56} />}
        <span className="row-text"><span className="ellipsis">{name}</span><span className="sub ellipsis">Artist{logged > 0 && <>, <b>{logged} logged</b></>}</span></span>
        <span className="row-go"><Icon name="right" size={20} stroke={2.2} /></span>
      </Opens>
    </div>
  );
}

/** What the search found. Albums you've logged say when, and go to `onLogged` (the album itself). `artists`: they have rows of their own, and names open their page. */
export function AlbumResults({ search: s, onPick, onLogged = onPick, big, artists }: { search: AlbumSearch; onPick: (a: Album) => void; onLogged?: (a: Album, log: Log) => void; big?: boolean; artists?: boolean }) {
  const { state } = useData();
  const me = state.me;
  const logged = useMemo(() => {
    const m = new Map<string, Log>();
    for (const l of state.logs) if (l.userId === me && !(m.get(l.albumId) && m.get(l.albumId)!.date > l.date)) m.set(l.albumId, l);
    return m;
  }, [state.logs, me]);
  const { artists: who, after } = useMemo(() => (artists ? artistsIn(s.q, s.results) : { artists: [], after: 0 }), [artists, s.results]);
  const loggedOf = (name: string) => [...logged.keys()].filter((id) => nameKey(album(id).artist) === nameKey(name)).length;
  if (s.busy) return <div aria-busy="true" aria-label="Searching">{[170, 130, 190, 240, 150, 120].map((w, i) => <BoneRow key={i} w={w} />)}</div>;
  if (s.failed) return <div className="sorry" role="alert"><h2>Couldn’t search</h2><button type="button" className="btn" onClick={s.retry}>Try again</button></div>;
  if (!s.results.length) return <div className="empty" style={{ paddingTop: 80 }}><h2>Nothing called “{s.q.trim()}”</h2></div>;
  return (
    <div className="results" aria-busy={s.asking || undefined}>
      {s.asking && <BoneRow />}
      {s.results.flatMap((a, i) => {
        const log = logged.get(a.id);
        const day = laterItem(state, me, a.id)?.scheduledFor;
        const kind = a.kind === 'ep' ? ', EP' : a.kind === 'single' ? ', single' : '';
        const sub = log ? <b>Logged {fmtDay(log.date)}</b> : keptAs(state, me, a.id) ? <b>In reserve</b> : day && day >= todayKey() ? <b>{day === todayKey() ? 'Today' : fmtLong(day)}</b> : artists ? <By a={a} year after={kind} className="" /> : <>{byLine(a)}{kind}</>;
        const row = <AlbumRow key={a.id} a={a} big={big} sub={sub} onClick={() => { used('found', { i }); (log ? onLogged(a, log) : onPick(a)); }}><MarkButton a={a} /></AlbumRow>;
        if (i !== Math.min(after, s.results.length - 1)) return row;
        const names = who.map((x) => <ArtistRow key={`by ${x.name}`} artist={x} logged={loggedOf(x.name)} />);
        return after > i ? [row, ...names] : [...names, row];
      })}
    </div>
  );
}

/** The albums you already have lined up: the reserve if it's asked for, your friend's picks, then Listen later. Then the last ones they heard and you haven't. */
export function SavedAlbums({ onPick, picksOnly, reserve, big }: { onPick: (a: Album) => void; picksOnly?: boolean; reserve?: boolean; big?: boolean }) {
  const { state, ready } = useData();
  const me = state.me;
  const today = todayKey();
  // What was lined up when this opened: an album you save from their list stays where it is, instead of jumping up under your finger.
  const lined = useRef<Set<string> | null>(null);
  if (!ready) return <div aria-busy="true">{[170, 130, 190, 140].map((w, i) => <BoneRow key={i} w={w} />)}</div>;
  const recs = pendingRecs(state, me);
  const mine = state.later.filter((i) => i.userId === me);
  const kept = reserveOf(state, me);
  lined.current ??= new Set([...recs, ...mine, ...kept].map((x) => x.albumId));
  const known = new Set([...lined.current, ...state.logs.filter((l) => l.userId === me).map((l) => l.albumId)]);
  const theirs = picksOnly ? [] : [...new Set(state.logs
    .filter((l) => l.userId !== me && !known.has(l.albumId))
    .sort((x, y) => (x.date < y.date ? 1 : -1))
    .map((l) => l.albumId))].slice(0, 8);
  const later = picksOnly ? [] : mine
    .filter((i) => !recs.some((r) => r.albumId === i.albumId) && !theirs.includes(i.albumId))
    // Ones without a day first, newest on top; then what's planned.
    .sort((x, y) => (x.scheduledFor ?? '').localeCompare(y.scheduledFor ?? '') || (x.addedAt < y.addedAt ? 1 : -1));
  const pick = (from: string, a: Album) => () => {
    used('chosen', { from });
    onPick(a);
  };
  return (
    <>
      {reserve && kept.length > 0 && <section aria-label="Reserve"><h2 className="list-head">Reserve</h2>{kept.map((k) => {
        const a = album(k.albumId);
        return <AlbumRow key={k.id} a={a} big={big} sub={<span className="res-sub"><Stars rating={k.rating} size={14} />Heard {fmtDay(k.createdAt.slice(0, 10))}</span>} onClick={pick('reserve', a)} />;
      })}</section>}
      {recs.length > 0 && <section aria-label={`From ${userName(friendOf(me))}`}><h2 className="list-head">From {userName(friendOf(me))}</h2>{recs.map((r) => {
        const a = album(r.albumId);
        return <AlbumRow key={r.id} a={a} big={big} sub={r.note ? `“${r.note}”` : byLine(a)} onClick={pick('picks', a)} />;
      })}</section>}
      {later.length > 0 && <section aria-label="Listen later"><h2 className="list-head">Listen later</h2>{later.map((i) => {
        const a = album(i.albumId);
        const d = i.scheduledFor;
        return <AlbumRow key={i.id} a={a} big={big} sub={d ? <>{a.artist}, <b>{d === today ? 'today' : d < today ? fmtDay(d) : fmtLong(d)}</b></> : byLine(a)} onClick={pick('later', a)} />;
      })}</section>}
      {theirs.length > 0 && <section aria-label={`${userName(friendOf(me))} logged`}><h2 className="list-head">{userName(friendOf(me))} logged</h2>{theirs.map((id) => {
        const a = album(id);
        return <AlbumRow key={id} a={a} big={big} sub={byLine(a)} onClick={pick('theirs', a)}><MarkButton a={a} /></AlbumRow>;
      })}</section>}
    </>
  );
}
