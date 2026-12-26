import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { lineWidth } from '../data/fit';
import { guess, guessOn, useData, userName } from '../data/store';
import { used } from '../data/usage';
import { Icon } from './Icon';
import { show, shownNow, type LogView } from './Log';
import { Title } from './Title';
import { say, Star, Stars } from './ui';

// What the other gave it is a guess first. You slide over the stars and let go. Then the number climbs to what it really
// was, past your guess or not all the way, and only after that you read why.

/** "4.5", as large as it's written here. */
const num = (r: number) => (r % 1 ? r.toFixed(1) : String(r));
const part = (r: number, i: number) => (r >= i ? 1 : r >= i - 0.5 ? 0.5 : 0);
/** A star doesn't fill its square: this much sticks out, so the first and last one line up with the words. */
const sticks = (size: number) => Math.round(size * 0.08);
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Five stars to guess with. A finger covers the one it's on, so `onOver` says what it would be. */
function GuessStars({ w, size, label, onOver, onGuess }: { w: number; size: number; label: string; onOver: (r: number) => void; onGuess: (r: number) => void }) {
  const [at, setAt] = useState(0);
  const down = useRef(false);
  const row = useRef<HTMLDivElement>(null);
  const over = (r: number, finger: boolean) => {
    setAt(r);
    onOver(finger ? r : 0);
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
    if (by) over(Math.min(5, Math.max(0.5, at ? at + by : by > 0 ? 0.5 : 5)), false);
    else if (e.key !== 'Enter' || !at) return;
    else onGuess(at);
    e.preventDefault();
  };
  return (
    <div ref={row} className="guess-stars" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0.5} aria-valuemax={5} aria-valuenow={at || undefined} aria-valuetext={at ? say(at) : 'No guess yet'}
      onPointerDown={(e) => {
        if (e.button) return;
        down.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        over(under(e), e.pointerType !== 'mouse');
      }}
      onPointerMove={(e) => (down.current || e.pointerType === 'mouse') && over(under(e), down.current && e.pointerType !== 'mouse')}
      onPointerUp={(e) => {
        if (!down.current) return;
        down.current = false;
        const r = under(e);
        if (r) onGuess(r);
        else over(0, false);
      }}
      onPointerCancel={() => {
        down.current = false;
        over(0, false);
      }}
      style={{ width: w + 2 * sticks(size), margin: `0 ${-sticks(size)}px` }} onPointerLeave={() => !down.current && over(0, false)} onBlur={() => over(0, false)} onKeyDown={key}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} part={part(at, i)} size={size} />)}
    </div>
  );
}

/** Asks what they gave it. `end` goes on the right of the last line, `before` is called just before it's shown. */
export function Ask({ v, w, q, star, end, before }: { v: LogView; w: number; q: number; star: number; end?: ReactNode; before: () => void }) {
  const [over, setOver] = useState(0);
  const text = `What did ${v.who} give it?`;
  const line = Math.round(q * 1.12);
  const tell = (r?: number) => {
    before();
    shownNow.add(v.log.id);
    if (!r) return show(v.log.id);
    used('guess');
    guess(v.log.id, r);
  };
  return (
    <section className="ask-them" aria-label={text}>
      <Title text={over ? num(over) : text} as="h2" w={w} h={line} max={q} min={18} lh={1.12} />
      <GuessStars w={w} size={star} label={text} onOver={setOver} onGuess={tell} />
      <div className="ask-foot"><button type="button" className="show" onClick={() => tell()}><Icon name="eye" size={20} />Just show me</button>{end}</div>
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
 * What it was: the number as large as it goes, the stars, and under them where the guess was. `row`: all of it on one
 * line, for a page that's opened for its comments. `fresh`: it's being shown right now. `after`: what follows once it's out.
 */
export function Verdict({ v, size, star, w, row, fresh, after }: { v: LogView; size: number; star: number; w: number; row?: boolean; fresh: boolean; after?: ReactNode }) {
  const g = useGuess(v);
  const [climbs] = useState(fresh && !calm());
  const n = useClimb(v.log.rating, climbs);
  const out = n === v.log.rating;
  const seen = <>{after && <div className={out ? (climbs ? 'rv' : undefined) : 'not-yet'}>{after}</div>}</>;
  const big = <span className="title verdict-n" aria-hidden="true" style={{ fontSize: size, lineHeight: `${Math.round(size * 0.84)}px` }}>{num(n)}</span>;
  if (row) {
    return (
      <>
        <section className="verdict in-row" aria-label={v.mine ? 'Your rating' : `${v.who}’s rating`}>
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
