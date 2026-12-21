import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as KeyEvent } from 'react';
import { createPortal } from 'react-dom';
import { findTrack, fmtDur, norm, useTracks, type Track } from '../data/music';
import { togglePreview, usePreview } from '../data/player';
import type { Album } from '../data/types';
import { Icon } from './Icon';

/** A favourite track, as a chip that plays its 30-second preview. */
export function TrackChip({ albumId, name }: { albumId: string; name: string }) {
  const pv = usePreview(albumId, name);
  return (
    <button type="button" className={`track-chip${pv.on ? ' on' : ''}`} style={{ '--p': `${(pv.p * 100).toFixed(1)}%` } as CSSProperties}
      onClick={() => void togglePreview(albumId, name)} aria-pressed={pv.playing}
      aria-label={`${pv.playing ? 'Pause' : 'Play'} preview: ${name}`} title={pv.missing ? 'No preview for this track' : 'Play a 30-second preview'}>
      <PlayGlyph playing={pv.playing} loading={pv.loading} />
      <span className="ellipsis">{name}</span>
    </button>
  );
}

function PlayGlyph({ playing, loading }: { playing: boolean; loading: boolean }) {
  return (
    <span className="track-ic" aria-hidden="true">
      {loading ? <span className="spin" /> : playing ? <Icon name="pause" size={12} stroke={3} /> : <Icon name="play" size={12} filled stroke={1.5} style={{ marginLeft: 1 }} />}
    </span>
  );
}

function PlayButton({ albumId, name }: { albumId: string; name: string }) {
  const pv = usePreview(albumId, name);
  return (
    <button type="button" className={`play-btn${pv.on ? ' on' : ''}`} style={{ '--p': `${(pv.p * 360).toFixed(0)}deg` } as CSSProperties}
      onMouseDown={(e) => e.preventDefault()} onClick={() => void togglePreview(albumId, name)}
      aria-label={`${pv.playing ? 'Pause' : 'Play'} preview: ${name}`} title="Play a 30-second preview">
      <PlayGlyph playing={pv.playing} loading={pv.loading} />
    </button>
  );
}

/** Favourite-track field: type freely, or pick from the album's tracklist. */
export function TrackField({ id, album: a, value, onChange }: { id: string; album: Album; value: string; onChange: (v: string) => void }) {
  const t = useTracks(a);
  const tracks = t?.status === 'ok' ? t.tracks : [];
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const q = norm(value);
  const exact = tracks.some((x) => x.name === value);
  const list: Track[] = !q || exact ? tracks : tracks.filter((x) => norm(x.name).includes(q));
  const match = value ? findTrack(tracks, value) : undefined;
  const show = open && (t?.status === 'loading' || list.length > 0);
  const listId = `${id}-list`;

  // The list floats above the popup, below or above the field, wherever there's room.
  useLayoutEffect(() => {
    if (!show) return;
    const place = () => {
      const el = input.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vv = window.visualViewport;
      const bottomEdge = vv ? vv.height + vv.offsetTop : window.innerHeight;
      const below = bottomEdge - r.bottom - 12;
      const above = r.top - 12;
      const down = below >= 240 || below >= above;
      setPos({
        left: r.left, width: r.width,
        ...(down ? { top: r.bottom + 6, maxHeight: Math.min(320, below - 6) } : { bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(320, above - 6) })
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [show]);

  useEffect(() => {
    if (hi >= 0) document.getElementById(`${id}-o${hi}`)?.scrollIntoView({ block: 'nearest' });
  }, [hi, id]);

  const pick = (x: Track) => {
    onChange(x.name);
    setOpen(false);
    setHi(-1);
  };
  const onKey = (e: KeyEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setHi((h) => Math.min(list.length - 1, h + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter' && show && hi >= 0 && list[hi] && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      pick(list[hi]);
    } else if (e.key === 'Escape' && show) {
      e.stopPropagation(); // close the list, not the popup
      setOpen(false);
    }
  };

  return (
    <div className="combo">
      <input id={id} ref={input} className="field" role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={show && hi >= 0 ? `${id}-o${hi}` : undefined}
        value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(-1); }}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey}
        placeholder={tracks.length ? 'Choose a track' : 'Track name'} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={80}
        style={{ paddingRight: (match?.preview ? 40 : 0) + (tracks.length ? 44 : 16) }} />
      <div className="combo-end">
        {match?.preview && <PlayButton albumId={a.id} name={match.name} />}
        {tracks.length > 0 && (
          <button type="button" tabIndex={-1} className="combo-btn" aria-label="Show tracks" onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (document.activeElement !== input.current) input.current?.focus();
              else setOpen((o) => !o);
            }}>
            <Icon name="chevronDown" size={18} stroke={2} style={{ transform: show ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
          </button>
        )}
      </div>
      {show && pos && createPortal(
        <ul id={listId} role="listbox" aria-label={`${a.title} tracks`} className="combo-list" style={pos} onMouseDown={(e) => e.preventDefault()}>
          {t?.status === 'loading' ? (
            <li className="combo-empty"><span className="spin light" />Loading tracks…</li>
          ) : list.map((x, i) => (
            <li key={`${x.disc}-${x.n}-${x.name}`} id={`${id}-o${i}`} role="option" aria-selected={i === hi || x.name === value}
              className={`${i === hi ? 'hi' : ''}${x.name === value ? ' cur' : ''}`} onClick={() => pick(x)} onMouseMove={() => hi !== i && setHi(i)}>
              <span className="combo-n">{x.n}</span>
              <span className="grow ellipsis">{x.name}</span>
              {x.name === value ? <Icon name="check" size={16} stroke={2.4} /> : <span className="meta">{fmtDur(x.ms)}</span>}
            </li>
          ))}
        </ul>,
        document.body
      )}
    </div>
  );
}
