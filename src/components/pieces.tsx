import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { fitTitle } from '../data/fit';
import type { Packable } from '../data/pack';
import type { Album, Log } from '../data/types';
import { Cover } from './Cover';
import { FavRow } from './FavRow';
import { Icon } from './Icon';
import { By, colour, Opens } from './Log';
import { Title } from './Title';
import { say, Stars } from './ui';

// The stats, one kind each. A kind knows the sizes it can take (room) and draws itself to fit one (draw); where it ends
// up is worked out by pack.ts. To add a stat, make one of these with other data, or write another kind.

export interface Piece extends Packable {
  key: string;
  draw: (w: number, h: number) => ReactNode;
}

/** How a page of this width is set: `phone` is two columns, where a stat is half as wide as the screen or all of it. */
export interface Setting {
  phone: boolean;
  pad: number;
}

const Head = ({ text, pad, note, onClick }: { text: string; pad: number; note?: string; onClick?: (e: MouseEvent<HTMLButtonElement>) => void }) => (
  <div className="stat-head" style={{ paddingInline: pad }}>
    {onClick ? <button type="button" className="flat" onClick={onClick}><h2 className="h-24">{text}</h2><Icon name="right" size={20} stroke={2.4} /></button> : <h2 className="h-24">{text}</h2>}
    {note && <span className="soft">{note}</span>}
  </div>
);

/** A figure and what it says. Some have nothing more to open than their covers. */
const Words = ({ onClick, ...rest }: { className: string; style: CSSProperties; children: ReactNode; onClick: (() => void) | null }) => (onClick ? <button type="button" onClick={onClick} {...rest} /> : <div {...rest} />);

export interface Count<T = string> {
  name: T;
  n: number;
}

/** Longest first, lying down. */
export function bars(s: Setting, key: string, title: string, rows: Count[], onOpen: () => void, onPick: (name: string) => void): Piece {
  return {
    key, tag: 'bars',
    room: (w) => (w >= 300 && w <= 640 ? { min: 74 + 44 * Math.min(s.phone ? 6 : 4, rows.length) + 22, max: 74 + 44 * rows.length + 44, cost: 0 } : null),
    draw: (_w, h) => {
      const shown = rows.slice(0, Math.floor((h - 88) / 44));
      // The words stay put: dark where the bar is under them, white where it isn't.
      const text = (r: Count) => <span className="bar-text" style={{ paddingInline: s.pad }}><span>{r.name}</span><span>{r.n}</span></span>;
      return (
        <>
          <Head text={title} pad={s.pad} onClick={onOpen} />
          <div className="bars">
            {shown.map((r) => {
              const share = (r.n / rows[0].n) * 100;
              return <button key={r.name} type="button" className="flat stat-bar" aria-label={`${r.name}, ${r.n} album${r.n === 1 ? '' : 's'}`} onClick={() => onPick(r.name)}>{text(r)}<span className="bar-fill" aria-hidden="true" style={{ clipPath: `inset(0 ${(100 - share).toFixed(2)}% 0 0)` }}>{text(r)}</span></button>;
            })}
          </div>
        </>
      );
    }
  };
}

/** In their own order, standing up. */
export function cols(s: Setting, key: string, title: string, rows: Count<number>[], label: (v: number) => string, speak: (v: number) => string, onOpen: (e: MouseEvent<HTMLButtonElement>) => void, onPick: (v: number) => void, note?: string): Piece {
  const max = Math.max(...rows.map((r) => r.n));
  return {
    key, tag: 'cols',
    room: (w) => {
      const each = w / rows.length;
      return each >= (s.phone ? 30 : 40) && w > 290 && w < 940 ? { min: 264, max: 470, cost: each < 110 ? 0 : 2 } : null;
    },
    draw: (_w, h) => {
      const H = Math.min(h - 158, 330);
      return (
        <>
          <Head text={title} pad={s.pad} note={note} onClick={onOpen} />
          <div className="cols" style={{ padding: `0 ${s.pad}px 24px` }}>
            {rows.map((r) => (
              <button key={r.name} type="button" className="flat" aria-label={`${speak(r.name)}, ${r.n} album${r.n === 1 ? '' : 's'}`} disabled={!r.n} onClick={() => onPick(r.name)}>
                <span>{r.n || ''}</span><i style={{ height: Math.max(2, Math.round((r.n / max) * H)) }} /><span className="soft">{label(r.name)}</span>
              </button>
            ))}
          </div>
        </>
      );
    }
  };
}

/** Names and how often. */
export function names(s: Setting, key: string, title: string, rows: Count[], onOpen: () => void, onPick: (name: string) => void): Piece {
  return {
    key, tag: 'list',
    room: (w) => (w >= 290 && w <= 640 ? { min: 74 + 52 * Math.min(s.phone ? 5 : 4, rows.length) + 10, max: 74 + 52 * rows.length + 40, cost: 0 } : null),
    draw: (w, h) => (
      <>
        <Head text={title} pad={s.pad} onClick={onOpen} />
        <div>{rows.slice(0, Math.floor((h - 74) / 52)).map((r) => (
          <button key={r.name} type="button" className="flat stat-name" style={{ paddingInline: s.pad }} onClick={() => onPick(r.name)}>
            <Title text={r.name} w={w - s.pad * 2 - 44} h={28} max={24} min={18} track={-0.02} /><span className="title amber-text">{r.n}</span>
          </button>
        ))}</div>
      </>
    )
  };
}

/** The latest favourite tracks, to hear. */
export function tracks(s: Setting, key: string, title: string, logs: Log[], onOpen: () => void): Piece {
  const row = 68;
  return {
    key, tag: 'list',
    room: (w) => (w >= 290 && w <= 640 ? { min: 74 + row * Math.min(4, logs.length), max: 74 + row * Math.min(s.phone ? 4 : 6, logs.length) + 24, cost: 0 } : null),
    draw: (_w, h) => (
      <>
        <Head text={title} pad={s.pad} onClick={onOpen} />
        <div>{logs.slice(0, Math.floor((h - 74) / row)).map((l) => <FavRow key={l.id} log={l} pad={s.pad} />)}</div>
      </>
    )
  };
}

/** A handful of figures. */
export function nums(s: Setting, key: string, rows: [string | number, string][]): Piece {
  return {
    key, tag: 'nums',
    room: (w) => {
      const pairs = Math.floor(rows.length / 2);
      if (s.phone) return w >= 300 ? { min: 128 * Math.ceil(rows.length / 2), max: 128 * Math.ceil(rows.length / 2) + 20, cost: 0 } : null;
      if (w >= 700) return w >= rows.length * 170 ? { min: 150, max: 190, cost: 0 } : null;
      if (w <= 400) return w >= 270 ? { min: 112 * Math.min(3, rows.length), max: 118 * rows.length + 30, cost: 0 } : null;
      return pairs ? { min: 112 * pairs, max: 130 * pairs, cost: rows.length % 2 ? 2 : 1 } : null;
    },
    draw: (w, h) => {
      const across = !s.phone && w >= 700;
      const two = s.phone || w > 400;
      const n = across || s.phone ? rows.length : two ? Math.floor(rows.length / 2) * 2 : Math.min(rows.length, Math.floor(h / 112));
      return (
        <div className="nums" style={{ gridTemplateColumns: across ? `repeat(${n}, ${n < 3 ? '1fr' : 'auto'})` : two ? '1fr 1fr' : '1fr', padding: across ? `0 ${s.pad + 16}px 0 ${s.pad}px` : `10px ${s.pad}px`, alignContent: across ? 'center' : 'space-evenly' }}>
          {rows.slice(0, n).map(([v, t]) => <div key={t}><b className="title amber-text">{v}</b><span className="soft">{t}</span></div>)}
        </div>
      );
    }
  };
}

/** A figure, and the covers behind it, edge to edge. */
export function wall(s: Setting, key: string, figure: string, text: string, albums: Album[], onOpen: (() => void) | null, onAlbum: (a: Album) => void): Piece {
  /** The covers that fill a space exactly: how many across, how many rows, and their size. */
  const fit = (w: number, h: number) => {
    const L = s.phone ? 0 : w > 1000 ? 296 : 250;
    let best: { c: number; r: number; q: number } | null = null;
    for (let c = 1; c <= 13; c++) {
      const q = (w - L) / c;
      let r: number;
      if (L) {
        r = Math.floor(h / q + 0.001);
        if (r < 1 || Math.abs(r * q - h) > q * 0.12 || q > 230 || q < 60) continue;
      } else {
        r = Math.min(3, Math.floor(albums.length / c));
        if (q < 68 || q > 118) continue;
      }
      if (r && c * r <= albums.length && (!best || c * r > best.c * best.r)) best = { c, r, q };
    }
    return { L, best };
  };
  return {
    key, tag: 'wall',
    room: (w) => {
      if (albums.length < 4 || w < (s.phone ? 300 : 560)) return null;
      if (s.phone) {
        const { best } = fit(w, 0);
        return best ? { min: Math.round(86 + best.r * best.q), max: Math.round(86 + best.r * best.q), cost: 0 } : null;
      }
      const list: number[] = [];
      for (let h = 180; h < 430; h += 2) {
        const { best } = fit(w, h);
        if (best && Math.abs(best.r * best.q - h) < 2) list.push(h);
      }
      return list.length ? { list, cost: w > 700 ? 0 : 1 } : null;
    },
    draw: (w, h) => {
      const { L, best } = fit(w, h);
      if (!best) return null;
      const covers = <div className="stat-wall" style={{ gridTemplateColumns: `repeat(${best.c}, ${best.q}px)`, gridAutoRows: best.q }}>{albums.slice(0, best.c * best.r).map((a) => <button key={a.id} type="button" className="flat" aria-label={a.title} title={a.title} onClick={() => onAlbum(a)}><Cover album={a} px={best.q} /></button>)}</div>;
      // Beside it there's always room for the rest on two lines.
      const line = fitTitle(figure, w - s.pad * 2 - 12 - 150, 56, 56, { min: 24, lh: 1, track: -0.05 }).size;
      if (!L) return <><Words className="flat wall-line" style={{ paddingInline: s.pad }} onClick={onOpen}><b className="title amber-text" style={{ fontSize: line, lineHeight: `${line}px` }}>{figure}</b><span>{text}</span></Words>{covers}</>;
      const f = fitTitle(figure, L - s.pad - 12, 108, 108, { min: 40, lh: 0.96, track: -0.055 });
      return (
        <div className="wall-side">
          <Words className="flat" style={{ width: L, padding: `0 12px 22px ${s.pad}px` }} onClick={onOpen}><b className="title amber-text" style={{ fontSize: f.size, lineHeight: `${f.line}px` }}>{figure}</b><span>{text}</span></Words>
          {covers}
        </div>
      );
    }
  };
}

/** One album, so its colour. */
export function one(s: Setting, key: string, text: string, a: Album, value: number | string, onOpen: () => void): Piece {
  // A number is a rating.
  const figure = (stars: number, size: number) => (typeof value === 'number' ? <Stars rating={value} size={stars} /> : <b className="title" style={{ fontSize: size, lineHeight: `${Math.round(size * 1.04)}px`, letterSpacing: '-0.045em' }}>{value}</b>);
  return {
    key, tag: 'one',
    room: (w) => {
      if (s.phone) return w < 280 ? { min: Math.round(w) + 124, max: Math.round(w) + 160, cost: 0 } : { min: 164, max: 194, cost: 0 };
      if (w < 180 || (w > 212 && w < 236)) return null;
      if (w < 290) return { min: Math.round(w) + 128, max: Math.round(w) + 160, cost: 0 };
      if (w < 380) return { min: Math.round(w) + 116, max: Math.round(w) + 190, cost: 0 };
      return { min: 190, max: Math.min(420, Math.round(w) - 240), cost: w < 700 ? 0 : 4 };
    },
    draw: (w, h) => {
      if (s.phone ? w < 280 : w < 380) {
        const S = w < 290;
        const p = S ? 12 : 20;
        const room = h - w - (S ? 19 : 28) - 20;
        const v = S ? 36 : 46;
        return (
          <button type="button" className="flat stat-one tall tone" style={{ ...colour(a), height: h }} onClick={onOpen}>
            <Cover album={a} size={w} />
            <span style={{ padding: `${S ? 9 : 14}px ${p}px ${S ? 10 : 14}px` }}><span className="soft" style={{ fontSize: S ? 14 : 16, lineHeight: '20px' }}>{text}</span><Title text={a.title} w={w - p * 2} h={room - v} max={S ? 18 : 26} min={13} /><span className="to-end">{figure(S ? 20 : 24, S ? 34 : 44)}</span></span>
          </button>
        );
      }
      const S = w < 450;
      const p = S ? 16 : 24;
      const v = S ? 32 : 75;
      return (
        <Opens className="stat-one tone" label={`${text}: ${a.title}`} style={{ ...colour(a), height: h }} onClick={onOpen}>
          <Cover album={a} size={h} />
          <span style={{ padding: `${S ? 12 : 20}px 16px ${S ? 12 : 18}px ${p}px` }}>
            <span className="soft" style={{ fontSize: S ? 15 : 17, lineHeight: '22px' }}>{text}</span>
            <Title text={a.title} w={w - h - p - 16} h={h - (S ? 24 : 38) - 22 - 3 - 25 - v - 4} max={S ? 22 : 34} min={15} />
            <By a={a} className="soft" style={{ fontSize: S ? 15 : 17, lineHeight: '22px', marginTop: 3 }} />
            <span className="to-end">{figure(24, S ? 30 : 72)}</span>
          </span>
        </Opens>
      );
    }
  };
}

/** Where you and your friend are furthest apart. */
export function split(s: Setting, key: string, title: string, rows: { a: Album; mine: Log; theirs: Log }[], friend: string, onOpen: () => void, onAlbum: (a: Album) => void): Piece {
  const n = rows.length;
  return {
    key, tag: 'split',
    room: (w) => (w > 1000 ? { min: 178, max: 178, cost: 0 } : w >= 300 && w <= 760 ? { min: 74 + n * 78, max: 74 + n * 110, cost: 0 } : null),
    draw: (w, h) => {
      const wide = w > 1000;
      const row = ({ a, mine, theirs }: (typeof rows)[number], i: number) => {
        const q = wide ? 104 : i < n - 1 ? Math.floor((h - 74) / n) : h - 74 - (n - 1) * Math.floor((h - 74) / n);
        const W = wide ? w / n : w;
        const num = (name: string, r: number) => <span className="split-num"><span className="soft ellipsis">{name}</span><b className="title">{say(r)}</b></span>;
        return (
          <Opens key={a.id} className="split-row tone" style={{ ...colour(a), height: q, width: W }} label={`${a.title}, you ${say(mine.rating)}, ${friend} ${say(theirs.rating)}`} onClick={() => onAlbum(a)}>
            <Cover album={a} size={q} /><span className="split-text"><Title text={a.title} w={W - q - 170} h={46} max={wide ? 22 : 19} min={14} track={-0.02} /><By a={a} className="soft" /></span>{num('You', mine.rating)}{num(friend, theirs.rating)}
          </Opens>
        );
      };
      return <><Head text={title} pad={s.pad} onClick={onOpen} /><div className={wide ? 'split-across' : undefined}>{rows.map(row)}</div></>;
    }
  };
}
