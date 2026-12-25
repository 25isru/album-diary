import { album } from '../data/albums';
import { fmtLong, parseKey, weekdayShort } from '../data/dates';
import { useSize } from '../data/media';
import { friendOf, hasNoDay, todayKey, useData } from '../data/store';
import { MarkButton } from '../components/AlbumPicker';
import { Cover } from '../components/Cover';
import { coverGrid, Covers } from '../components/Covers';
import { LaterBones, PickBlock, Picks, WhoseLater } from '../components/LaterParts';
import { By, openAlbum, Opens } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { Empty } from '../components/ui';
import { useGrow } from '../components/useGrow';

/** Your friend's list, to look at and to save from: your picks that are still waiting there, what's coming up, and what has no day yet. */
export function TheirLater() {
  const { state, ready } = useData();
  const { bp, w } = useSize();
  const friend = friendOf(state.me);
  const today = todayKey();
  const wide = bp === 'desktop';
  const theirs = state.later.filter((i) => i.userId === friend);
  const coming = theirs.filter((i) => i.scheduledFor && i.scheduledFor >= today).sort((a, b) => (a.scheduledFor! < b.scheduledFor! ? -1 : 1));
  const undated = theirs.filter((i) => hasNoDay(i, today)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const picks = state.recs.filter((r) => r.from === state.me && r.status === 'pending' && !theirs.some((i) => i.albumId === r.albumId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const grid = coverGrid(bp, wide ? Math.floor(w / 2) : w, 103);
  const { pad } = grid;
  const { count, end } = useGrow(undated.length, grid.n * 8, grid.n * 6);

  const bar = <TitleBar title="Listen later"><WhoseLater /></TitleBar>;
  if (!ready) return <Page bar={bar} busy label="Loading the list"><LaterBones pad={pad} grid={grid} /></Page>;
  if (!theirs.length && !picks.length) return <Page bar={bar}><Empty title="Nothing saved yet" top={bp === 'phone' ? 210 : 260} /></Page>;

  const days = (
    <section aria-label="Coming up">
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>Coming up</h2>
      {coming.map((i) => {
        const a = album(i.albumId);
        const d = i.scheduledFor!;
        return (
          <div key={i.id} className="day-row" style={{ paddingInline: pad }}>
            <Opens className="day-main" label={`${fmtLong(d)}, ${a.title}`} onClick={() => openAlbum(a.id)}>
              <span className={`day-box${d === today ? ' today' : ''}`}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></span>
              <Cover album={a} size={56} slot="later" /><span className="row-text"><span className="ellipsis">{a.title}</span><By a={a} className="sub" /></span>
            </Opens>
            <MarkButton a={a} />
          </div>
        );
      })}
      {!coming.length && <p className="no-days" style={{ paddingInline: pad }}>Nothing planned</p>}
    </section>
  );
  const waiting = (
    <section aria-label="No day yet" className="waiting">
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>No day yet</h2>
      {undated.length ? <Covers grid={grid} slot="later" rowGap={grid.gap} items={undated.slice(0, count).map((i) => ({ key: i.id, a: album(i.albumId), label: `${album(i.albumId).title}, ${album(i.albumId).artist}` }))} />
        : <p className="no-days" style={{ paddingInline: pad }}>Nothing saved</p>}
      {end && <div ref={end} />}
    </section>
  );
  return (
    <Page bar={bar} className={wide ? 'later wide' : 'later'}>
      <Picks recs={picks} w={w} wide={wide}>{(r, width) => <PickBlock key={r.id} rec={r} who="Your pick" label={`Your pick, ${album(r.albumId).title}`} w={width} big={bp !== 'phone'} />}</Picks>
      {wide ? <div className="later-cols">{days}{waiting}</div> : <>{days}{waiting}</>}
    </Page>
  );
}
