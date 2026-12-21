import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { album, searchCatalog } from '../data/catalog';
import { fmtShort } from '../data/dates';
import { friendOf, laterItem, pendingRecs, todayKey, useStore, userName } from '../data/store';
import { pickDay, toggleLater } from '../data/actions';
import type { Album } from '../data/types';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { Sk, SkRow } from './ui';

interface Props {
  onPick: (a: Album) => void;
  /** Label of the pill on each row. Leave out for rows that are just tappable. */
  action?: string;
  autoFocus?: boolean;
  /** Row to mark as chosen. */
  selectedId?: string | null;
  /** Listen later and Schedule buttons on each row. */
  quickActions?: boolean;
}

interface Item {
  a: Album;
  sub: ReactNode;
}

/** Search box plus the albums you already have lined up. Used by logging and Search. */
export function AlbumPicker({ onPick, action, autoFocus = false, selectedId, quickActions = false }: Props) {
  const { state, ui } = useStore();
  const me = state.me;
  const friend = userName(friendOf(me));
  const today = todayKey();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Album[]>([]);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  // Fake network latency, so the searching state is real.
  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    const t = window.setTimeout(() => {
      setResults(searchCatalog(q));
      setBusy(false);
    }, 350);
    return () => window.clearTimeout(t);
  }, [q]);

  const { picks, later } = useMemo(() => {
    const recs = pendingRecs(state, me);
    const picks: Item[] = recs.map((r) => {
      const a = album(r.albumId);
      return { a, sub: <span className="blue">{r.note ? `“${r.note}”` : a.artist}</span> };
    });
    const later: Item[] = state.later
      .filter((i) => i.userId === me && !recs.some((r) => r.albumId === i.albumId))
      .sort((x, y) => (x.scheduledFor ?? 'z').localeCompare(y.scheduledFor ?? 'z') || (x.addedAt < y.addedAt ? 1 : -1))
      .map((i) => {
        const a = album(i.albumId);
        const d = i.scheduledFor;
        const sub = d === today
          ? <>{a.artist} · <span className="amber">Today</span></>
          : d && d > today
            ? <>{a.artist} · {fmtShort(d)}</>
            : i.source === 'rec'
              ? <>{a.artist} · <span className="blue">Picked by {friend}</span></>
              : i.source === 'feed'
                ? <>{a.artist} · <span className="blue">Saved from {friend}’s feed</span></>
                : a.artist;
        return { a, sub };
      });
    return { picks, later };
  }, [state, me, friend, today]);

  const loggedByMe = (id: string) => state.logs.some((l) => l.userId === me && l.albumId === id);

  const row = ({ a, sub }: Item) => {
    const on = a.id === selectedId;
    if (quickActions) {
      const saved = laterItem(state, me, a.id);
      const day = saved?.scheduledFor && saved.scheduledFor >= today ? saved.scheduledFor : null;
      return (
        <div key={a.id} className="row-wrap quick">
          <button type="button" className="row" onClick={() => onPick(a)}>
            <Cover album={a} size={48} />
            <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
              <span className="meta ellipsis">{sub}</span>
            </span>
          </button>
          <div className="row-acts">
            <button type="button" className={`row-icon${saved ? ' on' : ''}`} aria-pressed={!!saved} onClick={() => toggleLater(a.id)}
              aria-label={saved ? `Remove ${a.title} from Listen later` : `Add ${a.title} to Listen later`} title={saved ? 'Remove from Listen later' : 'Add to Listen later'}>
              <Icon name="later" size={20} filled={!!saved} />
            </button>
            <button type="button" className={`row-icon${day ? ' on' : ''}`} onClick={() => pickDay(a.id)}
              aria-label={day ? `${a.title} is scheduled for ${fmtShort(day)}. Change day` : `Schedule ${a.title}`} title={day ? `Scheduled for ${fmtShort(day)}` : 'Schedule'}>
              <Icon name={day ? 'calendarCheck' : 'calendarPlus'} size={20} />
            </button>
          </div>
        </div>
      );
    }
    return (
      <button key={a.id} type="button" className={`row${on ? ' picked' : ''}`} aria-current={on || undefined} onClick={() => onPick(a)}>
        <Cover album={a} size={48} />
        <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
          <span className="meta ellipsis">{sub}</span>
        </span>
        {on ? (
          <span className="pick-check" aria-hidden="true"><Icon name="check" size={16} stroke={2.6} /></span>
        ) : action && <span className="btn btn-glass btn-sm" aria-hidden="true">{action}</span>}
      </button>
    );
  };

  const section = (label: string, items: Item[]) => items.length > 0 && (
    <section className="section" aria-label={label}>
      <div className="section-head"><span className="caps">{label}</span></div>
      <div className="list">{items.map(row)}</div>
    </section>
  );

  return (
    <>
      <div className="search">
        <Icon name="search" size={20} />
        <input ref={input} className="field" type="search" enterKeyHint="search" placeholder="Search any album" aria-label="Search albums"
          value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} />
        {q && (
          <button type="button" className="icon-btn quiet" aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }}
            style={{ position: 'absolute', right: 2, top: 2 }}>
            <Icon name="close" size={16} stroke={2} />
          </button>
        )}
      </div>

      {q.trim() ? (
        <section className="section" aria-label="Results" aria-busy={busy}>
          <div className="section-head"><span className="caps">{busy ? `Searching for “${q.trim()}”…` : results.length ? 'Albums' : `No results for “${q.trim()}”`}</span></div>
          {busy ? (
            <div className="list">{[0, 1, 2].map((i) => <SkRow key={i} />)}</div>
          ) : results.length > 0 && (
            <div className="list">
              {results.map((a) => {
                const d = state.later.find((i) => i.userId === me && i.albumId === a.id)?.scheduledFor;
                const when = d && d >= today ? <> · <span className={d === today ? 'amber' : undefined}>{d === today ? 'Today' : fmtShort(d)}</span></> : null;
                return row({ a, sub: <>{a.artist} · {a.year}{loggedByMe(a.id) ? ' · Logged' : ''}{when}</> });
              })}
            </div>
          )}
        </section>
      ) : !ui.ready ? (
        <section className="section" aria-hidden="true">
          <Sk w={140} h={12} />
          <div className="list">{[0, 1, 2, 3].map((i) => <SkRow key={i} />)}</div>
        </section>
      ) : (
        <>
          {section(`Picks from ${friend}`, picks)}
          {section('Listen later', later)}
        </>
      )}
    </>
  );
}
