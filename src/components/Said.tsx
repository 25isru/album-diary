import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { album } from '../data/albums';
import { relDay } from '../data/dates';
import { togglePreview, usePreview, useWarm } from '../data/player';
import { loadPhoto, photoUrl, todayKey, useData, userName } from '../data/store';
import { gist, onlyEmoji, type Line } from '../data/talk';
import { AMBER, toneVars } from '../data/tone';
import type { Log } from '../data/types';
import { byLine, MarkButton } from './AlbumPicker';
import { Cover } from './Cover';
import { openAlbum, openLog, Rating, viewOf } from './Log';
import { Sticker } from './Sticker';
import { Glyph } from './Tracks';

// What one message looks like: what was sent with it, and under that what was written.

/** Addresses open in a new tab. */
function linked(text: string): ReactNode {
  const parts = text.split(/((?:https?:\/\/|www\.)[^\s<>"]+)/g);
  if (parts.length < 2) return text;
  return parts.map((x, i) => {
    if (i % 2 === 0) return x;
    const end = /[.,;:!?)\]'’”]+$/.exec(x)?.[0] ?? '';
    const url = x.slice(0, x.length - end.length);
    return <span key={i}><a href={url.startsWith('www.') ? `https://${url}` : url} target="_blank" rel="noreferrer">{url}</a>{end}</span>;
  });
}

/** What a message answers. Tapping it goes there. */
function Quote({ to, onJump }: { to: Line | undefined; onJump?: () => void }) {
  const { state } = useData();
  const who = to && (to.by === state.me ? 'You' : userName(to.by));
  return <button type="button" className="dm-quote" onClick={onJump}><b>{who ?? 'Earlier'}</b><span className="ellipsis">{to ? gist(state, to) : 'Go to it'}</span></button>;
}

/** Has it come into view once? */
function useNear(ref: { current: HTMLElement | null }) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const eye = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '400px' });
    eye.observe(ref.current!);
    return () => eye.disconnect();
  }, [near, ref]);
  return near;
}

/** A photo someone opened: `from` is where it hangs. */
export interface Opened { url: string; w: number; h: number; from: HTMLElement }

function Photo({ id, w, h, onOpen }: { id: string; w: number; h: number; onOpen: (photo: Opened) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const near = useNear(ref);
  const [url, setUrl] = useState<string | null | undefined>(() => photoUrl(id));
  useEffect(() => {
    if (!near || url) return;
    let on = true;
    loadPhoto(id).then((u) => on && setUrl(u), () => on && setUrl(null));
    return () => { on = false; };
  }, [near, id, url]);
  // As wide as there's room for, unless that makes it too tall.
  return (
    <button ref={ref} type="button" className="dm-photo" aria-label="Photo" disabled={!url} style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, ${Math.round((Math.min(340, h) * w) / h)}px)` }} onClick={(e) => url && onOpen({ url, w, h, from: e.currentTarget })}>
      {url ? <img src={url} alt="" draggable={false} /> : url === null && <span className="soft">Not here any more</span>}
    </button>
  );
}

/** A song: tap it to hear it. It fills up while it plays. */
function Song({ albumId, track }: { albumId: string; track: string }) {
  const a = album(albumId);
  const pv = usePreview(albumId, track);
  const ref = useRef<HTMLDivElement>(null);
  useWarm(albumId, track, useNear(ref));
  return (
    <div ref={ref} className="dm-song tone" style={toneVars(a.cover.bg)}>
      <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} size={72} /></button>
      <button type="button" className="dm-play" data-song={track} data-of={albumId} aria-label={`${pv.playing ? 'Pause' : 'Play'} ${track}`} onClick={() => void togglePreview(albumId, track)}>
        <i className="dm-fill" style={{ transform: `scaleX(${pv.on ? pv.p.toFixed(3) : 0})` }} />
        <span className="grow"><b>{track}</b><span className="ellipsis">{a.artist}</span></span>
        <Glyph size={17} playing={pv.playing} loading={pv.loading} />
      </button>
    </div>
  );
}

/** How wide a sticker is. */
export const STUCK = 168;

function Sent({ line, log, onPhoto }: { line: Line; log?: Log; onPhoto: (photo: Opened) => void }) {
  const { state } = useData();
  const x = line.send!;
  if (x.kind === 'photo') return <Photo id={x.id} w={x.w} h={x.h} onOpen={onPhoto} />;
  if (x.kind === 'song') return <Song albumId={x.albumId} track={x.track} />;
  if (x.kind === 'sticker') return <Sticker name={x.name} albumId={x.albumId} w={STUCK} of={line.id} />;
  if (x.kind === 'album') {
    const a = album(x.albumId);
    return (
      <div className="dm-album tone" style={toneVars(a.cover.bg)}>
        <button type="button" className="opens-it" aria-label={a.title} onClick={() => openAlbum(a.id)} />
        <Cover album={a} px={240} />
        <span className="dm-band"><span className="grow"><b>{a.title}</b><span className="ellipsis">{byLine(a)}</span></span>{line.by !== state.me && <MarkButton a={a} />}</span>
      </div>
    );
  }
  if (!log) return null;
  const v = viewOf(state, log);
  return (
    <div className="dm-log tone" style={toneVars(v.a.cover.bg)}>
      <button type="button" className="opens-it" aria-label={`${v.a.title}, the log`} onClick={() => openLog(log.id)} />
      <Cover album={v.a} size={104} />
      <span className="grow"><span className="ellipsis">{v.who}, {relDay(log.date, todayKey())}</span><b>{v.a.title}</b><Rating v={v} size={18} text={15} /></span>
    </div>
  );
}

/** `strip`: which album it's about goes on top. `end`: when it was. */
export function Said({ line, log, mine, strip, end, quoted, onJump, onPhoto = () => {} }: {
  line: Line; log?: Log; mine: boolean; strip?: boolean; end?: ReactNode; quoted?: Line; onJump?: (id: string) => void; onPhoto?: (photo: Opened) => void;
}) {
  const a = log && album(log.albumId);
  const big = useMemo(() => !line.re && !a && onlyEmoji(line.text), [line, a]);
  const colour = a ? a.cover.bg : mine ? AMBER : undefined;
  const quote = line.re && <Quote to={quoted} onJump={() => onJump?.(line.re!)} />;
  const about = a && strip && !line.send && <button type="button" className="dm-about" onClick={() => openLog(log.id)}><Cover album={a} size={40} /><span className="ellipsis">{a.title}</span></button>;
  return (
    <div className="dm-stack">
      {quote && !line.text && <div className={`dm-box${colour ? ' tone' : ''}`} style={colour ? toneVars(colour) : undefined}>{quote}</div>}
      {line.send && <Sent line={line} log={log} onPhoto={onPhoto} />}
      {line.text && (big ? <p className="dm-big">{line.text}{end}</p> : (
        <div className={`dm-box${colour ? ' tone' : ''}`} style={colour ? toneVars(colour) : undefined}>
          {about}
          {quote}
          <p className="dm-text msg-text">{linked(line.text)}{end}</p>
        </div>
      ))}
      {!line.text && end && <span className="dm-under">{end}</span>}
    </div>
  );
}
