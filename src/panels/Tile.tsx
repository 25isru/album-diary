import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { fitText, lineWidth } from '../data/fit';
import { useSeen } from '../data/front';
import { toneVars } from '../data/tone';
import type { Album } from '../data/types';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Heart, openAlbum, openLog, Opens, Rating, show, Who, By, type LogView } from '../components/Log';
import { Title } from '../components/Title';
import { Star } from '../components/ui';
import { calm } from '../components/moves';

// What the pages in a panel of any shape are made of (Feed, Today): one album, in a block of any size.

const clamp = (x: number, least: number, most: number) => Math.max(least, Math.min(most, x));

/** Room for the × in the corner. */
const X = 36;

/**
 * An album in `w` by `h`. The cover is always whole and as large as it can be with the words still next to it: beside them,
 * above them, or under the title. `v`: a log of it, with what it got. `end`: in the place of that. `x`: the × is in its corner.
 */
export function Tile({ a, v, top, short, end, w, h, x = false, slot, part }: {
  a: Album; v?: LogView; /** When it was logged, or what day it's for. */ top: string; /** The same where there's less room. */ short?: string; end?: ReactNode; w: number; h: number; x?: boolean; slot: string; part?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useSeen(ref, v?.log);
  const open = () => (v ? openLog(v.log.id) : openAlbum(a.id));
  const beside = w - h >= 150;
  const above = !beside && h - w >= 60;
  const c = Math.round(beside ? h : above ? w : Math.min(h - 88, w - 96));
  const tiny = h < 120 || w < 150;
  const pad = tiny ? 10 : beside ? 20 : 16;
  const W = (beside ? w - c : w) - pad * 2;
  const H = beside ? h : above ? h - c : h - c;
  const inner = H - (tiny ? 16 : 26);
  const px = tiny ? 13 : W < 240 ? 15 : 16;
  const line = Math.round(px * 1.4);
  const by = tiny && (inner < 84 || w < 150) ? 0 : line + 2;
  const foot = beside || above ? (tiny ? 24 : 40) : 0;
  const room = inner - line - by - foot - (tiny ? 4 : 8);
  const review = v && !v.hidden && (!tiny || (above && room > 120)) ? v.log.review : '';
  const said = review && (beside || above) ? fitText(review, W, room * 0.56, tiny ? 14 : room > 220 ? 20 : 16, tiny ? 14 : 16) : null;
  const words = said && room - said.line * Math.min(said.lines, Math.ceil((review.length * said.size * 0.5) / W) + 1) >= 34 ? said : null;
  const title = clamp(words ? Math.min(room * 0.44, 110) : room, 18, 200);
  const stars = clamp(Math.floor((W - (v && !tiny ? 44 : 0) - 8) / 5), 11, tiny ? 16 : h > 300 ? 26 : 22);
  const clear = W - (x && !above ? X : 0);
  // Half a time says nothing: it's all there, or only whose it is.
  const when = v && lineWidth(`${v.who} ${top}`, px) > clear ? '' : top;
  const name = (
    <Opens className="tl-name" label={v ? `${v.who}: ${a.title}` : a.title} onClick={open}>
      <span className="tl-top" style={{ paddingRight: x && !above ? X : 0 }}>{v ? <Who v={v} when={when} size={px} room={clear} /> : <b style={{ fontSize: px, lineHeight: `${line}px` }}>{short && lineWidth(top, px, 700) > clear ? short : top}</b>}</span>
      <Title text={a.title} w={W} h={title} max={tiny ? (W > 300 ? 30 : 22) : Math.min(72, W * 0.2)} min={tiny ? 13 : 16} lh={1.04} track={-0.034} />
      {by > 0 && <By a={a} year={!tiny && W > 200} style={{ fontSize: px, lineHeight: `${line}px` }} />}
    </Opens>
  );
  const got = end ?? (v && <>{v.hidden && W < 110 ? <button type="button" className="show" style={{ fontSize: 14 }} aria-label={`Show ${v.who}’s rating of ${a.title}`} onClick={() => (v.known ? open() : show(v.log.id))}>{v.known ? <Star part={-1} size={18} /> : <Icon name="eye" size={18} />}{v.known ? 'Guess' : 'Show'}</button> : v.hidden && tiny ? <Rating v={v} size={stars} text={13} /> : <Rating v={v} size={stars} text={px} />}{!tiny && W >= (v.hidden ? 176 : 150) && <Heart v={v} size={22} bare />}</>);
  const cover = <button type="button" className="flat" aria-label={`${a.title}, the album`} style={{ width: c, height: c }} onClick={() => (v ? openLog(v.log.id) : openAlbum(a.id))}><Cover album={a} size={c} slot={slot} /></button>;
  const style = { ...toneVars(a.cover.bg), width: w, height: h } as CSSProperties;
  if (!beside && !above) {
    // About as wide as it's high: the title over the cover, and what it got next to it.
    return (
      <article ref={ref} className="tl corner tone" style={style} aria-label={a.title}>
        <div className="tl-words" style={{ padding: `10px ${pad}px 0`, height: h - c }}>{name}</div>
        <div className="tl-row"><div data-part={part && `cover-${part}`}>{cover}</div><div className="tl-side">{got}</div></div>
      </article>
    );
  }
  return (
    <article ref={ref} className={`tl${above ? ' above' : ''}${tiny ? ' tiny' : ''} tone`} style={style} aria-label={a.title}>
      <div data-part={part && `cover-${part}`}>{cover}</div>
      <div className="tl-words" style={{ padding: tiny ? `8px ${pad}px` : `14px ${pad}px 12px` }}>
        {name}
        {words && <button type="button" className="flat" tabIndex={-1} onClick={open}><p className="said clamp" style={{ fontSize: words.size, lineHeight: `${words.line}px`, WebkitLineClamp: words.lines }}>{review}</p></button>}
        {got && <div className="tl-got">{got}</div>}
      </div>
    </article>
  );
}

/** Things next to each other that go on past the side. A mouse wheel only goes up and down: here that's sideways. */
export function Sideways({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const turn = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      const by = e.deltaMode ? e.deltaY * 30 : e.deltaY;
      el.scrollBy({ left: by * 1.6, behavior: Math.abs(by) < 60 || calm() ? 'instant' : 'smooth' });
    };
    el.addEventListener('wheel', turn, { passive: false });
    return () => el.removeEventListener('wheel', turn);
  }, []);
  return <div ref={box} className={`sideways ${className}`} role="group" aria-label={label}>{children}</div>;
}
