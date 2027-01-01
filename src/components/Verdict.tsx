import type { ReactNode } from 'react';
import { fitLines } from '../data/fit';
import { useData, wordFor } from '../data/store';
import { Icon } from './Icon';
import { show, type LogView } from './Log';
import { say, Star, Stars } from './ui';

// What someone gave an album, on the log's own page. Where they have their own words for a rating, those take the place of the number.

/** "4.5", as large as it's written here. */
const num = (r: number) => (r % 1 ? r.toFixed(1) : String(r));
/** A star doesn't fill its square: this much sticks out, so the first and last one line up with the words. */
const sticks = (size: number) => Math.round(size * 0.08);

/** What a rating is called, as large as there's room for. */
export function Called({ text, w, h, max }: { text: string; w: number; h: number; max: number }) {
  const { size, lines } = fitLines(text, w, h, max, 18, 0.96, -0.05);
  return <span className="title called" style={{ fontSize: size, lineHeight: `${Math.round(size * 0.96)}px` }}>{lines.map((l, i) => <span key={i}>{l} </span>)}</span>;
}

/** Theirs, until you want to see it. `size`: how large it says so. With a `head` above it, it's an ordinary line, and `end` goes on the right of it. `before`: just before it's shown. */
export function Show({ v, size, head, end, before }: { v: LogView; size: number; head?: ReactNode; end?: ReactNode; before: () => void }) {
  const tell = () => {
    before();
    show(v.log.id);
  };
  return (
    <section className="show-it" aria-label={`${v.who}’s rating`}>
      {head}
      {head ? <div className="show-foot"><button type="button" className="show" onClick={tell}><Icon name="eye" size={20} />Show rating</button>{end}</div>
        : <button type="button" className="show title show-big" style={{ fontSize: size }} onClick={tell}><Icon name="eye" size={Math.round(size * 0.9)} stroke={2.3} />Show rating</button>}
    </section>
  );
}

/**
 * What it was: their words for it or the number, as large as it goes, and the stars. `row`: smaller, for a page that's opened
 * for its comments. `fresh`: it's being shown right now. `after`: what follows. `line`: how large words may be, if they have to
 * stay on one line.
 */
export function Verdict({ v, size, star, w, row, line, fresh, after }: { v: LogView; size: number; star: number; w: number; row?: boolean; line?: number; fresh: boolean; after?: ReactNode }) {
  const { state } = useData();
  const { rating } = v.log;
  const word = wordFor(state, v.log.userId, rating);
  const come = fresh ? 'rv' : undefined;
  const label = v.mine ? 'Your rating' : `${v.who}’s rating`;
  const big = word ? <div className={come}><Called text={word} w={w} h={line ? Math.round(line * 0.96) : row ? Math.round(size * 1.1) : size} max={line ?? Math.round(size * (row ? 0.62 : 0.9))} /></div>
    : <span className="title verdict-n" aria-hidden="true" style={{ fontSize: size, lineHeight: `${Math.round(size * 0.84)}px` }}>{num(rating)}</span>;
  const o = sticks(star);
  return (
    <>
      {row ? <section className={`verdict in-row${word ? ' worded' : ''}`} aria-label={label}>{big}<div><Stars rating={rating} size={star} /></div></section> : (
        <section className="verdict" aria-label={label}>
          {big}
          <div className="verdict-stars" role="img" aria-label={`${say(rating)} out of 5`} style={{ width: w + 2 * o, margin: `20px ${-o}px 0` }}>
            {[1, 2, 3, 4, 5].map((i) => <Star key={i} part={rating >= i ? 1 : rating >= i - 0.5 ? 0.5 : 0} size={star} />)}
          </div>
        </section>
      )}
      {after && <div className={come}>{after}</div>}
    </>
  );
}
