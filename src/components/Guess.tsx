import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { fitLines, lineWidth } from '../data/fit';
import { guess, guessOn, useData, userName, wordFor } from '../data/store';
import { used } from '../data/usage';
import { Icon } from './Icon';
import { show, shownNow, type LogView } from './Log';
import { Title } from './Title';
import { say, Star, Stars } from './ui';

// What the other gave an album you've both logged is a guess first. You slide over the stars and let go. Then they climb to
// what it really was, past your guess or not all the way, and only after that you read why. Any other rating is just shown.
// Where someone has their own words for a rating, those take the place of the number.

/** "4.5", as large as it's written here. */
const num = (r: number) => (r % 1 ? r.toFixed(1) : String(r));
const part = (r: number, i: number) => (r >= i ? 1 : r >= i - 0.5 ? 0.5 : 0);
/** A star doesn't fill its square: this much sticks out, so the first and last one line up with the words. */
const sticks = (size: number) => Math.round(size * 0.08);
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What a rating is called, as large as there's room for. */
export function Called({ text, w, h, max }: { text: string; w: number; h: number; max: number }) {
  const { size, lines } = fitLines(text, w, h, max, 18, 0.96, -0.05);
  return <span className="title called" style={{ fontSize: size, lineHeight: `${Math.round(size * 0.96)}px` }}>{lines.map((l, i) => <span key={i}>{l} </span>)}</span>;
}

/** Five stars to guess with. A finger covers the one it's on, so `onOver` says what it would be. */
function GuessStars({ w, size, label, means, onOver, onGuess }: { w: number; size: number; label: string; means: (r: number) => string; onOver: (r: number) => void; onGuess: (r: number) => void }) {
  const [at, setAt] = useState(0);
  const down = useRef(false);
  const row = useRef<HTMLDivElement>(null);
  const over = (r: number) => {
    setAt(r);
    onOver(r);
  };
  const under = (e: PointerEvent) => {
    const b = row.current!.getBoundingClientRect();
    // Well above or below them is not on them any more.
    if (e.clientY < b.top - 60 || e.clientY > b.bottom + 60) return 0;
    const stars = [...row.current!.children].map((s) => s.getBoundingClientRect());
    const near = stars.reduce((n, s, i) => (Math.abs(e.clientX - (s.left + s.right) / 2) < Math.abs(e.clientX - (stars[n].left + stars[n].right) / 2) ? i : n), 0);
    return near + (e.clientX < (stars[near].left + stars[near].right) / 2 ? 0.5 : 1);
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (by) over(Math.min(5, Math.max(0.5, at ? at + by : by > 0 ? 0.5 : 5)));
    else if (e.key !== 'Enter' || !at) return;
    else onGuess(at);
    e.preventDefault();
  };
  return (
    <div ref={row} className="guess-stars" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0.5} aria-valuemax={5} aria-valuenow={at || undefined} aria-valuetext={at ? [say(at), means(at)].filter(Boolean).join(', ') : 'No guess yet'}
      onPointerDown={(e) => {
        if (e.button) return;
        down.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        over(under(e));
      }}
      onPointerMove={(e) => (down.current || e.pointerType === 'mouse') && over(under(e))}
      onPointerUp={(e) => {
        if (!down.current) return;
        down.current = false;
        const r = under(e);
        if (r) onGuess(r);
        else over(0);
      }}
      onPointerCancel={() => {
        down.current = false;
        over(0);
      }}
      style={{ width: w + 2 * sticks(size), margin: `0 ${-sticks(size)}px` }} onPointerLeave={() => !down.current && over(0)} onBlur={() => over(0)} onKeyDown={key}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} part={part(at, i)} size={size} />)}
    </div>
  );
}

/**
 * Asks what they gave it, or on an album you don't know, only offers to show it. While you slide, what that rating means to
 * them takes the whole place above the stars: a finger covers what's under them. `head` is what the page has up there,
 * `h` how high the question is, `end` goes on the right of the last line, `before` is called just before it's shown.
 */
export function Ask({ v, w, h, max, star, head, end, before }: { v: LogView; w: number; h: number; max: number; star: number; head?: ReactNode; end?: ReactNode; before: () => void }) {
  const { state } = useData();
  const [over, setOver] = useState(0);
  const up = useRef<HTMLDivElement>(null);
  const text = `What did ${v.who} give it?`;
  const word = (r: number) => wordFor(state, v.log.userId, r);
  const tell = (r?: number) => {
    before();
    shownNow.add(v.log.id);
    if (!r) return show(v.log.id);
    used('guess');
    guess(v.log.id, r);
  };
  const foot = (say: string) => <div className={over ? 'ask-foot not-yet' : 'ask-foot'}><button type="button" className="show" onClick={() => tell()}><Icon name="eye" size={20} />{say}</button>{end}</div>;
  // With the place to itself it's as large as the question would be.
  if (!v.known) return <section className="ask-them" aria-label={`${v.who}’s rating`}>{head ? <>{head}{foot('Show rating')}</> : <button type="button" className="show title ask-show" style={{ fontSize: max }} onClick={() => tell()}><Icon name="eye" size={Math.round(max * 0.9)} stroke={2.3} />Show rating</button>}</section>;
  return (
    <section className="ask-them" aria-label={text}>
      <div ref={up} className={over ? 'ask-up over' : 'ask-up'}>
        {head}
        <div className="ask-q" style={{ height: h }}><Title text={text} as="h2" w={w} h={h} max={max} min={18} lh={1.06} /></div>
        {over > 0 && <div className="ask-word" aria-hidden="true"><b>{text}</b><Called text={word(over) || num(over)} w={w} h={up.current!.offsetHeight - 30} max={120} /></div>}
      </div>
      <GuessStars w={w} size={star} label={text} means={word} onOver={setOver} onGuess={tell} />
      {foot('Just show me')}
    </section>
  );
}

/** Who guessed, and what: you on theirs, them on yours. */
function useGuess({ log, mine }: LogView) {
  const { state } = useData();
  const by = mine ? Object.keys(state.users).find((u) => u !== log.userId) : state.me;
  const r = by && guessOn(state, by, log);
  return r ? { r, text: `${mine ? userName(by) : 'You'} said ${num(r)}` } : null;
}

const WAIT = 300;
const STEP = 95;
/** Counts up to what it was, half a star at a time. The last ones take longer. `on`: whether to, or it's simply there. */
function useClimb(to: number, on: boolean) {
  const [n, setN] = useState(on ? 0 : to);
  useEffect(() => {
    if (!on) return setN(to);
    const steps = to * 2;
    const when = Array.from({ length: steps }, (_, i) => WAIT + STEP * (i + 1) + (i >= steps - 2 ? STEP * (i - steps + 3) : 0));
    const timers = when.map((ms, i) => window.setTimeout(() => setN((i + 1) / 2), ms));
    return () => timers.forEach(window.clearTimeout);
  }, [to, on]);
  return n;
}

/**
 * What it was: their words for it or the number, as large as it goes, the stars, and under them where the guess was. `row`:
 * smaller, for a page that's opened for its comments. `fresh`: it's being shown right now. `after`: what follows once it's out.
 * `line`: how large words may be, if they have to stay on one line.
 */
export function Verdict({ v, size, star, w, row, line, fresh, after }: { v: LogView; size: number; star: number; w: number; row?: boolean; line?: number; fresh: boolean; after?: ReactNode }) {
  const { state } = useData();
  const word = wordFor(state, v.log.userId, v.log.rating);
  const g = useGuess(v);
  const [climbs] = useState(fresh && v.known && !calm());
  const n = useClimb(v.log.rating, climbs);
  const out = n === v.log.rating;
  const come = out ? (fresh ? 'rv' : undefined) : 'not-yet';
  const seen = <>{after && <div className={come}>{after}</div>}</>;
  const big = word ? <div className={come}><Called text={word} w={w} h={line ? Math.round(line * 0.96) : row ? Math.round(size * 1.1) : size} max={line ?? Math.round(size * (row ? 0.62 : 0.9))} /></div> : <span className="title verdict-n" aria-hidden="true" style={{ fontSize: size, lineHeight: `${Math.round(size * 0.84)}px` }}>{num(n)}</span>;
  if (row) {
    return (
      <>
        <section className={`verdict in-row${word ? ' worded' : ''}`} aria-label={v.mine ? 'Your rating' : `${v.who}’s rating`}>
          {big}<div><Stars rating={v.log.rating} size={star} />{g && <p className="soft">{g.text}</p>}</div>
        </section>
        {seen}
      </>
    );
  }
  // Under the middle of the star, or of the half. The words stay within the row.
  const o = sticks(star);
  const at = g ? (Math.ceil(g.r) - 1) * ((w + 2 * o - star) / 4) - o + star * (g.r % 1 ? 0.28 : 0.5) : 0;
  const words = g ? lineWidth(g.text, 16, 600) + 2 : 0;
  return (
    <>
      <section className="verdict" aria-label={v.mine ? 'Your rating' : `${v.who}’s rating`}>
        {big}
        <div className={`verdict-stars${out && climbs && g?.r === v.log.rating ? ' right' : ''}`} role="img" aria-label={`${say(v.log.rating)} out of 5`} style={{ width: w + 2 * o, margin: `20px ${-o}px 0` }}>
          {[1, 2, 3, 4, 5].map((i) => <Star key={i} part={part(n, i)} size={star} />)}
        </div>
        {g && <p className={climbs ? 'verdict-g rv' : 'verdict-g'}><i style={{ left: at }} /><span style={{ left: Math.max(0, Math.min(w - words, at - words / 2)) }}>{g.text}</span></p>}
      </section>
      {seen}
    </>
  );
}
