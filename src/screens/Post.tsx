import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { logWhen, parseStamp, relDay } from '../data/dates';
import { useSaw } from '../data/front';
import { useSize } from '../data/media';
import { addComment, oneLine, openSheet, todayKey, toast, undoPoint, unsay, useData, userName } from '../data/store';
import type { Comment, Log, Rec } from '../data/types';
import { back } from '../router';
import { Composer } from '../components/Composer';
import { Cover } from '../components/Cover';
import { useSplit } from '../components/Edge';
import { Icon } from '../components/Icon';
import { Ask, Verdict } from '../components/Guess';
import { By, Heart, LogBlock, openAlbum, Opens, Said, viewOf, Who } from '../components/Log';
import { BackBar, Page } from '../components/Page';
import { Title } from '../components/Title';
import { Moves } from '../components/moves';
import { Empty, IconButton } from '../components/ui';

/** One log and its comments, in the album's colour. Theirs says what they gave it when you ask, or asks you first (see Guess.tsx). */
export function Post({ logId }: { logId: string }) {
  const { state, ready } = useData();
  const { bp, w, h } = useSize();
  const [left, line] = useSplit('album', w, 'How wide the cover is');
  useSaw(logId);
  const log = state.logs.find((l) => l.id === logId);
  // Within the same second, their ids still say which came first.
  const comments = state.comments.filter((c) => c.logId === logId && c.text).sort((a, b) => (`${a.createdAt} ${a.id}` < `${b.createdAt} ${b.id}` ? -1 : 1));
  const end = useRef<HTMLDivElement>(null);
  const here = useRef<Set<string> | null>(null); // the ones that were here already
  if (ready) here.current ??= new Set(comments.map((c) => c.id));
  const last = comments.at(-1)?.id;
  const newest = useRef(last);
  const hidden = !!log && viewOf(state, log).hidden;
  /** It was hidden when you came, so what you see now has just been shown. */
  const asked = useRef(false);
  if (hidden) asked.current = true;
  /** Opened for its comments: then the rating takes a single line. Settled once, so nothing moves while you write the first one. */
  const talked = useRef<boolean | null>(null);
  if (ready && log) talked.current ??= comments.length > 0;
  /** Where the page's cover was just before the rating was shown. */
  const was = useRef<DOMRect | null>(null);
  const cover_ = () => end.current?.closest('.page')?.querySelector<HTMLElement>('[data-slot="post"]');
  const before = () => { was.current = cover_()?.getBoundingClientRect() ?? null; };

  // On a phone the cover makes room for the number, and goes there from where it was.
  useLayoutEffect(() => {
    const from = was.current;
    const el = cover_();
    was.current = null;
    if (hidden || !from || !el) return;
    el.closest('.frame-scroll')?.scrollTo(0, 0);
    const to = el.getBoundingClientRect();
    if (Math.abs(to.width - from.width) < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frame = el.closest<HTMLElement>('.frame');
    const move = el.animate(
      [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: 460, easing: 'cubic-bezier(.32, .72, 0, 1)' }
    );
    // It passes under the bar and over the words, which come in behind it.
    frame?.setAttribute('data-making-room', '');
    move.onfinish = move.oncancel = () => frame?.removeAttribute('data-making-room');
  }, [hidden]);

  // A new comment: scroll so it sits just above the comment line.
  useEffect(() => {
    const box = end.current?.closest('.talk-scroll, .frame-scroll') ?? document.documentElement;
    if (last && last !== newest.current && here.current && !here.current.has(last)) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    newest.current = last;
  }, [last]);

  if (!log) {
    return <Page noTabs bar={<BackBar onBack={() => back('/feed')} />}>{ready && <Empty title="This log is gone" top={200}><button type="button" className="btn" onClick={() => back('/feed')}>Back to Feed</button></Empty>}</Page>;
  }

  const v = viewOf(state, log);
  const { a } = v;
  const edit = v.mine && <button type="button" className="text-btn" onClick={() => openSheet({ kind: 'log', editId: log.id })}>Edit</button>;
  const talk = (
    <section className={v.pick || comments.length ? 'coms' : undefined} aria-label="Comments">
      {v.pick && <Picked rec={v.pick} />}
      <Comments list={comments} />
      <div ref={end} />
    </section>
  );
  const write = <Composer key={log.id} id={log.id} onSend={(t) => addComment(log.id, t)} />;
  const goBack = () => back('/feed');

  const when = logWhen(log.createdAt, log.date, todayKey());
  /** The question, or the answer and what goes with it, `room` wide. */
  const inRow = !asked.current && !!talked.current;
  const rating = (room: number, [q, max]: [number, number], star: number, number: number, said: number, head?: ReactNode) => (v.hidden
    ? <Ask v={v} w={room} h={q} max={max} star={star} head={head} end={head && <Heart v={v} size={24} />} before={before} />
    : <Verdict v={v} w={room} star={inRow ? (bp === 'phone' ? 28 : 38) : star} size={inRow ? (bp === 'phone' ? 72 : 100) : number} row={inRow} fresh={asked.current} after={<Said v={v} mood="all" size={said} className="talk-said" />} />);

  if (bp === 'phone') {
    const room = w - 32;
    const star = Math.min(62, Math.floor((room - 28) / 5));
    // What's left under the small cover for the number, with the stars and some of what was said still in view.
    const number = Math.round(Math.max(96, Math.min(214, w * 0.55, h - 504)));
    const said = log.review.length > 200 ? 17 : 21;
    // The whole cover, where the question fits under it.
    if (v.hidden && h - w >= 370) {
      return (
        <Page noTabs color={a.cover.bg} over past={w - 60} bar={<BackBar title={a.title} late onBack={goBack} />} foot={write}>
          <button type="button" className="flat ask-cover" aria-label={`${a.title}, the album`} style={{ height: w }} onClick={() => openAlbum(a.id)}><Cover album={a} px={w} slot="post" /></button>
          {rating(room, [31, 28], star, number, said, (
            <div className="ask-head">
              <Who v={v} when={when} size={15} room={room} page />
              <Opens className="ask-name" label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Title text={a.title} as="h1" w={room} h={40} max={34} min={20} track={-0.03} /></Opens>
            </div>
          ))}
          {talk}
        </Page>
      );
    }
    return (
      <Page noTabs color={a.cover.bg} past={64} bar={<BackBar title={a.title} late onBack={goBack}>{edit}</BackBar>} foot={write}>
        <LogBlock log={log} slot="post" w={w} page>{rating(room, [86, 40], star, number, said)}</LogBlock>
        {talk}
      </Page>
    );
  }

  const name = (width: number, height: number, max: number, one?: number) => (
    <Opens className="talk-name" label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}>
      <Title text={a.title} as="h1" w={width} h={height} max={max} one={one} min={22} track={-0.035} />
      <By a={a} year />
    </Opens>
  );

  if (bp === 'desktop') {
    const side = w - left;
    const room = Math.min(620, side - 56);
    return (
      <Page noTabs color={a.cover.bg} className="split" left={left}>
        <div className="split-half">
          <button type="button" className="flat" aria-label={`${a.title}, the album`} style={{ height: Math.min(left, h - 176) }} onClick={() => openAlbum(a.id)}><Cover album={a} px={left} slot="post" /></button>
          <BackBox onBack={goBack} />
          <div className="talk-head">
            <div className="talk-who"><Who v={v} when={when} size={17} page /><Heart v={v} size={26} /></div>
            {name(left - 56, 56, 52)}
          </div>
        </div>
        <div className="split-half talk">
          <div className="talk-top">{edit}</div>
          <div className="talk-scroll">{rating(room, [124, 58], Math.min(104, Math.floor((room - 48) / 5)), Math.round(Math.min(300, side * 0.42, h * 0.32)), reading(log))}{talk}</div>
          {write}
        </div>
        {line}
      </Page>
    );
  }

  const cover = Math.round(Math.min(400, w * 0.55));
  return (
    <Page noTabs color={a.cover.bg} over past={cover - 90} bar={<BackBar title={a.title} late onBack={goBack} />} foot={write}>
      <div className="album-top">
        <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} size={cover} slot="post" /></button>
        <div className="album-side">
          <Who v={v} when={when} size={17} room={w - cover - 44} page />
          {name(w - cover - 44, 210, 56, 40)}
          <div className="to-end talk-who">{edit || <span />}<Heart v={v} size={26} /></div>
        </div>
      </div>
      {rating(Math.min(560, w - 56), [116, 54], 92, 240, reading(log) - 2)}
      {talk}
    </Page>
  );
}

/** Short ones are set larger. */
const reading = (l: Log) => (l.review.length > 280 ? 21 : 26);

export const BackBox = ({ onBack }: { onBack: () => void }) => <IconButton icon="left" size={25} stroke={2.3} className="ink-box back-box" label="Back" onClick={onBack} />;

/** It started with a pick: who sent it, when, and what they said. */
export function Picked({ rec }: { rec: Rec }) {
  const { state } = useData();
  return (
    <div className="com">
      <div><b>{rec.from === state.me ? 'You' : userName(rec.from)}</b> <span className="soft">picked it {relDay(rec.createdAt.slice(0, 10), todayKey())}</span></div>
      {rec.note && <p className="msg-text">{oneLine(rec.note)}</p>}
    </div>
  );
}

/** How many of the comments there are at first. */
const LAST = 5;
/** One after the other from the same person within a few minutes go under one name, as in a chat. */
const GROUP_MS = 7 * 60 * 1000;

export function Comments({ list }: { list: Comment[] }) {
  const { state } = useData();
  const today = todayKey();
  // It's mostly said in Messages by now. Here are the last ones.
  const [every, setEvery] = useState(false);
  const from = every || list.length <= LAST + 1 ? 0 : list.length - LAST;
  const remove = (id: string) => {
    const undo = undoPoint();
    unsay(id);
    toast('Comment deleted', undo);
  };
  const rows = list.slice(from).map((c, k) => {
    const prev = k ? list[from + k - 1] : undefined;
    const mine = c.userId === state.me;
    const day = c.createdAt.slice(0, 10);
    const more = !!prev && prev.userId === c.userId && prev.createdAt.slice(0, 10) === day && parseStamp(c.createdAt).getTime() - parseStamp(prev.createdAt).getTime() < GROUP_MS;
    return (
      <div key={c.id} className={`com${more ? ' more' : ''}${mine ? ' mine' : ''}`}>
        {!more && <div><b>{mine ? 'You' : userName(c.userId)}</b> <span className="soft">{day === today ? '' : `${relDay(day, today)}, `}{c.createdAt.slice(11, 16)}</span></div>}
        <p className="msg-text">{oneLine(c.text)}</p>
        {/* Like the send button, it leaves the keyboard as it is. */}
        {mine && <button type="button" className="com-x on-hover" aria-label="Delete comment" title="Delete" onMouseDown={(e) => e.preventDefault()} onClick={() => remove(c.id)}><Icon name="trash" size={18} stroke={1.9} /></button>}
      </div>
    );
  });
  return <>{from > 0 && <button type="button" className="all-coms" onClick={() => setEvery(true)}>All {list.length} comments<Icon name="down" size={17} stroke={2.4} /></button>}<Moves className="com-list" rises of={list.map((c) => c.id).join()}>{rows}</Moves></>;
}
