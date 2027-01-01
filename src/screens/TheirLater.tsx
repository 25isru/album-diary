import { album } from '../data/albums';
import { fmtLong, parseKey, weekdayShort } from '../data/dates';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { asLog, friendOf, hasNoDay, isHidden, RESERVED, reserveOf, reserving, todayKey, useData } from '../data/store';
import type { Log } from '../data/types';
import { MarkButton } from '../components/AlbumPicker';
import { Cover } from '../components/Cover';
import { Covers, CoverSize, fiveGrid, starsUnder, useCoverGrid } from '../components/Covers';
import { useSplit } from '../components/Edge';
import { Icon } from '../components/Icon';
import { LaterBones, PickBlock, Picks, WhoseLater } from '../components/LaterParts';
import { By, openAlbum, openLog, Opens } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { Empty, Stars } from '../components/ui';
import { useGrow } from '../components/useGrow';
import { LaterRow, lowShape } from '../panels/Later';

/** Your friend's list, to look at and to save from: your picks that are still waiting there, what's coming up, the reserve, and what has no day yet. */
export function TheirLater() {
  const { state, ready } = useData();
  const { bp, w, h } = useSize();
  const inPanel = usePanel();
  const low = inPanel && lowShape(w, h);
  const friend = friendOf(state.me);
  const today = todayKey();
  const wide = bp === 'desktop';
  const theirs = state.later.filter((i) => i.userId === friend);
  // Planned, or rated ahead of its day.
  const coming: { id: string; albumId: string; day: string; log?: Log }[] = [
    ...theirs.filter((i) => i.scheduledFor && i.scheduledFor >= today).map((i) => ({ id: i.id, albumId: i.albumId, day: i.scheduledFor! })),
    ...state.logs.filter((l) => l.userId === friend && l.date > today).map((log) => ({ id: log.id, albumId: log.albumId, day: log.date, log }))
  ].sort((a, b) => (a.day < b.day ? -1 : 1));
  const kept = reserveOf(state, friend);
  const free = reserving(today) && friend ? Math.max(0, RESERVED - kept.length) : 0;
  const undated = theirs.filter((i) => hasNoDay(i, today)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const picks = state.recs.filter((r) => r.from === state.me && r.status === 'pending' && !theirs.some((i) => i.albumId === r.albumId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const [left, line] = useSplit('later', w, 'How wide the days are');
  const half = wide ? w - left : w;
  const grid = useCoverGrid(bp, half, 103);
  const { pad } = grid;
  const { count, end } = useGrow(undated.length, grid.n * 8, grid.n * 6);

  if (low) {
    const loose = (albumId: string) => ({ key: albumId, a: album(albumId), label: `${album(albumId).title}, ${album(albumId).artist}`, open: () => openAlbum(albumId) });
    return <LaterRow shape={low} over={null} groups={[
      { title: 'Coming up', spots: coming.map((i) => ({ ...loose(i.albumId), key: i.id, day: i.day, open: () => (i.log ? openLog(i.log.id) : openAlbum(i.albumId)) })) },
      { title: 'Reserve', spots: kept.map((k) => loose(k.albumId)) },
      { title: 'No day yet', spots: undated.slice(0, 60).map((i) => loose(i.albumId)) }
    ]} />;
  }
  const bar = <TitleBar title="Listen later"><WhoseLater /></TitleBar>;
  if (!ready) return <Page bar={bar} busy label="Loading the list"><LaterBones pad={pad} grid={grid} /></Page>;
  if (!theirs.length && !picks.length && !coming.length && !kept.length && !free) return <Page bar={bar}><Empty title="Nothing saved yet" top={bp === 'phone' ? 210 : 260} /></Page>;

  const days = (
    <section aria-label="Coming up">
      <h2 className="h-24 sec" style={{ paddingInline: pad }}>Coming up</h2>
      {coming.map((i) => {
        const a = album(i.albumId);
        const d = i.day;
        return (
          <div key={i.id} className="day-row" style={{ paddingInline: pad }}>
            <Opens className="day-main" label={`${fmtLong(d)}, ${a.title}`} onClick={() => (i.log ? openLog(i.log.id) : openAlbum(a.id))}>
              <span className={`day-box${d === today ? ' today' : ''}`}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></span>
              <Cover album={a} size={56} slot="later" /><span className="row-text"><span className="ellipsis">{a.title}</span><By a={a} className="sub" /></span>
              {i.log && !isHidden(state, i.log, state.me) && <Stars rating={i.log.rating} size={14} />}
            </Opens>
            <MarkButton a={a} />
          </div>
        );
      })}
      {!coming.length && <p className="no-days" style={{ paddingInline: pad }}>Nothing planned</p>}
    </section>
  );
  // In the order they were heard, so nothing says which one was liked best.
  const five = fiveGrid(bp, half);
  const reserve = kept.length + free > 0 && (
    <section aria-label="Reserve">
      <h2 className="h-24 sec" aria-label={`Reserve, ${kept.length} of ${RESERVED}`} style={{ paddingInline: pad }}>Reserve</h2>
      <Covers grid={five} slot="kept" free={free} items={kept.map((k) => ({
        key: k.id, a: album(k.albumId), label: `${album(k.albumId).title}, ${album(k.albumId).artist}`,
        under: isHidden(state, asLog(k), state.me) ? <span className="hid"><Icon name="eye" size={18} /></span> : <Stars rating={k.rating} size={starsUnder(five.cell, wide ? 15 : 14)} />
      }))} />
    </section>
  );
  const waiting = (
    <section aria-label="No day yet" className="waiting">
      <div className="sec" style={{ paddingInline: pad }}><h2 className="h-24">No day yet</h2>{bp !== 'phone' && undated.length > 1 && <CoverSize />}</div>
      {undated.length ? <Covers grid={grid} slot="later" rowGap={grid.gap} items={undated.slice(0, count).map((i) => ({ key: i.id, a: album(i.albumId), label: `${album(i.albumId).title}, ${album(i.albumId).artist}` }))} />
        : <p className="no-days" style={{ paddingInline: pad }}>Nothing saved</p>}
      {end && <div ref={end} />}
    </section>
  );
  return (
    <Page bar={bar} className={wide ? 'later wide' : 'later'} left={left}>
      <Picks recs={picks} w={w} left={wide ? left : 0}>{(r, width) => <PickBlock key={r.id} rec={r} who="Your pick" label={`Your pick, ${album(r.albumId).title}`} w={width} big={bp !== 'phone'} />}</Picks>
      {wide ? <div className="later-cols">{days}<div className="later-side">{reserve}{waiting}</div>{line}</div> : <>{days}{reserve}{waiting}</>}
    </Page>
  );
}
