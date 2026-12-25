import { useEffect, useRef } from 'react';
import { logWhen, parseStamp, relDay } from '../data/dates';
import { useSaw } from '../data/front';
import { useSize } from '../data/media';
import { addComment, deleteComment, oneLine, openSheet, todayKey, toast, undoPoint, useData, userName } from '../data/store';
import type { Comment, Log, Rec } from '../data/types';
import { back } from '../router';
import { Composer } from '../components/Composer';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { By, Heart, LogBlock, openAlbum, Opens, Rating, Said, viewOf, Who } from '../components/Log';
import { BackBar, Page } from '../components/Page';
import { Title } from '../components/Title';
import { Empty, IconButton } from '../components/ui';

/** One log and its comments, in the album's colour. */
export function Post({ logId }: { logId: string }) {
  const { state, ready } = useData();
  const { bp, w, h } = useSize();
  useSaw(logId);
  const log = state.logs.find((l) => l.id === logId);
  // Within the same second, their ids still say which came first.
  const comments = state.comments.filter((c) => c.logId === logId).sort((a, b) => (`${a.createdAt} ${a.id}` < `${b.createdAt} ${b.id}` ? -1 : 1));
  const end = useRef<HTMLDivElement>(null);
  const here = useRef<Set<string> | null>(null); // the ones that were here already
  if (ready) here.current ??= new Set(comments.map((c) => c.id));
  const last = comments.at(-1)?.id;
  const newest = useRef(last);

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
    <section className="coms" aria-label="Comments">
      {v.pick && <Picked rec={v.pick} />}
      {comments.length ? <Comments list={comments} here={here.current} /> : !v.pick && <p className="soft">No comments yet</p>}
      <div ref={end} />
    </section>
  );
  const write = <Composer key={log.id} id={log.id} onSend={(t) => addComment(log.id, t)} />;
  const goBack = () => back('/feed');

  if (bp === 'phone') {
    return (
      <Page noTabs color={a.cover.bg} past={64} bar={<BackBar title={a.title} late onBack={goBack}>{edit}</BackBar>} foot={write}>
        <LogBlock log={log} slot="post" w={w} page />
        {talk}
      </Page>
    );
  }

  const when = logWhen(log.createdAt, log.date, todayKey());
  const name = (width: number, height: number, max: number, one?: number) => (
    <Opens className="talk-name" label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}>
      <Title text={a.title} as="h1" w={width} h={height} max={max} one={one} min={22} track={-0.035} />
      <By a={a} year />
    </Opens>
  );

  if (bp === 'desktop') {
    const half = Math.floor(w / 2);
    return (
      <Page noTabs color={a.cover.bg} className="split">
        <div className="split-half">
          <button type="button" className="flat" aria-label={`${a.title}, the album`} style={{ height: Math.min(half, h - 216) }} onClick={() => openAlbum(a.id)}><Cover album={a} px={half} slot="post" /></button>
          <BackBox onBack={goBack} />
          <div className="talk-head">
            <div className="talk-who"><Who v={v} when={when} size={17} page /><Heart v={v} size={26} /></div>
            {name(half - 56, 56, 52)}
            <div className="talk-stars"><Rating v={v} size={38} text={18} /></div>
          </div>
        </div>
        <div className="split-half talk">
          <div className="talk-top">{edit}</div>
          <div className="talk-scroll"><Said v={v} mood="all" size={reading(log)} className="talk-said" />{talk}</div>
          {write}
        </div>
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
          {name(w - cover - 44, 154, 48, 36)}
          <div className="talk-stars"><Rating v={v} size={Math.min(40, Math.floor((w - cover - 60) / 5))} text={18} /></div>
          <div className="to-end talk-who">{edit || <span />}<Heart v={v} size={26} /></div>
        </div>
      </div>
      <Said v={v} mood="all" size={reading(log) - 2} className="talk-said" />
      {talk}
    </Page>
  );
}

/** Short ones are set larger. */
const reading = (l: Log) => (l.review.length > 280 ? 21 : 26);

export const BackBox = ({ onBack }: { onBack: () => void }) => <IconButton icon="left" size={25} stroke={2.3} className="ink-box back-box" label="Back" onClick={onBack} />;

/** It started with a pick: who sent it, when, and what they said. */
function Picked({ rec }: { rec: Rec }) {
  const { state } = useData();
  return (
    <div className="com">
      <div><b>{rec.from === state.me ? 'You' : userName(rec.from)}</b> <span className="soft">picked it {relDay(rec.createdAt.slice(0, 10), todayKey())}</span></div>
      {rec.note && <p className="msg-text">{oneLine(rec.note)}</p>}
    </div>
  );
}

/** One after the other from the same person within a few minutes go under one name, as in a chat. */
const GROUP_MS = 7 * 60 * 1000;

function Comments({ list, here }: { list: Comment[]; here: Set<string> | null }) {
  const { state } = useData();
  const today = todayKey();
  const remove = (id: string) => {
    const undo = undoPoint();
    deleteComment(id);
    toast('Comment deleted', undo);
  };
  return list.map((c, i) => {
    const prev = list[i - 1];
    const mine = c.userId === state.me;
    const day = c.createdAt.slice(0, 10);
    const more = !!prev && prev.userId === c.userId && prev.createdAt.slice(0, 10) === day && parseStamp(c.createdAt).getTime() - parseStamp(prev.createdAt).getTime() < GROUP_MS;
    return (
      <div key={c.id} className={`com${more ? ' more' : ''}${mine ? ' mine' : ''}${!here || here.has(c.id) ? '' : ' rv'}`}>
        {!more && <div><b>{mine ? 'You' : userName(c.userId)}</b> <span className="soft">{day === today ? '' : `${relDay(day, today)}, `}{c.createdAt.slice(11, 16)}</span></div>}
        <p className="msg-text">{oneLine(c.text)}</p>
        {/* Like the send button, it leaves the keyboard as it is. */}
        {mine && <button type="button" className="com-x on-hover" aria-label="Delete comment" title="Delete" onMouseDown={(e) => e.preventDefault()} onClick={() => remove(c.id)}><Icon name="trash" size={18} stroke={1.9} /></button>}
      </div>
    );
  });
}
