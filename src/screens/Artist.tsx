import { useEffect, useMemo, useState } from 'react';
import { album, searchAlbums } from '../data/albums';
import { nameKey } from '../data/artists';
import { useSize } from '../data/media';
import { friendJoined, friendOf, openSheet, reserveOf, useData, userName } from '../data/store';
import type { Album, Log } from '../data/types';
import { back } from '../router';
import { Covers, useCoverGrid } from '../components/Covers';
import { BackBar, Page } from '../components/Page';
import { Title } from '../components/Title';
import { Bone, Stars } from '../components/ui';

/** An artist: what you've logged of theirs, and what's left. */
export function Artist({ name }: { name: string }) {
  const { state } = useData();
  const { bp, w } = useSize();
  const me = state.me;
  const same = nameKey(name);
  const [found, setFound] = useState<Album[] | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    searchAlbums(name, ctl.signal).then((r) => !ctl.signal.aborted && setFound(r), () => !ctl.signal.aborted && setFound([]));
    return () => ctl.abort();
  }, [name]);

  const by = useMemo(() => state.logs.filter((l) => nameKey(album(l.albumId).artist) === same), [state.logs, same]);
  // Each album once, with the latest rating.
  const latest = (logs: Log[]) => [...logs.reduce((m, l) => (m.has(l.albumId) && m.get(l.albumId)!.date > l.date ? m : m.set(l.albumId, l)), new Map<string, Log>()).values()];
  const mine = latest(by.filter((l) => l.userId === me)).sort((x, y) => y.rating - x.rating || (x.date < y.date ? 1 : -1));
  const theirs = latest(by.filter((l) => l.userId === friendOf(me)));
  const kept = reserveOf(state, me).filter((k) => nameKey(album(k.albumId).artist) === same);
  const had = [...mine, ...kept].map((l) => l.albumId);
  const heard = new Set(had);
  const titles = new Set(had.map((id) => nameKey(album(id).title)));
  const left = useMemo(() => {
    const seen = new Set<string>();
    return [...state.later.filter((i) => i.userId === me).map((i) => album(i.albumId)), ...theirs.map((l) => album(l.albumId)), ...(found ?? []).filter((a) => a.kind === 'album')]
      .filter((a) => nameKey(a.artist) === same && !heard.has(a.id) && !titles.has(nameKey(a.title)) && !seen.has(nameKey(a.title)) && seen.add(nameKey(a.title)));
  }, [state.later, state.logs, state.reserve, found, same, me]);

  const phone = bp === 'phone';
  const grid = useCoverGrid(bp, w, 150);
  const avg = mine.length ? (mine.reduce((n, l) => n + l.rating, 0) / mine.length).toFixed(1) : '';
  const figures = ([[mine.length, 'you logged', true], [avg, 'your average', true], [friendJoined() && theirs.length, `${userName(friendOf(me))} logged`, false]] as const).filter(([n]) => n);
  const star = Math.min(phone ? 14 : 20, Math.floor((grid.cell - 8) / 5));
  return (
    <Page noTabs past={phone ? 44 : 90} bar={<BackBar title={name} late onBack={() => back('/library')} />}>
      <div className="artist-head" style={{ padding: `0 ${grid.pad}px 4px` }}>
        <Title text={name} as="h1" w={w - grid.pad * 2} h={phone ? 92 : 172} max={phone ? 44 : 84} min={24} track={-0.037} />
        {figures.length > 0 && <div className="figures">{figures.map(([n, t, you]) => <div key={t}><b className={you ? 'amber-text' : undefined}>{n}</b><span>{t}</span></div>)}</div>}
      </div>
      {mine.length > 0 && <><h2 className="h-24 head" style={{ paddingInline: grid.pad }}>Logged</h2><Covers grid={grid} slot="had" items={mine.map((l) => ({ key: l.id, a: album(l.albumId), under: <Stars rating={l.rating} size={star} /> }))} /></>}
      {kept.length > 0 && <><h2 className="h-24 head" style={{ paddingInline: grid.pad }}>Reserve</h2><Covers grid={grid} slot="kept" onOpen={(x) => openSheet({ kind: 'log', albumId: x.a.id })} items={kept.map((k) => ({ key: k.id, a: album(k.albumId), under: <Stars rating={k.rating} size={star} /> }))} /></>}
      {(!found || left.length > 0) && (
        <>
          <h2 className="h-24 head" style={{ paddingInline: grid.pad }}>{had.length ? 'Not yet' : 'Albums'}</h2>
          {left.length > 0 && <Covers grid={grid} slot="left" rowGap={grid.gap} items={left.map((a) => ({ key: a.id, a }))} />}
          {!found && !left.length && <div className="covers" style={{ '--n': grid.n, gap: grid.gap, padding: `0 ${grid.pad}px` } as React.CSSProperties}>{Array.from({ length: grid.n * 2 }, (_, i) => <Bone key={i} h="auto" style={{ aspectRatio: '1' }} />)}</div>}
        </>
      )}
    </Page>
  );
}
