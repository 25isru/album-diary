import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { fitTitle } from '../data/fit';
import { useSize } from '../data/media';
import { closeSheet, RATINGS, setWords, useData, userName, WORD_MAX, wordFor, type Sheet as SheetSpec } from '../data/store';
import { Icon } from '../components/Icon';
import { Menu, OnTop, Sheet } from '../components/Sheet';
import { say, Stars } from '../components/ui';

// Someone's ratings from 5 down to ½: every row is a bar of how many there are, with what they call it on it. One tap
// shows those albums. You write your own; the other's you can only read.

const MENU = 420;

export function RatingsSheet({ spec }: { spec: Extract<SheetSpec, { kind: 'ratings' }> }) {
  const { state } = useData();
  const { bp, w, h } = useSize();
  const phone = bp === 'phone';
  const mine = spec.who === state.me;
  const [editing, setEditing] = useState(false);
  const words = RATINGS.map((r) => wordFor(state, spec.who, r));
  const some = words.some(Boolean);
  const most = Math.max(1, ...spec.counts.values());
  const width = phone ? w : MENU;

  const row = phone ? Math.max(46, Math.min(58, Math.floor((h - 190) / 10) - 2)) : 44;
  // All of them in one size: the largest the longest one fits in.
  const room = width - (phone ? 58 : 56) - 54;
  const size = Math.min(...words.map((t) => fitTitle(t, room, row - 4, phone ? 29 : 23, { min: 15, one: 17, track: -0.035 }).size));
  const pick = (r: number) => { closeSheet(); spec.run(r); };

  const rows = RATINGS.map((r, i) => {
    const n = spec.counts.get(r) ?? 0;
    const inside = (
      <>
        {some && <b>{say(r)}</b>}
        <span className="grow">{words[i] ? <span className="rate-word" style={{ fontSize: size }}>{words[i]}</span> : <Stars rating={r} size={phone ? 26 : 21} gap={3} />}</span>
        <span className="n">{n}</span>
      </>
    );
    return (
      <button key={r} type="button" className={`rate-row${some ? '' : ' bare'}`} style={{ height: row }} disabled={!n} aria-label={`${words[i] ? `${words[i]}, ` : ''}${say(r)} star${r > 1 ? 's' : ''}, ${n} album${n === 1 ? '' : 's'}`} onClick={() => pick(r)}>
        {inside}
        {n > 0 && <span className="rate-bar" aria-hidden="true" style={{ clipPath: `inset(0 ${(100 - (n / most) * 100).toFixed(2)}% 0 0)` }}>{inside}</span>}
      </button>
    );
  });
  // The keyboard only comes up for a field that's focused during the tap.
  const first = useRef<HTMLInputElement>(null);
  const edit = () => {
    flushSync(() => setEditing(true));
    if (!phone || !some) first.current?.focus({ preventScroll: true });
  };
  const list = <div className={`rates${mine ? '' : ' theirs'}`}>{rows}{mine && <button type="button" className="rate-edit" style={{ height: phone ? 56 : 48 }} onClick={edit}><Icon name="pen" size={20} />{some ? 'Edit' : 'Write your own'}</button>}</div>;
  const label = mine ? 'Your ratings' : `${userName(spec.who)}’s ratings`;

  if (!phone && spec.at) {
    return (
      <Menu label={label} x={spec.at.x} y={spec.at.y} width={MENU} whole>
        {editing ? <div className="rates"><Fields first={first} row={row} onDone={() => setEditing(false)} /></div> : list}
      </Menu>
    );
  }
  return (
    <>
      <Sheet label={label} title="Rating"><div className="sheet-scroll rates-in">{list}</div></Sheet>
      <OnTop>{editing ? <Sheet key="e" label={label} size="full" className="rates-page" onClose={() => setEditing(false)}><Fields first={first} row={64} page onDone={() => setEditing(false)} /></Sheet> : null}</OnTop>
    </>
  );
}

/** Ten lines to write on. Whatever way you leave, what you wrote is kept. */
function Fields({ first, row, page, onDone }: { first: React.RefObject<HTMLInputElement | null>; row: number; page?: boolean; onDone: () => void }) {
  const { state } = useData();
  const [text, setText] = useState(() => new Map(RATINGS.map((r) => [r, wordFor(state, state.me, r)])));
  const latest = useRef(text);
  latest.current = text;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => () => setWords(latest.current), []);
  const done = () => { setWords(latest.current); onDone(); };
  const key = (e: KeyboardEvent, i: number) => {
    const by = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!by || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    const next = box.current!.querySelectorAll('input')[i + by];
    if (next) next.focus();
    else if (e.key === 'Enter') done();
  };
  const fields = RATINGS.map((r, i) => (
    <label key={r} className="rate-field" style={{ height: row }}>
      <b>{say(r)}</b>
      <input ref={i ? undefined : first} value={text.get(r)} maxLength={WORD_MAX} enterKeyHint={i < 9 ? 'next' : 'done'} autoComplete="off" aria-label={`${say(r)} star${r > 1 ? 's' : ''} in your words`} onKeyDown={(e) => key(e, i)} onChange={(e) => setText(new Map(text).set(r, e.target.value))} />
      {!text.get(r) && <Stars rating={r} size={page ? 26 : 21} gap={3} />}
    </label>
  ));
  if (page) {
    return (
      <>
        <div className="side-top"><h1>Your ratings</h1><button type="button" className="text-btn" onClick={done}>Done</button></div>
        <div ref={box} className="sheet-scroll">{fields}</div>
      </>
    );
  }
  return <div ref={box}>{fields}<button type="button" className="rate-edit" style={{ height: 48 }} onClick={done}><Icon name="check" size={20} stroke={2.4} />Done</button></div>;
}
