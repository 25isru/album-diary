import { Fragment, memo, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { album, knownAlbum } from '../data/albums';
import { fmtDay, fmtLong, fmtShort, relDay } from '../data/dates';
import { focusSay, getDraft, setDraft } from '../data/draft';
import { inFront, onFront } from '../data/front';
import { ALL_REACTIONS, REACTIONS } from '../data/reactions';
import { dismissToast, friendJoined, friendOf, heardAll, newTalk, olderMessages, react, toast, toastHas, todayKey, undoPoint, unsay, useData, useOlder, userName } from '../data/store';
import { gist, timeline, type Line } from '../data/talk';
import { norm } from '../data/titles';
import type { Album, Log, State } from '../data/types';
import { useTyping } from '../data/typing';
import { Field } from './AlbumPicker';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { openLog } from './Log';
import { Reaction } from './Reaction';
import { Said, type Opened } from './Said';
import { useCloses } from './Sheet';
import { calm, EASE, Moves, useLeaving } from './moves';
import { BoneRow, Empty, IconButton } from './ui';

// The conversation itself: what's been said, day by day, and what you can do with it. What you write is in Say.tsx.

/** Said this soon after each other, it's one go: they stand closer together, and only the last one has the time. */
const TOGETHER = 5 * 60_000;
const SCREEN = 60;
const MORE = 20;
/** Further from the end than this, you're reading back. */
const FAR = 40;
const hovers = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Is the conversation on the screen? Then what comes in needs no message about it. */
let open = 0;
export const talkOpen = () => open > 0;

const dayOf = (l: Line) => l.at.slice(0, 10);
const time = (at: string) => at.slice(11, 16);
const since = (a: Line, b: Line) => Date.parse(b.at) - Date.parse(a.at);

/** What you both logged that day, small, and what day it was. */
function Day({ day, logs }: { day: string; logs: Log[] }) {
  const today = todayKey();
  const rel = relDay(day, today);
  return (
    <div className="dm-day">
      {logs.map((l) => <button key={l.id} type="button" className="flat" aria-label={`${album(l.albumId).title}, the log`} onClick={() => openLog(l.id)}><Cover album={album(l.albumId)} size={26} /></button>)}
      <span>{rel === 'today' ? 'Today' : rel === 'yesterday' ? 'Yesterday' : fmtLong(day)}</span>
    </div>
  );
}

const Stickers = ({ line }: { line: Line }) => {
  const all = Object.entries(line.reacts ?? {});
  return <Moves className="dm-stickers" pops of={all.join()}>{all.map(([u, r]) => <Reaction key={u + r} kind={r} h={r === 'heart' ? 34 : 42} label={`${userName(u)}: ${REACTIONS[r]}`} />)}</Moves>;
};

/** One message. There can be hundreds of them, so each is only drawn again when something about it changes. `a`: its album, for when that comes in later. */
const Row = memo(function Row({ line, log, quoted, mine, strip, lead, end, away, on }: {
  line: Line; log?: Log; a?: Album; quoted?: Line; mine: boolean; strip: boolean; lead: boolean; end?: string; away: boolean;
  on: { hold: (id: string) => void; reply: (id: string) => void; jump: (id: string) => void; photo: (photo: Opened) => void };
}) {
  const stuck = Object.keys(line.reacts ?? {}).length;
  return (
    <div className={`dm-row${mine ? ' mine' : ''}${lead ? ' lead' : ''}${stuck ? ' stuck' : ''}${away ? ' held' : ''}`} data-line={line.id}>
      <div className="dm-in" onContextMenu={hovers ? (e) => {
        if ((e.target as Element).closest('a') || window.getSelection()?.toString()) return;
        e.preventDefault();
        on.hold(line.id);
      } : undefined}>
        <Said line={line} log={log} mine={mine} strip={strip} quoted={quoted} onJump={on.jump} onPhoto={on.photo} end={end && <span className="dm-end">{end}</span>} />
        <Stickers line={line} />
      </div>
      {hovers && <span className="dm-tools" style={stuck ? { '--stuck': stuck } as CSSProperties : undefined}><IconButton icon="cat" size={21} label="React" onClick={() => on.hold(line.id)} /><IconButton icon="reply" size={21} label="Reply" onClick={() => on.reply(line.id)} /></span>}
    </div>
  );
});

/** What you can do with a message. The rest of the conversation goes dark, and the message stays where it is, if there's room around it. */
function Held({ line, at, log, quoted, leaving, gone, onClose, onReply, onEdit }: {
  line: Line; at: DOMRect; log?: Log; quoted?: Line; leaving: boolean; gone: boolean; onClose: () => void; onReply: () => void; onEdit: () => void;
}) {
  const { state } = useData();
  const ref = useRef<HTMLDivElement>(null);
  const col = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; most: number } | null>(null);
  useCloses(onClose, !leaving);
  const mine = line.by === state.me;
  const chosen = line.reacts?.[state.me];
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setFit({ w: box.width, most: box.height });
  }, []);
  /** How far from its own place it had to go. */
  const off = useRef(0);
  const w = fit ? Math.min(62, Math.floor((fit.w - 24) / ALL_REACTIONS.length)) : 48;
  useLayoutEffect(() => {
    if (!fit) return;
    const box = ref.current!.getBoundingClientRect();
    const el = col.current!;
    const msg = el.querySelector<HTMLElement>('.dm-held-msg')!;
    // As near to where it was as it goes.
    const spare = box.height - el.offsetHeight - 16;
    const want = at.top - box.top - msg.offsetTop;
    const y = Math.max(8, Math.min(want, 8 + spare));
    el.style.top = `${y}px`;
    off.current = want - y;
    if (Math.abs(want - y) > 1) msg.animate([{ transform: `translateY(${want - y}px)` }, { transform: 'none' }], { duration: 260, easing: EASE });
  }, [fit, at]);
  // And back into it.
  useLayoutEffect(() => {
    if (leaving && Math.abs(off.current) > 1) col.current!.querySelector('.dm-held-msg')!.animate([{ transform: 'none' }, { transform: `translateY(${off.current}px)` }], { duration: 200, easing: EASE, fill: 'forwards' });
  }, [leaving]);
  useEffect(() => col.current!.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), []);

  const act = (run: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
    run();
  };
  const copy = () => navigator.clipboard.writeText(line.text).then(() => toast('Copied'), () => toast('Couldn’t copy'));
  const remove = () => {
    const undo = undoPoint();
    unsay(line.id);
    toast('Deleted', { label: 'Undo', run: undo });
  };
  const words: [string, () => void, string?][] = [['Reply', onReply]];
  if (line.text) words.push(['Copy', copy]);
  if (mine) words.push([line.text ? 'Edit' : 'Add words', onEdit], ['Delete', remove, 'danger']);
  return (
    <div ref={ref} className={`dm-held${leaving ? ' leaving' : ''}${gone ? ' gone' : ''}`} role="dialog" aria-label="Message" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); if (hovers) onClose(); /* a finger that's still down says this too */ }}>
      <div ref={col} className={`dm-held-in${mine ? ' mine' : ''}`} style={{ visibility: fit ? undefined : 'hidden' }}>
        <div className="dm-faces" role="group" aria-label="React">
          {ALL_REACTIONS.map((r, i) => (
            <button key={r} type="button" aria-label={REACTIONS[r]} title={REACTIONS[r]} aria-pressed={r === chosen} style={{ width: w, animationDelay: `${i * 22}ms` }} onClick={act(() => react(line.id, r))}>
              <Reaction kind={r} h={Math.round((w - 6) * 0.875)} />
            </button>
          ))}
        </div>
        <div className="dm-held-msg" style={{ maxHeight: fit ? Math.max(60, fit.most - 130 - words.length * 46 - w) : undefined }}><Said line={line} log={log} mine={mine} strip quoted={quoted} /></div>
        <div className="dm-acts">
          {words.map(([text, run, kind], i) => <button key={text} type="button" className={kind} style={{ animationDelay: `${40 + i * 30}ms` }} onClick={act(run)}>{text}</button>)}
        </div>
        <span className="dm-held-at">{fmtShort(dayOf(line))}, {time(line.at)}{line.edited && ', edited'}</span>
      </div>
    </div>
  );
}

/** Finding something that was said. */
function Find({ lines, state, leaving, onPick, onClose }: { lines: Line[]; state: State; leaving: boolean; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  useCloses(onClose, !leaving);
  useEffect(() => olderMessages(true), []);
  const term = norm(q);
  const found: Line[] = [];
  if (term) {
    for (let i = lines.length - 1; i >= 0 && found.length < 100; i--) {
      const l = lines[i];
      const id = l.send?.kind === 'album' || l.send?.kind === 'song' ? l.send.albumId : state.logs.find((x) => x.id === l.about)?.albumId;
      const a = id && album(id);
      if (norm([l.text, l.send?.kind === 'song' && l.send.track, a && `${a.title} ${a.artist}`].filter(Boolean).join(' ')).includes(term)) found.push(l);
    }
  }
  const today = todayKey();
  return (
    <div className={`dm-over find${leaving ? ' leaving' : ''}`} role="dialog" aria-label="Search messages">
      <div className="dm-over-top"><Field value={q} onChange={setQ} placeholder="Search messages" autoFocus /><IconButton icon="x" label="Close search" onClick={onClose} /></div>
      <div className="dm-over-scroll scrolls">
        {found.map((l) => {
          const id = l.send?.kind === 'album' || l.send?.kind === 'song' ? l.send.albumId : state.logs.find((x) => x.id === l.about)?.albumId;
          return (
            <button key={l.id} type="button" className="dm-hit" onClick={() => onPick(l.id)}>
              {id && <Cover album={album(id)} size={48} />}
              <span className="grow"><span className="dm-hit-who"><b>{l.by === state.me ? 'You' : userName(l.by)}</b><span>{dayOf(l) === today ? time(l.at) : fmtDay(dayOf(l))}</span></span><Around text={gist(state, l)} q={q.trim()} /></span>
            </button>
          );
        })}
        {term && !found.length && <Empty title={`Nothing with “${q.trim()}”`} top={80} />}
      </div>
    </div>
  );
}
/** The part of it that has what you looked for, on one line. */
function Around({ text, q }: { text: string; q: string }) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <span className="ellipsis">{text}</span>;
  const from = i > 26 ? text.lastIndexOf(' ', i - 14) + 1 : 0;
  return <span className="ellipsis">{from > 0 && '…'}{text.slice(from, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</span>;
}

/** A photo as large as it goes. It comes out of the conversation, and goes back into it. */
function Large({ photo: { url, w, h, from }, leaving, onClose }: { photo: Opened; leaving: boolean; onClose: () => void }) {
  const img = useRef<HTMLImageElement>(null);
  useCloses(onClose, !leaving);
  useLayoutEffect(() => {
    const el = img.current!;
    if (calm()) return;
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const there = from.isConnected && a.width > 0 && a.bottom > 0 && a.top < window.innerHeight;
    const small = there ? { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` } : { transform: 'scale(.94)', opacity: 0 };
    el.animate(leaving ? [{ transform: 'none' }, small] : [small, { transform: 'none' }], { duration: leaving ? 240 : 320, easing: EASE, fill: leaving ? 'forwards' : 'none' });
  }, [leaving]);
  // There's only one of it.
  useLayoutEffect(() => {
    from.style.visibility = 'hidden';
    return () => { from.style.visibility = ''; };
  }, [from]);
  return createPortal(
    <div className={`dm-large${leaving ? ' leaving' : ''}`} role="dialog" aria-label="Photo" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <img ref={img} src={url} alt="" style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, ${w}px, 100dvh * ${(w / h).toFixed(4)})` }} />
      <IconButton icon="x" label="Close" onClick={onClose} />
    </div>, document.querySelector('.app')!);
}

/** Everything there is to put on the screen, for a page of its own (Messages.tsx) or beside another one (Dock.tsx). */
export function useTalk(): { list: ReactNode; over: ReactNode; find: ReactNode; down: ReactNode; toEnd: () => void } {
  const { state, ready } = useData();
  const { me } = state;
  const friend = friendOf(me);
  const older = useOlder();
  const typing = useTyping(me);
  const lines = timeline(state, older);
  const box = useRef<HTMLDivElement>(null);
  const scroller = () => box.current?.closest<HTMLElement>('.frame-scroll') ?? null;
  const rowOf = (id: string | undefined) => (id ? box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`) ?? null : null);
  const [shown, setShown] = useState(SCREEN);
  /** Where what was new to you began, until you say something yourself. */
  const [mark, setMark] = useState<string | null>(null);
  const [held, setHeld] = useState<{ id: string; at: DOMRect } | null>(null);
  const [photo, setPhoto] = useState<Opened | null>(null);
  const [finding, setFinding] = useState(false);
  const [far, setFar] = useState(false);
  /** The message to go to, as soon as it's there. */
  const [goal, setGoal] = useState<string | null>(null);

  const news = ready ? new Set(newTalk(state, me).map((x) => x.id.slice(2))) : new Set<string>();
  const first = lines.find((l) => news.has(l.id))?.id;
  const end = lines.at(-1);
  const opened = useRef(false);
  const seeing = () => opened.current && inFront() && (scroller()?.scrollTop ?? 0) > -FAR;

  useEffect(() => {
    open++;
    if (toastHas('Open')) dismissToast(); // the message about one of these
    return () => { open--; };
  }, []);

  // Before anything is marked as read: that's where the line goes. Then it opens there, or at the end if that's nearer.
  useLayoutEffect(() => {
    if (!ready) return;
    if (first && !seeing()) setMark((m) => (m && news.has(m) ? m : first));
  }, [ready, first]);
  useLayoutEffect(() => {
    if (!ready || opened.current || (first && !mark)) return;
    opened.current = true;
    const s = scroller();
    const row = rowOf(mark ?? undefined);
    if (!s || !row) return;
    const above = row.getBoundingClientRect().top - s.getBoundingClientRect().top - 130;
    if (above < 0) s.scrollTop += above;
  }, [ready, first, mark]);
  const look = () => { if (seeing()) heardAll(); };
  useEffect(() => {
    if (ready) look();
  }, [ready, lines, mark]);
  useEffect(() => onFront(look), []);

  // Something new at the end moves up what's there. While you're reading back, what you're reading stays put.
  const stays = (was: Map<HTMLElement, DOMRect>) => {
    const s = scroller();
    if (!s || !opened.current || s.scrollTop >= -FAR || end?.by === me) return;
    const there = [...was].filter(([e, r]) => e.isConnected && r.top < window.innerHeight)[0];
    if (there) s.scrollTop -= there[1].top - there[0].getBoundingClientRect().top;
  };

  const toEnd = () => {
    setMark(null);
    setFar(false);
    scroller()?.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Further back: more of what's here, and then more from the database.
  const from = Math.max(0, lines.length - Math.max(shown, mark ? lines.length - lines.findIndex((l) => l.id === mark) + 12 : 0));
  const more = useRef(() => {});
  const asked = useRef(0);
  // Only once it's on the screen: a batch that's still being drawn would ask for the one after it, and never get done.
  useLayoutEffect(() => { more.current = () => {
    const want = lines.length - from + MORE;
    if (from > 0 && asked.current !== want) {
      asked.current = want;
      startTransition(() => setShown(want)); // a bit at a time, in between the scrolling
    }
    if (from === 0 && older) olderMessages();
  }; });
  useEffect(() => {
    const s = scroller();
    if (!s) return;
    const scrolled = () => {
      setFar(s.scrollTop < -Math.max(320, s.clientHeight * 0.6));
      if (s.scrollHeight - s.clientHeight + s.scrollTop < 2600) more.current();
      look();
    };
    s.addEventListener('scroll', scrolled, { passive: true });
    // Not right away: when there's more to come, the frames in between are for the scrolling.
    const t = requestAnimationFrame(scrolled);
    return () => {
      cancelAnimationFrame(t);
      s.removeEventListener('scroll', scrolled);
    };
  }, [from, older, ready]);

  const jump = (id: string) => {
    const i = lines.findIndex((l) => l.id === id);
    if (i >= 0) setShown((n) => Math.max(n, lines.length - i + 15));
    else if (older) olderMessages(true);
    else return;
    setGoal(id);
  };
  useLayoutEffect(() => {
    const row = rowOf(goal ?? undefined);
    if (!row) return;
    setGoal(null);
    row.scrollIntoView({ block: 'center' });
    row.querySelector('.dm-stack')!.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 900 });
  });

  const hold = (id: string) => {
    const el = rowOf(id)?.querySelector('.dm-stack');
    if (!el) return;
    window.getSelection()?.removeAllRanges();
    setHeld({ id, at: el.getBoundingClientRect() });
  };
  const reply = (id: string) => {
    const d = getDraft();
    setDraft({ re: id, edit: undefined, pick: undefined, text: d.edit ? '' : d.text });
    focusSay();
  };
  const edit = (l: Line) => {
    setDraft({ edit: l.id, text: l.text, re: undefined, attach: undefined, pick: undefined });
    focusSay();
  };
  useTouch(box, { hold, reply, love: (id) => react(id, 'heart') });
  const acts = useRef({ hold, reply, jump });
  acts.current = { hold, reply, jump };
  const on = useMemo(() => ({ hold: (id: string) => acts.current.hold(id), reply: (id: string) => acts.current.reply(id), jump: (id: string) => acts.current.jump(id), photo: setPhoto }), []);

  const logs = new Map(state.logs.map((l) => [l.id, l]));
  const byId = new Map(lines.map((l) => [l.id, l]));
  const chosen = held && byId.get(held.id);
  const holding = useLeaving(chosen && { line: chosen, at: held.at, log: chosen.about ? logs.get(chosen.about) : undefined, quoted: chosen.re ? byId.get(chosen.re) : undefined }, 200);
  const searching = useLeaving(finding, 180);
  const below = useLeaving(far, 150);
  const large = useLeaving(photo, 240);
  const seen = end?.by === me && ((state.talkSeen[friend] ?? '') >= end.at || !!state.read[friend]?.includes(`n-${end.id}`));
  const daily = (day: string) => state.logs.filter((l) => l.date === day).sort((a, b) => Number(b.userId === me) - Number(a.userId === me)).slice(0, 2);

  const rows = lines.slice(from).map((l, k) => {
    const prev = lines[from + k - 1];
    const next = lines[from + k + 1];
    const day = !prev || dayOf(prev) !== dayOf(l);
    const strip = !!l.about && (day || prev.about !== l.about || since(prev, l) > 60 * 60_000);
    const lead = day || l.id === mark || prev.by !== l.by || prev.about !== l.about || since(prev, l) > TOGETHER;
    const ends = !next || dayOf(next) !== dayOf(l) || next.by !== l.by || next.about !== l.about || since(l, next) > TOGETHER;
    const log = l.about ? logs.get(l.about) : undefined;
    const albumId = log?.albumId ?? (l.send && 'albumId' in l.send ? l.send.albumId : undefined);
    return (
      <Fragment key={l.id}>
        {day && <Day day={dayOf(l)} logs={daily(dayOf(l))} />}
        {l.id === mark && <div className="dm-new"><span>New</span></div>}
        <Row line={l} log={log} a={albumId ? knownAlbum(albumId) : undefined} quoted={l.re ? byId.get(l.re) : undefined} mine={l.by === me} strip={strip} lead={lead} away={holding.it?.line.id === l.id} on={on}
          end={ends || l.edited ? `${l.edited ? 'Edited ' : ''}${time(l.at)}` : undefined} />
      </Fragment>
    );
  });

  const list = (
    <Moves box={box} className="dm-list" busy={!ready} rises first={stays} of={opened.current && [lines.length, end?.id, typing, seen, mark].join()}>
      {!ready || (from === 0 && older) ? <div aria-hidden="true"><BoneRow w={150} /><BoneRow w={110} /></div> : !lines.length && <Empty title="No messages yet" />}
      {ready && rows}
      {seen && <div key="seen" className="dm-seen">Seen</div>}
      {typing && <div key="typing" className="dm-row lead" role="status" aria-label={`${userName(friend)} is writing`}><span className="dm-dots"><i /><i /><i /></span></div>}
    </Moves>
  );
  const down = below.it && <button type="button" className={`dm-down${below.leaving ? ' leaving' : ''}`} aria-label={news.size ? `To the end, ${news.size} new` : 'To the end'} onClick={() => scroller()?.scrollTo({ top: 0, behavior: 'smooth' })}><Icon name="down" size={24} stroke={2.4} />{news.size > 0 && <i className="dot" aria-hidden="true" />}</button>;
  const h = holding.it;
  const over = (
    <>
      {h && <Held key={h.line.id} {...h} leaving={holding.leaving} gone={!byId.has(h.line.id)} onClose={() => setHeld(null)} onReply={() => reply(h.line.id)} onEdit={() => edit(h.line)} />}
      {searching.it && <Find lines={lines} state={state} leaving={searching.leaving} onClose={() => setFinding(false)} onPick={(id) => { setFinding(false); jump(id); }} />}
      {large.it && <Large key={large.it.url} photo={large.it} leaving={large.leaving} onClose={() => setPhoto(null)} />}
    </>
  );
  const find = <IconButton icon="search" label="Search messages" disabled={!friendJoined() && !lines.length} onClick={() => setFinding(true)} />;
  return { list, over, find, down, toEnd };
}

const ARROW = '<svg class="ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5.5L4 11l5.5 5.5M4 11h9.5a6.5 6.5 0 0 1 6.5 6.5v1"/></svg>';
/** How far to pull a message for an answer. */
const PULL = 58;

/** With a finger: pull a message to the right to answer it, hold it for everything else, tap it twice for a heart. */
function useTouch(box: { current: HTMLElement | null }, on: { hold: (id: string) => void; reply: (id: string) => void; love: (id: string) => void }) {
  const latest = useRef(on);
  latest.current = on;
  useEffect(() => {
    const el = box.current!;
    let t: { row: HTMLElement; x: number; y: number; how: 'wait' | 'pull' | 'held' | 'no'; timer: number; far: boolean; arrow?: HTMLElement } | null = null;
    let tapped = { id: '', at: 0 };
    const inner = (row: HTMLElement) => row.querySelector<HTMLElement>('.dm-in')!;
    const drop = () => {
      if (!t) return;
      window.clearTimeout(t.timer);
      if (t.how === 'pull') {
        const { row, arrow } = t;
        const i = inner(row);
        const was = i.style.transform;
        i.style.transform = '';
        i.animate([{ transform: was }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .9, .25, 1)' });
        const a = arrow!.animate([{ opacity: arrow!.style.opacity }, { opacity: 0 }], { duration: 160 });
        a.onfinish = a.oncancel = () => arrow!.remove();
      }
      t = null;
    };
    const start = (e: TouchEvent) => {
      drop();
      const at = e.target as Element;
      const row = at.closest<HTMLElement>('.dm-row[data-line]');
      if (!row || e.touches.length > 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const me = { row, x, y, how: 'wait' as const, far: false, timer: 0 };
      t = me;
      if (at.closest('.dm-stack')) me.timer = window.setTimeout(() => {
        if (t !== me) return;
        (t as { how: string }).how = 'held';
        navigator.vibrate?.(10);
        latest.current.hold(row.dataset.line!);
      }, 360);
    };
    const move = (e: TouchEvent) => {
      if (!t || t.how === 'no') return;
      if (t.how === 'held') return void (e.cancelable && e.preventDefault());
      const dx = e.touches[0].clientX - t.x;
      const dy = e.touches[0].clientY - t.y;
      if (t.how === 'wait') {
        if (Math.hypot(dx, dy) < 9) return;
        window.clearTimeout(t.timer);
        // From the very edge it's the phone's own way back.
        if (dx < Math.abs(dy) * 1.2 || t.x < 26 || !e.cancelable) {
          t.how = 'no';
          return;
        }
        t.how = 'pull';
        t.arrow = document.createElement('span');
        t.arrow.className = 'dm-arrow';
        t.arrow.innerHTML = ARROW;
        t.row.append(t.arrow);
      }
      e.preventDefault();
      const d = Math.max(0, dx - 9);
      const far = d >= PULL;
      if (far && !t.far) navigator.vibrate?.(10);
      t.far = far;
      inner(t.row).style.transform = `translateX(${d < PULL ? d : PULL + (d - PULL) * 0.28}px)`;
      t.arrow!.classList.toggle('on', far);
      t.arrow!.style.opacity = String(Math.min(1, d / PULL));
      t.arrow!.style.transform = `scale(${far ? 1.12 : 0.6 + 0.4 * Math.min(1, d / PULL)})`;
    };
    const stop = (e: TouchEvent) => {
      if (!t) return;
      const id = t.row.dataset.line!;
      const { how, far } = t;
      drop();
      if (how === 'held' || how === 'pull') e.preventDefault(); // it wasn't a tap
      if (how === 'pull' && far) latest.current.reply(id);
      const at = e.target as Element;
      if (how !== 'wait' || !at.closest('.dm-stack') || at.closest('a, button')) return;
      if (tapped.id === id && e.timeStamp - tapped.at < 320) {
        e.preventDefault();
        tapped = { id: '', at: 0 };
        latest.current.love(id);
      } else tapped = { id, at: e.timeStamp };
    };
    const none = (e: Event) => { if (!hovers) e.preventDefault(); };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', stop);
    el.addEventListener('touchcancel', drop);
    el.addEventListener('contextmenu', none);
    return () => {
      drop();
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', stop);
      el.removeEventListener('touchcancel', drop);
      el.removeEventListener('contextmenu', none);
    };
  }, [box]);
}
