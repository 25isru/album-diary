import type { CSSProperties } from 'react';
import { album, knownAlbum, shortTitle } from '../data/albums';
import { fmtLong, fmtTiny, relDay } from '../data/dates';
import { useSaw } from '../data/front';
import { lineWidth } from '../data/fit';
import { yearAndGenres } from '../data/genres';
import { albumLyrics } from '../data/lyrics';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { dayName, pickDay, removeFromDay, toggleLater } from '../data/actions';
import { openTalk } from '../data/draft';
import { asLog, friendJoined, friendName, friendOf, keptAs, laterItem, openSheet, passRec, pendingRecs, todayKey, toast, undoPoint, useData, userName } from '../data/store';
import type { Album, Kept, Log } from '../data/types';
import { back } from '../router';
import { Cover } from '../components/Cover';
import { useSplit } from '../components/Edge';
import { Icon, PlayIcon } from '../components/Icon';
import { LogFace } from '../components/Mood';
import { openArtist, openLog, Rating, viewOf } from '../components/Log';
import { BackBar, Page } from '../components/Page';
import { PlayLink } from '../components/PlayLink';
import { Settles } from '../components/moves';
import { Title } from '../components/Title';
import { AlbumTracks, HowLong } from '../components/Tracks';
import { Bone } from '../components/ui';
import { BackBox } from './Post';

/** One album: play it, keep it, send it, log it; what you both thought of it; its tracks. */
export function AlbumScreen({ id }: { id: string }) {
  const { state } = useData();
  const { bp, w, h } = useSize();
  const panel = usePanel();
  const [left, line] = useSplit('album', w, 'How wide the cover is');
  useSaw(id);
  const a = album(id);
  const known = !!knownAlbum(id);
  const me = state.me;
  const mine = state.logs.filter((l) => l.albumId === id && l.userId === me).sort(newest);
  const theirs = state.logs.filter((l) => l.albumId === id && l.userId === friendOf(me)).sort(newest);

  const kept = [me, friendOf(me)].map((u) => keptAs(state, u, id)).filter((k) => !!k);

  const goBack = () => back('/library');
  const settles = <Settles what=":scope > :not(.split-half, .edge), .split-half.scrolls > *" of={[laterItem(state, me, id)?.scheduledFor, pendingRecs(state, me).some((r) => r.albumId === id), ...kept.map((k) => k.id), ...mine.map((l) => l.id), ...theirs.map((l) => l.id)].join()} />;
  const log = <button type="button" className="mainbar" disabled={!known} onClick={() => openSheet({ kind: 'log', albumId: id })}>{mine.length ? 'Log again' : 'Log it'}</button>;
  const by = known ? (
    <>
      <button type="button" className="flat artist-link" onClick={() => openArtist(a.artist)}>{a.artist}</button>
      <span className="soft">{yearAndGenres(a)}</span>
      <HowLong album={a} />
    </>
  ) : <Bone on w={160} h={16} />;
  const about = <><OnDay a={a} />{kept.map((k) => <InReserve key={k.id} kept={k} big={bp !== 'phone'} />)}{[...mine, ...theirs].map((l) => <Heard key={l.id} log={l} big={bp !== 'phone'} />)}</>;
  const title = (width: number, height: number, max: number, one: number) => (known ? <Title text={a.title} as="h1" w={width} h={height} max={max} one={one} min={20} lh={1.02} track={-0.038} /> : <h1 className="sr-only">Album</h1>);

  if (bp === 'desktop') {
    return (
      <Page noTabs color={a.cover.bg} className="split" left={left}>
        <div className="split-half scrolls">
          <div style={{ height: Math.min(left, h - 120) }}><Cover album={a} px={left} slot="post" /></div>
          <BackBox onBack={goBack} />
          {about}
        </div>
        <div className="split-half talk">
          <div className="album-head">{title(w - left - 56 - (panel?.many ? 40 : 0), 150, 72, 48)}<div className="album-by">{by}</div><Actions a={a} known={known} size={22} room={w - left} /></div>
          <div className="talk-scroll">{known && <AlbumTracks album={a} />}</div>
          {log}
        </div>
        {line}
        {settles}
      </Page>
    );
  }
  if (bp === 'tablet') {
    const cover = Math.round(Math.min(400, w * 0.55));
    const under = w < 760; // too narrow for all four beside it
    return (
      <Page noTabs color={a.cover.bg} over past={cover - 90} bar={<BackBar title={a.title} late onBack={goBack} />} foot={log}>
        <div className="album-top">
          <Cover album={a} size={cover} slot="post" />
          <div className="album-side">{title(w - cover - 40, under ? cover - 190 : Math.max(80, cover - 282), 56, 40)}<div className="album-by stacked">{by}</div>{!under && <div className="to-end"><Actions a={a} known={known} size={22} /></div>}</div>
        </div>
        {under && <Actions a={a} known={known} size={20} />}
        {about}
        {known && <AlbumTracks album={a} />}
        {settles}
      </Page>
    );
  }
  return (
    <Page noTabs color={a.cover.bg} over past={w - 60} bar={<BackBar title={a.title} late onBack={goBack} />} foot={log}>
      <div style={{ height: w }}><Cover album={a} px={w} slot="post" /></div>
      <div className="album-head">{title(w - 32, 124, 40, 32)}<div className="album-by">{by}</div></div>
      <Actions a={a} known={known} size={20} />
      {about}
      {known && <AlbumTracks album={a} />}
      {settles}
    </Page>
  );
}

const newest = (x: Log, y: Log) => (x.date < y.date ? 1 : -1);

function Actions({ a, known, size, room = 0 }: { a: Album; known: boolean; size: number; room?: number }) {
  const { state } = useData();
  const me = state.me;
  const saved = !!laterItem(state, me, a.id);
  const { bp } = useSize();
  const to = `Send to ${friendJoined() ? friendName() : 'a friend'}`;
  // On a computer they're in a row beside the cover: the name goes along if there's room. The other three take 272.
  const send = bp === 'tablet' || (bp === 'desktop' && lineWidth(to, 18, 700) <= room - 56 - 272 - 3 * 14) ? to : 'Send';
  return (
    <div className="album-acts" inert={!known || undefined} style={bp === 'desktop' ? { '--w': `${Math.ceil(272 + lineWidth(send, 18, 700))}px` } as CSSProperties : undefined}>
      <PlayLink a={a} className="album-act"><span><PlayIcon size={15} /></span>Play</PlayLink>
      <a className="album-act" href={albumLyrics(a)} target="_blank" rel="noreferrer" title="Opens Genius"><span><Icon name="mic" size={size} stroke={2.1} /></span>Lyrics</a>
      <button type="button" className="album-act" aria-pressed={saved} onClick={() => toggleLater(a.id)}><span><Icon name="mark" size={size} stroke={2.1} filled={saved} /></span>{saved ? 'Saved' : 'Later'}</button>
      <button type="button" className="album-act" aria-label={to} onClick={() => openTalk({ kind: 'album', albumId: a.id })}><span><Icon name="send" size={size} stroke={2.1} /></span>{send}</button>
    </div>
  );
}

/** Its day, if it has one, and your friend's note if they picked it for you. */
export function OnDay({ a }: { a: Album }) {
  const { state } = useData();
  const me = state.me;
  const today = todayKey();
  const day = laterItem(state, me, a.id)?.scheduledFor;
  const rec = pendingRecs(state, me).find((r) => r.albumId === a.id);
  const pass = () => {
    const undo = undoPoint();
    passRec(a.id);
    toast(`Passed on ${shortTitle(a.title)}`, undo);
  };
  return (
    <>
      {rec && (
        <div className="ver pick-row-in">
          <div className="grow"><div><b>{userName(rec.from)} picked this</b> <span className="soft">{relDay(rec.createdAt.slice(0, 10), today)}</span></div>{rec.note && <p className="said">{rec.note}</p>}</div>
          <button type="button" className="text-btn" onClick={pass}>Pass</button>
        </div>
      )}
      {day && (
        <div className="ver on-day">
          <span className="grow ellipsis"><b>You</b> <span className="soft">{day === today ? 'today' : day < today ? dayName(day) : fmtLong(day)}</span></span>
          <button type="button" className="text-btn" onClick={() => pickDay(a.id)}>Change</button>
          <button type="button" className="text-btn" onClick={() => removeFromDay(a.id)}>Remove</button>
        </div>
      )}
    </>
  );
}

/** What one of you thought of it, while it's waiting in the reserve. Yours opens the popup, to use it or change it. */
export function InReserve({ kept: k, big }: { kept: Kept; big: boolean }) {
  const { state } = useData();
  const v = viewOf(state, asLog(k));
  return (
    <div className="ver">
      {v.mine && <button type="button" className="ver-open" aria-label={`In reserve, heard ${fmtTiny(v.log.date)}`} onClick={() => openSheet({ kind: 'log', albumId: k.albumId })} />}
      <div className="ver-top"><b>{v.who}</b><Rating v={v} size={big ? 20 : 18} text={16} />{!v.hidden && <LogFace log={v.log} a={v.a} h={38} />}<span className="soft to-right">In reserve</span></div>
      {!v.hidden && k.review && <p className="said">{k.review}</p>}
    </div>
  );
}

/** What one of you thought of it. Opens that log. */
export function Heard({ log, big }: { log: Log; big: boolean }) {
  const { state } = useData();
  const v = viewOf(state, log);
  return (
    <div className="ver">
      <button type="button" className="ver-open" aria-label={`${v.who === 'You' ? 'Your' : `${v.who}’s`} log, ${fmtTiny(log.date)}`} onClick={() => openLog(log.id)} />
      <div className="ver-top"><b>{v.who}</b><Rating v={v} size={big ? 20 : 18} text={16} />{!v.hidden && <LogFace log={log} a={v.a} h={38} />}<span className="soft to-right">{fmtTiny(log.date)}{log.date.slice(0, 4) === '2027' ? '' : ` ${log.date.slice(0, 4)}`}</span></div>
      {!v.hidden && log.review && <p className="said">{log.review}</p>}
    </div>
  );
}
