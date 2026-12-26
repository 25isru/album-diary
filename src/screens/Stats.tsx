import { useMemo } from 'react';
import { album } from '../data/albums';
import { MONTHS, YEAR } from '../data/dates';
import { useSize } from '../data/media';
import { pack } from '../data/pack';
import { setPrefs, showLibrary, usePref } from '../data/prefs';
import { factsOf, fresh, type Facts } from '../data/stats';
import { heardPicks } from '../data/picks';
import { friendOf, openSheet, todayKey, useData, userName } from '../data/store';
import type { State } from '../data/types';
import { go } from '../router';
import { openAlbum, openLog } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { bars, cols, names, nums, one, split, tracks, wall, type Piece, type Setting } from '../components/pieces';
import { monthMoods, moods } from '../components/MoodMap';
import { YearPicture } from '../components/Tiny';
import { Bone, say, under, Words } from '../components/ui';
import { LibraryTabs } from './Library';
import { openMonth } from './Month';

export function Stats() {
  const { state, ready } = useData();
  const { w } = useSize();
  const me = state.me;
  const friend = friendOf(me);
  const [showFriend] = usePref('statsFriend');
  const who = showFriend ? friend : me;
  const today = todayKey();
  const cols_ = w >= 960 ? 12 : w >= 600 ? 6 : 2;
  const pad = w >= 960 ? 28 : w >= 600 ? 24 : 16;

  const facts = useMemo(() => factsOf(state, who, today), [state, who, today]);
  const pieces = useMemo(() => (ready && facts.logs.length ? piecesOf(facts, state, who === me, userName(friend), today, { phone: cols_ === 2, pad }) : []), [facts, ready, state, who, me, friend, today, cols_, pad]);
  const rows = useMemo(() => pack(pieces, w, cols_), [pieces, w, cols_]);

  const bar = (
    <TitleBar title={<LibraryTabs on="stats" />}>
      <Words label="Whose stats" value={who === me ? 'me' : 'friend'} onChange={(v) => { setPrefs({ statsFriend: v === 'friend', libraryWho: v, librarySort: '', libraryRating: null, libraryMood: null }); window.scrollTo(0, 0); }} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friend) }]} />
    </TitleBar>
  );
  if (!ready) {
    return (
      <Page bar={bar} busy label="Loading your stats">
        <div style={{ padding: `14px ${pad}px 18px` }}><Bone w={178} h={88} /></div>
        <Bone h={Math.round((w * 12) / 31)} />
        <div style={{ padding: `26px ${pad}px 14px` }}><Bone w={230} h={22} /></div>
        {[0, 1, 2].map((i) => <Bone key={i} h={78} style={{ marginBottom: 2 }} />)}
      </Page>
    );
  }

  const n = facts.logs.length;
  const wide = cols_ === 12;
  const k = w / 1208;
  const picture = wide ? Math.round(w * 0.675) : w;
  // Three digits have to fit too.
  const size = wide ? Math.min(210 * k, 290) : cols_ === 6 ? Math.min(230, w * 0.26) : Math.min(140, w * 0.318);
  const lines = n ? [
    `${facts.run} day${facts.run === 1 ? '' : 's'} in a row`,
    facts.missed ? `${facts.missed} missed` : 'None missed',
    facts.average === null ? '' : `${facts.average.toFixed(1)} average${facts.seen.length < n ? ` of ${facts.seen.length} shown` : ''}`
  ] : ['albums', '', ''];
  const picture_ = <a href="#/year" className="flat" aria-label="The year, day by day" onClick={() => setPrefs({ todayFriend: who !== me })}><YearPicture who={who} w={picture} /></a>;
  const rest = lines.slice(1).filter(Boolean);
  const words = <div className="count-by"><b>{lines[0]}</b>{wide ? rest.length > 0 && <span>{rest.join(', ')}</span> : rest.map((x) => <span key={x}>{x}</span>)}</div>;
  const figure = <span className="count" style={{ fontSize: size, letterSpacing: size > 150 ? '-0.07em' : undefined }}>{n}</span>;

  return (
    <Page bar={bar}>
      {wide ? <div className="stats-top"><div style={{ width: w - picture, padding: `0 ${pad}px` }}>{figure}{words}</div>{picture_}</div>
        : <><div className={`count-row${cols_ === 6 ? ' big' : ''}`} style={{ padding: `4px ${pad}px 12px` }}>{figure}{words}</div>{picture_}</>}
      {n ? rows.map((r) => (
        <div key={r.cells.map((c) => pieces[c.i].key).join()} className="stat-row" style={{ height: r.h }}>
          {r.cells.map(({ i, c }) => {
            const width = c === cols_ ? w : (w / cols_) * c;
            return <section key={pieces[i].key} className="stat" style={{ width }}>{pieces[i].draw(width, r.h)}</section>;
          })}
        </div>
      )) : <div style={{ padding: `24px ${pad}px` }}>{who === me ? <button type="button" className="btn" onClick={() => openSheet({ kind: 'log' })}>Log your first album</button> : <p className="soft">{userName(friend)} hasn’t logged anything yet</p>}</div>}
    </Page>
  );
}

/** The stats there's something to say for, the most interesting right now first. */
function piecesOf(f: Facts, state: State, mine: boolean, friend: string, today: string, s: Setting): Piece[] {
  const n = f.logs.length;
  const who = mine ? 'me' as const : 'friend' as const;
  const library = (patch: Parameters<typeof showLibrary>[0] = {}) => {
    showLibrary({ libraryWho: who, ...patch });
    go('/library');
  };
  const out: { p: Piece; score: number }[] = [];
  const add = (score: number, p: Piece) => out.push({ p, score });
  const logAlbums = (logs: { albumId: string }[]) => [...new Set(logs.map((l) => l.albumId))].map(album);
  const lastOf = (of: (id: string) => boolean) => f.logs.filter((l) => of(l.albumId)).at(-1)?.date ?? '';

  if (f.month) {
    const { m, average, logs } = f.month;
    // It means most when that month has just ended.
    const ended = Number(today.slice(5, 7)) - 1 === m + 1 && Number(today.slice(8)) <= 10;
    add(8 + (ended ? 2 : 0), wall(s, 'month', MONTHS[m], `${mine ? 'Your best' : 'Best'} month, ${average.toFixed(1)} on average`, logAlbums(logs), () => {
      setPrefs({ todayFriend: !mine });
      openMonth(YEAR * 12 + m);
    }, (a) => openAlbum(a.id)));
  }
  if (f.talked) {
    const { log } = f.talked;
    add(7 + 1.5 * fresh(state.comments.filter((c) => c.logId === log.id).map((c) => c.createdAt.slice(0, 10)).sort().at(-1) ?? '', today), one(s, 'talked', 'Most comments', album(log.albumId), String(f.talked.n), () => openLog(log.id)));
  }
  // Only the ones where you've seen both ratings.
  if (mine && f.apart.length >= 2) {
    const top = f.apart.slice(0, 3);
    add(6.8 + 1.5 * fresh(top.map((x) => (x.mine.date > x.theirs.date ? x.mine.date : x.theirs.date)).sort().at(-1)!, today), split(s, 'split', `You and ${friend} disagree`, top, friend, () => library({ libraryWho: 'both', librarySort: 'apart' }), (a) => openAlbum(a.id)));
  }
  const sent = heardPicks(state, mine ? state.me : friendOf(state.me));
  if (sent.heard.length >= 4) {
    add(5.2 + 1.5 * fresh(sent.heard[0].createdAt.slice(0, 10), today), wall(s, 'picks', String(sent.heard.length), mine ? `of your ${sent.all} picks heard by ${friend}` : `of ${friend}’s ${sent.all} picks heard by you`, logAlbums(sent.heard), null, (a) => openLog(sent.heard.find((l) => l.albumId === a.id)!.id)));
  }
  const felt = f.seen.filter((l) => l.mood.length);
  if (felt.length >= 10) {
    add(6.6, moods(s, 'moods', `Moods in ${YEAR}`, felt, monthMoods(felt, today), today, (m) => {
      setPrefs({ todayFriend: !mine });
      openMonth(YEAR * 12 + m);
    }));
  }
  const favs = f.seen.filter((l) => l.favTrack).reverse();
  if (favs.length >= 3) add(6.5, tracks(s, 'tracks', 'Favourite tracks', favs, () => go('/tracks')));
  if (f.genres.length >= 3 && f.genres[0].n >= 2) {
    add(6 + (6 * f.genres[0].n) / n, bars(s, 'genres', 'Genres', f.genres.slice(0, 9), () => library(), (g) => library({ libraryGenre: g })));
  }
  if (f.shown >= 5 && f.ratings.length >= 3) {
    add(6, cols(s, 'ratings', 'Ratings', f.ratings, say, (r) => `${say(r)} stars`,
      (e) => openSheet({ kind: 'ratings', who: mine ? state.me : friendOf(state.me), counts: new Map(f.ratings.map((r) => [r.name, r.n])), run: (r) => library({ libraryRating: r }), at: under(e) }), (r) => library({ libraryRating: r }), f.shown < f.albums ? `${f.shown} of ${f.albums} shown` : undefined));
  }
  if (logAlbums(f.five).length >= 4) {
    add(5.4 + fresh(f.five[0].date, today), wall(s, 'five', String(f.five.length), 'five-star albums', logAlbums(f.five), () => library({ libraryRating: 5 }), (a) => openAlbum(a.id)));
  } else if (f.best && n >= 3) {
    add(8, one(s, 'best', n < 30 ? 'Highest so far' : 'Highest', album(f.best.albumId), f.best.rating, () => openAlbum(f.best!.albumId)));
  }
  if (f.artists.length >= 3) {
    const top = f.artists[0];
    add(4.6 + (20 * top.n) / n + 0.8 * fresh(lastOf((id) => album(id).artist === top.name), today), names(s, 'artists', 'Artists', f.artists.slice(0, 7), () => library({ librarySort: 'artist' }), (a) => go(`/artist/${encodeURIComponent(a)}`)));
  }
  if (n >= 10 && f.decades.length >= 3) {
    add(4.5, cols(s, 'decades', 'Decades', f.decades, (d) => `${String(d % 100).padStart(2, '0')}s`, (d) => `${d}s`, () => library(), (d) => library({ libraryDecade: d })));
  }
  if (f.oldest && f.newest && f.oldest !== f.newest && album(f.oldest.albumId).year !== album(f.newest.albumId).year) {
    const [old, last] = [album(f.oldest.albumId), album(f.newest.albumId)];
    add(4 + fresh(f.oldest.date, today), one(s, 'oldest', 'Oldest', old, String(old.year), () => openAlbum(old.id)));
    add(3 + fresh(f.newest.date, today), one(s, 'newest', 'Newest', last, String(last.year), () => openAlbum(last.id)));
  }
  const figures: [string | number, string][] = [
    [f.hours, f.hours === 1 ? 'hour' : 'hours'],
    ...(f.again ? [[n - f.again, 'first listens'], [f.again, 'heard before']] as [number, string][] : []),
    ...(f.longest > f.run ? [[f.longest, 'days, longest run']] as [number, string][] : []),
    ...(mine && f.same > 1 ? [[f.same, `rated the same as ${friend}`]] as [number, string][] : f.both ? [[f.both, 'logged by you both']] as [number, string][] : [])
  ];
  if (f.hours && figures.length > 1) add(3.4, nums(s, 'nums', figures));
  if (f.year) add(2.6, wall(s, 'year', String(f.year.year), `${mine ? 'your' : 'their'} biggest year, ${f.year.albums.length} albums`, f.year.albums, () => library({ libraryDecade: Math.floor(f.year!.year / 10) * 10 }), (a) => openAlbum(a.id)));
  return out.sort((a, b) => b.score - a.score).map((x) => x.p);
}
