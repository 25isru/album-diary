import { album } from '../data/albums';
import { togglePreview, usePreview } from '../data/player';
import { toneVars } from '../data/tone';
import type { Log } from '../data/types';
import { Cover } from './Cover';
import { By, openLog, Opens } from './Log';
import { Glyph } from './Tracks';

/** A favourite track and the day it's from. Tapping it plays 30 seconds, in its album's colour; the cover opens the log. */
export function FavRow({ log, pad }: { log: Log; pad: number }) {
  const a = album(log.albumId);
  const pv = usePreview(a.id, log.favTrack);
  return (
    <div className={`fav${pv.on ? ' on tone' : ''}`} style={{ paddingInline: pad, ...(pv.on ? toneVars(a.cover.bg) : {}) }}>
      <button type="button" className="flat" aria-label={`${a.title}, the log`} title={a.title} onClick={() => openLog(log.id)}><Cover album={a} size={56} slot="fav" /></button>
      <Opens className="fav-play" data-song={log.favTrack} data-of={a.id} label={`${pv.playing ? 'Pause' : 'Play'} ${log.favTrack}`} onClick={() => togglePreview(a.id, log.favTrack)}>
        <span className="row-text"><span className="ellipsis">{log.favTrack}</span><By a={a} className="sub" /></span>
        <span className="fav-day">{pv.on ? <Glyph size={14} playing={pv.playing} loading={pv.loading} /> : Number(log.date.slice(8))}</span>
      </Opens>
      {pv.on && <i className="fav-at" style={{ transform: `scaleX(${pv.p.toFixed(4)})` }} />}
    </div>
  );
}
