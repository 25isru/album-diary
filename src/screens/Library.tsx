import { useMemo, useState, type MouseEvent } from 'react';
import { album, norm } from '../data/albums';
import { genresOf } from '../data/genres';
import { wordAt } from '../data/mood';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { shapeOf } from '../data/shape';
import { setPrefs, usePrefs, type LibrarySort } from '../data/prefs';
import { friendJoined, friendOf, isHidden, openSheet, useData, userName, type Option } from '../data/store';
import type { Album, Log } from '../data/types';
import { go, toTop } from '../router';
import { Field } from '../components/AlbumPicker';
import { Covers, CoverSize, useCoverGrid } from '../components/Covers';
import { Icon } from '../components/Icon';
import { Page, TitleBar } from '../components/Page';
import { Bone, Chip, Empty, say, Stars, under, Words } from '../components/ui';
import { useGrow } from '../components/useGrow';

/** Albums and Stats: two titles, one tab. */
export function LibraryTabs({ on }: { on: 'albums' | 'stats' }) {
  const t = (id: 'albums' | 'stats', text: string, to: string) => (id === on ? <h1 className="on">{text}</h1> : <a href={`#${to}`}>{text}</a>);
  return <div className="two-titles">{t('albums', 'Albums', '/library')}{t('stats', 'Stats', '/stats')}</div>;
}

export interface Shelf {
  a: Album;
  /** The latest log of it by whoever's library this is. */
  log: Log;
  /** With both of you: your friend's latest. */
  other?: Log;
}

/** Everyone's albums, once each, with their latest rating. */
export function shelvesOf(logs: Log[], who: string): Map<string, Log> {
  const m = new Map<string, Log>();
  for (const l of logs) if (l.userId === who && !(m.has(l.albumId) && m.get(l.albumId)!.date >= l.date)) m.set(l.albumId, l);
  return m;
}

const SORTS: Record<LibrarySort, string> = { apart: 'Furthest apart', high: 'Highest first', low: 'Lowest first', new: 'Newest first', old: 'Oldest first', artist: 'Artist A to Z' };
const decadeOf = (a: Album) => (a.year ? Math.floor(a.year / 10) * 10 : null);
const artistKey = (a: Album) => norm(a.artist).replace(/^the /, '');

export function Library() {
  const { state, ready } = useData();
  const { bp, w, h } = useSize();
  // In a square panel it's about the covers: what you narrow it down by only shows once you have.
  const small = !!usePanel() && shapeOf(w, h) === 'small';
  const p = usePrefs();
  const [q, setQ] = useState('');
  const me = state.me;
  const friend = friendOf(me);
  const name = userName(friend);
  const phone = bp === 'phone';
  const both = p.libraryWho === 'both' && friendJoined();
  const who = p.libraryWho === 'friend' ? friend : me;
  const grid = useCoverGrid(bp, w);

  const all = useMemo<Shelf[]>(() => {
    const mine = shelvesOf(state.logs, who);
    const theirs = both ? shelvesOf(state.logs, friend) : null;
    return [...mine.values()].filter((l) => !theirs || theirs.has(l.albumId)).map((log) => ({ a: album(log.albumId), log, other: theirs?.get(log.albumId) }));
  }, [state, who, both, friend]);

  const hidden = (x: Shelf) => isHidden(state, x.log, me);
  const moodsOf = (x: Shelf) => (hidden(x) ? [] : [...new Set(x.log.mood.map((m) => wordAt(m.x, m.y)))]);
  const words = norm(q).split(' ').filter(Boolean);
  const fits = (x: Shelf, skip?: 'decade' | 'genre' | 'rating' | 'mood') =>
    (skip === 'decade' || p.libraryDecade === null || decadeOf(x.a) === p.libraryDecade)
    && (skip === 'genre' || p.libraryGenre === null || genresOf(x.a).includes(p.libraryGenre))
    && (skip === 'rating' || both || p.libraryRating === null || (!hidden(x) && x.log.rating === p.libraryRating))
    && (skip === 'mood' || both || p.libraryMood === null || moodsOf(x).includes(p.libraryMood))
    && (!words.length || words.every((t) => norm(`${x.a.title} ${x.a.artist}`).includes(t)));

  const narrowed = p.libraryDecade !== null || p.libraryGenre !== null || p.libraryRating !== null || p.libraryMood !== null;
  const sort: LibrarySort = p.librarySort && (both || p.librarySort !== 'apart') ? p.librarySort : both ? 'apart' : narrowed && who === me ? 'high' : 'new';
  const recent = (x: Shelf, y: Shelf) => (x.log.date < y.log.date ? 1 : -1);
  const apart = (x: Shelf) => (isHidden(state, x.other!, me) ? -1 : Math.abs(x.log.rating - x.other!.rating));
  const rate = (x: Shelf, none: number) => (hidden(x) ? none : x.log.rating); // hidden ones go last, whichever way
  const order: Record<LibrarySort, (x: Shelf, y: Shelf) => number> = {
    new: recent,
    old: (x, y) => recent(y, x),
    high: (x, y) => rate(y, -1) - rate(x, -1) || recent(x, y),
    low: (x, y) => rate(x, 9) - rate(y, 9) || recent(x, y),
    artist: (x, y) => artistKey(x.a).localeCompare(artistKey(y.a)) || x.a.year - y.a.year,
    apart: (x, y) => (both ? apart(y) - apart(x) : 0) || recent(x, y)
  };
  const shown = all.filter((x) => fits(x)).sort(order[sort]);
  const { count, end } = useGrow(shown.length, grid.n * (phone ? 9 : 7), grid.n * 6);

  // --- narrowing it down

  /** What there is to choose from, with how many albums each one leaves. */
  const count_ = <T extends string | number>(skip: 'decade' | 'genre' | 'rating' | 'mood', of: (x: Shelf) => (T | null)[]) => {
    const m = new Map<T, number>();
    for (const x of all) if (fits(x, skip)) for (const v of of(x)) if (v !== null) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m];
  };
  const choose = (title: string, options: () => Option[]) => (e: MouseEvent<HTMLButtonElement>) => openSheet({ kind: 'choose', title, options: options(), at: under(e) });
  const chips = (
    <div className="chips">
      {both && <Chip text="Both of you" on onOpen={() => {}} onClear={() => setPrefs({ libraryWho: 'me', librarySort: '' })} />}
      <Chip text={p.libraryDecade === null ? 'Decade' : `${p.libraryDecade}s`} on={p.libraryDecade !== null} onClear={() => setPrefs({ libraryDecade: null })}
        onOpen={choose('Decade', () => count_('decade', (x) => [decadeOf(x.a)]).sort((x, y) => y[0] - x[0]).map(([d, n]) => ({ label: `${d}s`, note: n, run: () => setPrefs({ libraryDecade: d }) })))} />
      <Chip gives text={p.libraryGenre ?? 'Genre'} on={p.libraryGenre !== null} onClear={() => setPrefs({ libraryGenre: null })}
        onOpen={choose('Genre', () => count_('genre', (x) => genresOf(x.a)).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([g, n]) => ({ label: g, note: n, run: () => setPrefs({ libraryGenre: g }) })))} />
      {!both && <Chip text={p.libraryRating === null ? 'Rating' : `${say(p.libraryRating)} star${p.libraryRating > 1 ? 's' : ''}`} on={p.libraryRating !== null} onClear={() => setPrefs({ libraryRating: null })}
        onOpen={(e) => openSheet({ kind: 'ratings', who, counts: new Map(count_('rating', (x) => [hidden(x) ? null : x.log.rating])), run: (libraryRating) => setPrefs({ libraryRating }), at: under(e) })} />}
      {!both && <Chip text={p.libraryMood ?? 'Mood'} on={p.libraryMood !== null} onClear={() => setPrefs({ libraryMood: null })}
        onOpen={(e) => openSheet({ kind: 'moods', counts: new Map(count_('mood', moodsOf)), run: (libraryMood) => setPrefs({ libraryMood }), at: under(e) })} />}
    </div>
  );
  const sorts = (Object.keys(SORTS) as LibrarySort[]).filter((s) => both || s !== 'apart');
  const sorting = (
    <button type="button" className="sort" onClick={(e) => openSheet({ kind: 'choose', title: 'Sort', at: under(e, true, 220), options: sorts.map((s) => ({ label: SORTS[s], on: s === sort, run: () => setPrefs({ librarySort: s }) })) })}>
      {SORTS[sort]}<Icon name="down" size={14} stroke={2.4} />
    </button>
  );
  const n = shown.length;
  const total = <span className="total" aria-live="polite">{n} album{n === 1 ? '' : 's'}{both && <>, <span className="amber-text">you</span> and {name}</>}</span>;
  const field = <Field value={q} onChange={setQ} placeholder={who === me ? 'Search your albums' : `Search ${name}’s albums`} />;

  const bar = (
    <TitleBar title={<LibraryTabs on="albums" />}>
      {!phone && <CoverSize />}
      <Words label="Whose albums" value={both ? 'both' : p.libraryWho === 'friend' ? 'friend' : 'me'} onChange={(v) => { setPrefs({ libraryWho: v, statsFriend: v === 'friend', librarySort: '', libraryRating: null, libraryMood: null }); toTop(); }}
        options={[{ id: 'me', text: 'You' }, { id: 'friend', text: name }]} />
    </TitleBar>
  );
  if (ready && !all.length && !both) {
    return (
      <Page bar={bar}>
        <Empty title="No albums yet" top={phone ? 210 : 260}>{who === me && <button type="button" className="btn" onClick={() => openSheet({ kind: 'log' })}>Log your first</button>}</Empty>
      </Page>
    );
  }

  const cell = Math.floor((grid.cell - 8) / 5);
  const under_ = (x: Shelf) => (both
    ? <span className="two-numbers"><span className="amber-text">{say(x.log.rating)}</span><span>{isHidden(state, x.other!, me) ? <Icon name="eye" size={16} /> : say(x.other!.rating)}</span></span>
    : hidden(x) ? <span className="hid"><Icon name="eye" size={18} /></span> : <Stars rating={x.log.rating} size={Math.min(phone && grid.n > 3 ? 14 : Math.max(16, Math.min(24, Math.round(grid.cell / 8))), cell)} />);

  return (
    <Page bar={bar} busy={!ready} label={ready ? undefined : 'Loading your albums'}>
      <div className="lib-top" style={{ paddingInline: grid.pad }}>
        {bp === 'tablet' && w < 680 ? <><div className="lib-line">{field}{total}</div><div className="lib-line">{chips}{n > 1 && sorting}</div></>
          : small ? <>{field}{(narrowed || both) && chips}</>
          : phone ? <>{field}{chips}<div className="lib-line">{ready && <>{total}{n > 1 && sorting}</>}</div></>
          : bp === 'tablet' && w < 860 ? <><div className="lib-line">{field}{chips}</div><div className="lib-line">{total}{n > 1 && sorting}</div></>
          : <div className="lib-line one">{field}{chips}{total}{n > 1 && sorting}</div>}
      </div>
      {!ready ? <div className="covers" style={{ '--n': grid.n, gap: `36px ${grid.gap}px`, padding: `0 ${grid.pad}px` } as React.CSSProperties}>{Array.from({ length: grid.n * 5 }, (_, i) => <Bone key={i} h="auto" style={{ aspectRatio: '1' }} />)}</div>
        : !n ? (
          <Empty title={q.trim() ? <>{who === me ? 'You haven’t' : `${name} hasn’t`} logged<br />“{q.trim()}”</> : 'Nothing like that yet'} top={90}>
            {q.trim() && who === me ? <button type="button" className="btn" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}>Search all albums</button>
              : narrowed && <button type="button" className="btn" onClick={() => setPrefs({ libraryDecade: null, libraryGenre: null, libraryRating: null, libraryMood: null })}>Show all</button>}
          </Empty>
        ) : <Covers grid={grid} slot="lib" items={shown.slice(0, count).map((x) => ({ key: x.log.id, a: x.a, under: under_(x), label: `${x.a.title}, ${x.a.artist}` }))} />}
      {end && <div ref={end} />}
    </Page>
  );
}
