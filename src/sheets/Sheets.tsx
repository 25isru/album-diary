import { useEffect, useRef, useState, type ReactNode } from 'react';
import { album, SERVICES, serviceUrl } from '../data/albums';
import { fmtDay, sinceWhen } from '../data/dates';
import { useBreakpoint, useSize } from '../data/media';
import { isNew } from '../data/inbox';
import { startTyping } from '../data/keyboard';
import { usePush } from '../data/push';
import {
  closeSheet, friendName, friendOf, markSeen, notifications, otherDay, recommend, setSetting, todayKey, toast, undoPoint, useData, useStore, userName, type Sheet as SheetSpec
} from '../data/store';
import type { Notification } from '../data/types';
import { pickOf } from '../data/picks';
import { go } from '../router';
import { byLine } from '../components/AlbumPicker';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { openAlbum } from '../components/Log';
import { DayPicker } from '../components/Month';
import { MoodPick } from '../components/MoodPick';
import { playInApp } from '../components/PlayLink';
import { onPopup } from '../data/usage';
import { CTRL_ENTER, Menu, Sheet, SheetLeaving, useCtrlEnter } from '../components/Sheet';
import { BoneRow, Empty, IconButton, say, Stars } from '../components/ui';
import { AskSheet } from './AskSheet';
import { LogSheet } from './LogSheet';

export function SheetHost() {
  const { ui } = useStore();
  // Keep the last sheet on screen for its closing animation.
  const last = useRef<SheetSpec | null>(null);
  const [, rerender] = useState(0);
  if (ui.sheet) last.current = ui.sheet;
  useEffect(() => {
    if (ui.sheet || !last.current) return;
    const t = window.setTimeout(() => {
      last.current = null;
      rerender((n) => n + 1);
    }, 220);
    return () => window.clearTimeout(t);
  }, [ui.sheet]);

  const kind = ui.sheet?.kind ?? null;
  useEffect(() => onPopup(kind), [kind]);

  const s = ui.sheet ?? last.current;
  if (!s) return null;
  let body: ReactNode;
  switch (s.kind) {
    case 'notifications': body = <Notifications key="n" since={s.since} read={s.read} />; break;
    case 'date': body = <DateSheet key={`d-${s.albumId}`} spec={s} />; break;
    case 'recommend': body = <SendSheet key={`r-${s.albumId}`} albumId={s.albumId} />; break;
    case 'play': body = <PlaySheet key="p" albumId={s.albumId} />; break;
    case 'moods': body = <MoodsSheet key="moods" spec={s} />; break;
    case 'choose': body = <ChooseSheet key={`c-${s.title}`} spec={s} />; break;
    case 'ask': body = <AskSheet key={`a-${s.title}`} title={s.title} text={s.text} yes={s.yes} no={s.no} danger={s.danger} onNo={() => { closeSheet(); s.onNo?.(); }} onYes={() => { closeSheet(); s.onYes(); }} />; break;
    case 'know': body = <KnowSheet key="k" />; break;
    case 'log': body = <LogSheet key={`l-${s.albumId ?? ''}-${s.editId ?? ''}`} spec={s} />; break;
  }
  return <SheetLeaving.Provider value={!ui.sheet}>{body}</SheetLeaving.Provider>;
}

// ---------------------------------------------------------------------------

function Notifications({ since, read }: { since: string; read: string[] }) {
  const { state, ready } = useData();
  const me = state.me;
  const today = todayKey();
  const friend = userName(friendOf(me));
  const all = notifications(state, me);
  const fresh = all.filter((n) => isNew(n, since, read));
  const earlier = all.filter((n) => !isNew(n, since, read)).slice(0, 40);

  const open = (n: Notification) => {
    markSeen();
    closeSheet();
    if (n.kind === 'rec') openAlbum(n.albumId);
    else go(`/post/${n.logId}`);
  };
  const text = (n: Notification) => {
    const t = <b>{album(n.albumId).title}</b>;
    const log = n.logId ? state.logs.find((l) => l.id === n.logId) : undefined;
    switch (n.kind) {
      case 'rec': return <>{friend} picked {t} for you</>;
      case 'log': return <>{friend} logged {log && pickOf(state, log) && 'your pick '}{t}{log && otherDay(log) ? ` for ${fmtDay(log.date)}` : ''}</>;
      case 'like': return <>{friend} liked {t}</>;
      case 'comment': return <>{friend} commented on {t}</>;
    }
  };
  const row = (n: Notification, unread: boolean) => (
    <button key={n.id} type="button" className="note" onClick={() => open(n)}>
      <Cover album={album(n.albumId)} size={56} />
      <span className="note-text">
        <span className="note-what">{text(n)}</span>
        {n.text && <span className="note-said">“{n.text}”</span>}
        <span className="sub">{sinceWhen(n.at, today)}</span>
      </span>
      {unread && <i className="new" role="img" aria-label="New" />}
    </button>
  );

  return (
    <Sheet label="Notifications" size="side">
      <div className="side-top"><h1>Notifications</h1><IconButton icon="x" size={26} label="Close" onClick={closeSheet} /></div>
      <div className="sheet-scroll">
        {!ready ? [180, 150, 200, 140].map((w, i) => <BoneRow key={i} w={w} />) : all.length === 0 ? <Empty title="Nothing new" top={180} /> : (
          <>
            {fresh.map((n) => row(n, true))}
            {fresh.length > 0 && earlier.length > 0 && <hr />}
            {earlier.map((n) => row(n, false))}
          </>
        )}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function DateSheet({ spec }: { spec: Extract<SheetSpec, { kind: 'date' }> }) {
  return (
    <Sheet label={spec.title} title={spec.title} className="day-sheet">
      <DayPicker mode={spec.mode} selected={spec.selected} albumId={spec.albumId} onPick={(key) => { closeSheet(); spec.onPick(key); }} />
    </Sheet>
  );
}

function SendSheet({ albumId }: { albumId: string }) {
  useData();
  const a = album(albumId);
  const friend = friendName();
  const [note, setNote] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => area.current?.focus({ preventScroll: true }), []);
  const send = () => {
    const undo = undoPoint();
    recommend(albumId, note.trim());
    closeSheet();
    toast(`Sent to ${friend}`, undo);
  };
  useCtrlEnter(send);
  return (
    <Sheet label={`Send to ${friend}`} title={`Send to ${friend}`} className="send-sheet">
      <div className="send-in">
        <div className="send-what"><Cover album={a} size={56} /><span className="row-text"><span className="ellipsis">{a.title}</span><span className="sub ellipsis">{byLine(a)}</span></span></div>
        <textarea ref={area} aria-label={`Note to ${friend}`} placeholder="Add a note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        <button type="button" className="btn wide" title={CTRL_ENTER} onClick={send}>Send</button>
      </div>
    </Sheet>
  );
}

/** Where Play opens albums. With an album, choosing one plays it there right away. */
function PlaySheet({ albumId }: { albumId?: string }) {
  const { state } = useData();
  const now = state.settings[state.me]?.playIn;
  return (
    <Sheet label="Play in" title="Play in">
      <div className="opts">
        {SERVICES.map((s) => {
          const pick = () => {
            setSetting('playIn', s);
            closeSheet();
          };
          const on = s === now;
          const inside = <><span className="grow">{s}</span>{on ? <Icon name="check" size={20} stroke={2.6} /> : albumId ? <Icon name="right" size={18} stroke={2.2} /> : null}</>;
          return albumId
            ? <a key={s} className="opt" href={serviceUrl(album(albumId), s)} target="_blank" rel="noreferrer" onClick={(e) => { playInApp(e, album(albumId), s); pick(); }}>{inside}</a>
            : <button key={s} type="button" className="opt" aria-pressed={on} onClick={pick}>{inside}</button>;
        })}
      </div>
    </Sheet>
  );
}

/** A mood to narrow the library down by: from the bottom on phones, under the button on wider screens. */
function MoodsSheet({ spec }: { spec: Extract<SheetSpec, { kind: 'moods' }> }) {
  const { bp, w } = useSize();
  const pick = (word: string) => { closeSheet(); spec.run(word); };
  if (bp !== 'phone' && spec.at) return <Menu label="Mood" x={spec.at.x} y={spec.at.y} width={470}><MoodPick counts={spec.counts} onPick={pick} h={52} /></Menu>;
  return <Sheet label="Mood" title="Mood"><div className="sheet-scroll"><MoodPick counts={spec.counts} onPick={pick} h={Math.min(48, Math.round(w * 0.118))} /></div></Sheet>;
}

/** A few options: from the bottom on phones, and a menu under the button on wider screens. */
function ChooseSheet({ spec }: { spec: Extract<SheetSpec, { kind: 'choose' }> }) {
  const phone = useBreakpoint() === 'phone';
  const options = spec.options.map((o) => (
    <button key={o.label} type="button" className="opt" aria-pressed={!!o.on} aria-label={o.stars ? `${say(o.stars)} stars, ${o.note}` : undefined} onClick={() => { closeSheet(); o.run(); }}>
      <span className="grow">{o.stars ? <Stars rating={o.stars} size={phone ? 22 : 18} gap={3} /> : o.label}</span>
      {o.note !== undefined && <span className="n">{o.note}</span>}
      {o.on && <Icon name="check" size={20} stroke={2.6} />}
    </button>
  ));
  if (!phone && spec.at) return <Menu label={spec.title} x={spec.at.x} y={spec.at.y}><div className="opts">{options}</div></Menu>;
  return <Sheet label={spec.title} title={spec.title}><div className="sheet-scroll opts">{options}</div></Sheet>;
}

/** Offered once, after your first log. */
function KnowSheet() {
  const { state } = useData();
  const push = usePush(state.me);
  return <AskSheet title={`Know when ${friendName()} logs?`} yes="Turn on notifications" no="Not now" onNo={closeSheet} onYes={() => { push.toggle(); closeSheet(); }} />;
}

// ---------------------------------------------------------------------------

/** Opens the keyboard along with the page that adds albums. */
export const addAlbums = () => {
  startTyping();
  go('/search');
};
