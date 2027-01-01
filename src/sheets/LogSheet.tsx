import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { album, shortTitle } from '../data/albums';
import { felt } from '../data/cat';
import { fmtDay, fmtShort } from '../data/dates';
import { genresOf } from '../data/genres';
import { useSize } from '../data/media';
import { pushStatus } from '../data/push';
import { words } from '../data/mood';
import { toneVars } from '../data/tone';
import type { Log, Mood } from '../data/types';
import { demo } from '../data/demo';
import { removeKept } from '../data/actions';
import {
  closeSheet, deleteLog, dropKept, friendJoined, keepAlbum, keptAs, laterItem, logOn, logsOf, missedDays, openSheet, RATINGS, RESERVE, RESERVED, reserveOf, reserving, saveLog, schedule, scheduledOn, todayKey,
  toast, undoPoint, useData, wordFor, type Sheet as SheetSpec
} from '../data/store';
import { back } from '../router';
import { AlbumResults, Field, SavedAlbums, useAlbumSearch } from '../components/AlbumPicker';
import { openAlbum } from '../components/Log';
import { Cover } from '../components/Cover';
import { DayPicker } from '../components/Month';
import { Icon } from '../components/Icon';
import { Title } from '../components/Title';
import { TrackPicker } from '../components/Tracks';
import { CTRL_ENTER, Menu, OnTop, Sheet, useCtrlEnter } from '../components/Sheet';
import { loadFaces, MoodFace, MoodSheet } from '../components/Mood';
import { IconButton, StarInput } from '../components/ui';
import { AskSheet } from './AskSheet';

type Spec = Extract<SheetSpec, { kind: 'log' }>;
type Layer = 'day' | 'mood' | 'track' | 'discard' | 'delete' | null;

/**
 * Logging: find an album, then rate it. Any day works. A past day needs a rating. Today and later days can be rated now,
 * or just get the album and be rated when the day comes. A rating can be cleared: on today or a later day that leaves the
 * album planned there, even for a saved log. One album a day: days holding another album are taken. One without a day can
 * go in the reserve, rated. From there it opens here just as you left it.
 */
export function LogSheet({ spec }: { spec: Spec }) {
  const { state } = useData();
  const me = state.me;
  const today = todayKey();
  const { bp: page, w, h } = useSize();
  // The popup has the whole window, also when the page under it makes room for Messages.
  const bp = page !== 'phone' && window.innerWidth >= 1100 ? 'desktop' : page;
  const phone = bp === 'phone';
  const editing = spec.editId ? state.logs.find((l) => l.id === spec.editId && l.userId === me) : undefined;

  const [albumId, setAlbumId] = useState<string | null>(editing?.albumId ?? spec.albumId ?? null);
  /** It came from the reserve. Stays so while the popup closes, whatever became of it. */
  const [inReserve, setInReserve] = useState(() => (!editing && albumId ? keptAs(state, me, albumId) : undefined));
  const typed = useRef('');

  // The latest day with nothing on it, worked out once, when the popup opens.
  const [lastMissed] = useState(() => missedDays(state, me, today)[0] ?? null);
  /** The day an album is planned for, if any. */
  const ownDay = (id: string | null) => (id ? laterItem(state, me, id)?.scheduledFor ?? null : null);
  /** What you said about it, if it's in the reserve. */
  const kept = (id: string | null) => (id && !editing ? keptAs(state, me, id) : undefined);
  /** Is something else on this day? Or is the reserve full? */
  const taken = (key: string, id: string | null): boolean => {
    if (key === RESERVE) return !kept(id) && (!reserving(today) || reserveOf(state, me).length >= RESERVED);
    if (editing && key === editing.date) return false;
    const planned = scheduledOn(state, me, key);
    return !!logOn(state, me, key) || (!!planned && planned.albumId !== id);
  };
  /** The day to start on: the one asked for, the album's own day if it has come, today, the album's later day, the latest missed day. Or none: the reserve. */
  const defaultDay = (id: string | null): string | null => {
    const own = ownDay(id);
    return [spec.date, own && own <= today ? own : null, today, own, lastMissed, RESERVE].find((k): k is string => !!k && !taken(k, id)) ?? null;
  };
  const [day, setDay] = useState<string | null>(() => editing?.date ?? defaultDay(albumId));
  const heardBefore = (id: string | null) => !!id && state.logs.some((l) => l.userId === me && l.albumId === id && l.id !== editing?.id);
  const from = (x: Pick<Log, 'rating' | 'review' | 'favTrack' | 'mood' | 'relisten'> | undefined, id: string | null) => (
    { rating: x?.rating ?? 0, review: x?.review ?? '', fav: x?.favTrack ?? '', mood: x?.mood ?? [], relisten: x?.relisten ?? heardBefore(id), day: editing?.date }
  );
  const start = useRef(from(editing ?? kept(albumId), albumId));
  const [rating, setRating] = useState(spec.rating ?? start.current.rating);
  const [review, setReview] = useState(start.current.review);
  const [fav, setFav] = useState(start.current.fav);
  const [mood, setMood] = useState<Mood[]>(start.current.mood);
  const [relisten, setRelisten] = useState(start.current.relisten);
  const [layer, setLayer] = useState<Layer>(null);
  const [menu, setMenu] = useState({ x: 0, y: 0 });
  const [writing, setWriting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const a = albumId ? album(albumId) : null;
  useEffect(() => void loadFaces(), []);
  // Asked for as soon as an album is chosen, so its genres are there by the time it's logged.
  useEffect(() => { if (albumId) genresOf(album(albumId)); }, [albumId]);

  const fill = (x: ReturnType<typeof from>) => {
    setRating(x.rating);
    setReview(x.review);
    setFav(x.fav);
    setMood(x.mood);
    setRelisten(x.relisten);
  };
  const choose = (id: string) => {
    setAlbumId(id);
    if (!day || taken(day, id)) setDay(defaultDay(id));
    setInReserve(kept(id));
    fill(start.current = from(kept(id), id));
  };

  const s0 = start.current;
  const moodKey = JSON.stringify(mood);
  const was = useRef(moodKey);
  const changed = editing || inReserve
    ? rating !== s0.rating || review !== s0.review || fav !== s0.fav || moodKey !== JSON.stringify(s0.mood) || relisten !== s0.relisten || (!!editing && day !== s0.day)
    : rating > 0 || !!review.trim() || !!fav || mood.length > 0;
  /** Where you were going when it asked. */
  const onward = useRef<() => void>(closeSheet);
  /** Leaves what you were writing, unless you say to keep it. */
  const leave = (to: () => void) => {
    if (!changed) return to();
    onward.current = to;
    setLayer('discard');
    return false;
  };
  const toFind = () => {
    setAlbumId(null);
    fill(start.current = from(undefined, null));
    setLayer(null);
  };
  /** Back to the search if that's where the album came from. */
  const canGoBack = !editing && !spec.albumId;
  const close = () => leave(canGoBack && phone ? toFind : closeSheet);

  /** A review, a mood or a favourite track needs a rating to go with it. */
  const notesOnly = !rating && (!!review.trim() || !!fav || mood.length > 0);
  const keep = day === RESERVE;
  const plan = !!day && !keep && day >= today && !rating && !notesOnly && ownDay(albumId) !== day;
  const canSave = !!a && !!day && (rating > 0 || plan);
  const save = () => {
    if (!a || !day || !canSave) return;
    const undo = undoPoint();
    const said = { albumId: a.id, rating, review: review.trim(), favTrack: fav, relisten, mood };
    if (keep) {
      keepAlbum(said, kept(a.id)?.id);
      closeSheet();
      toast(inReserve ? 'Saved' : 'In reserve', undo);
      return;
    }
    if (!rating) {
      // Not rated: the album goes on its day, and is rated when the day comes.
      if (editing) deleteLog(editing.id);
      if (inReserve) dropKept(inReserve.id);
      schedule(a.id, day);
      closeSheet();
      toast(`Saved for ${day === today ? 'today' : fmtDay(day)}`, undo);
      return;
    }
    const first = !logsOf(state, me).length;
    saveLog({ ...said, date: day }, editing?.id);
    closeSheet();
    toast(editing ? 'Saved' : day === today ? `Logged ${shortTitle(a.title)}` : `Logged for ${fmtDay(day)}`, undo);
    if (first && !editing && friendJoined() && !demo) void pushStatus().then((p) => p === 'off' && window.setTimeout(() => openSheet({ kind: 'know' }), 900));
  };
  const remove = () => {
    if (!editing) return;
    const undo = undoPoint();
    const onPost = window.location.hash.startsWith(`#/post/${editing.id}`);
    closeSheet();
    deleteLog(editing.id);
    if (onPost) back('/feed');
    toast('Log deleted', undo);
  };
  useCtrlEnter(() => !layer && save());

  const dayText = !day ? 'Which day?' : keep ? 'Reserve' : day === today ? 'Today' : fmtShort(day);
  const dayShort = day && !keep ? fmtDay(day) : '';
  const saveText = editing ? 'Save'
    : !day ? 'Pick a day'
    : keep ? (inReserve ? 'Save' : 'Put in reserve')
    : plan ? `Save for ${day === today ? 'today' : dayShort}`
    : day === today ? 'Log it' : `Log for ${dayShort}`;

  // --- finding the album

  const find = !a && <Finder typed={typed} focus={!!spec.search} onPick={choose} big={!phone} keeping={spec.date === RESERVE} />;
  if (find) return <Sheet label="Log an album" size="full" className="finder">{find}</Sheet>;
  if (!a) return null;

  // --- what goes on top of it

  const openDay = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: phone || bp === 'desktop' ? r.left : r.right - 378, y: r.bottom + 6 });
    setLayer('day');
  };
  const openTrack = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: bp === 'desktop' ? r.left : r.left + 40, y: r.top - 6 });
    setLayer('track');
  };
  const none = () => setLayer(null);
  const mine = reserveOf(state, me);
  const popup = (what: 'day' | 'track', title: string, body: ReactNode, size: 'normal' | 'tall', width: number) => layer === what && (
    phone ? <Sheet key={what} label={title} title={title} size={size} onClose={none}><div className="sheet-scroll">{body}</div></Sheet>
      : <Menu key={what} label={title} x={menu.x} y={menu.y} up={what === 'track'} width={width} onClose={none}>{body}</Menu>
  );
  const toDay = (k: string) => { setDay(k); none(); };
  const days = (
    <>
      <DayPicker mode="any" albumId={a.id} allow={editing?.date ?? ownDay(a.id) ?? undefined} selected={(!keep && day) || undefined} onPick={toDay} />
      {!editing && (reserving(today) || inReserve) && (
        <button type="button" className="res-row" aria-pressed={keep} disabled={taken(RESERVE, a.id)} onClick={() => toDay(RESERVE)}>
          Reserve<span className="res-mini">{Array.from({ length: RESERVED }, (_, i) => mine[i]).map((k, i) => (k ? <Cover key={k.id} album={album(k.albumId)} size={30} /> : <i key={i} />))}</span>
        </button>
      )}
    </>
  );
  const layers = (
    <>
      <OnTop>{popup('day', 'Which day?', days, 'normal', 378) || null}</OnTop>
      <OnTop>{layer === 'mood' ? <MoodSheet key="m" album={a} value={mood} onChange={setMood} onClose={() => { none(); if (moodKey !== was.current) felt(mood); }} /> : null}</OnTop>
      <OnTop>{popup('track', 'Favourite track', <TrackPicker album={a} value={fav} onPick={(v) => { setFav(v); none(); }} />, 'tall', 392) || null}</OnTop>
      <OnTop>{layer === 'discard' ? <AskSheet key="x" title={editing ? 'Discard your changes?' : 'Discard this log?'} yes="Discard" no="Keep it" danger onNo={none} onYes={() => onward.current()} />
        : layer === 'delete' ? <AskSheet key="d" title="Delete this log?" yes="Delete" no="Keep it" danger onNo={none} onYes={remove} /> : null}</OnTop>
    </>
  );

  // --- the log itself, in the album's colour

  const small = phone && h < 720;
  const W = phone ? w : bp === 'desktop' ? 400 : 468;
  const stars = Math.min(small ? 62 : 66, Math.floor((W - 26) / 5));
  const dayBox = <button type="button" className="ink-box day-box" aria-label={`${dayText}, change the day`} onClick={openDay}>{dayText}<Icon name="down" size={16} stroke={2.6} /></button>;
  const xBox = <IconButton icon="x" className="ink-box" size={24} stroke={2.3} label="Close" onClick={() => void close()} />;
  const cover = (px: number) => (
    <button type="button" className="flat log-art" aria-label={`${a.title}, the album`} onClick={() => void leave(() => { closeSheet(); openAlbum(a.id); })}><Cover album={a} px={px} /></button>
  );
  const heads = (
    <>
      <Title text={a.title} as="h1" w={W - (phone ? 32 : 40)} h={phone ? (small ? 32 : 36) : 92} max={phone ? (small ? 30 : 34) : 44} min={phone ? 17 : 24} />
      <div className="log-by">{[a.artist, a.year].filter(Boolean).join(', ')}</div>
    </>
  );
  // What you call the rating you're giving it. Its place is kept, so nothing moves when it comes.
  const named = RATINGS.some((r) => wordFor(state, me, r));
  const called = named && <div className="log-word" aria-live="polite">{rating > 0 && <Title key={rating} text={wordFor(state, me, rating)} className="rv" w={W - (phone ? 32 : 40)} h={34} max={28} min={16} />}</div>;
  const rows = (
    <div className="log-rows">
      <button type="button" className="log-row mood-row" onClick={() => { was.current = moodKey; setLayer('mood'); }}><Icon name="cat" size={21} />Mood<span className="value ellipsis">{words(mood) || 'None'}</span>{mood.length > 0 && <MoodFace mood={mood} h={52} day={today} live />}</button>
      <button type="button" className="log-row" onClick={openTrack}><Icon name="note" size={21} />Favourite track<span className="value ellipsis">{fav || 'None'}</span></button>
      <div className="log-row"><Icon name="again" size={21} />Listened before
        <span className="yesno" role="group" aria-label="Listened before">
          <button type="button" aria-pressed={!relisten} onClick={() => setRelisten(false)}><span>No</span></button>
          <button type="button" aria-pressed={relisten} onClick={() => setRelisten(true)}><span>Yes</span></button>
        </span>
      </div>
      {editing && <button type="button" className="log-row" onClick={() => setLayer('delete')}><Icon name="trash" size={21} />Delete log</button>}
      {inReserve && <button type="button" className="log-row" onClick={() => { closeSheet(); removeKept(inReserve); }}><Icon name="trash" size={21} />Remove from reserve</button>}
    </div>
  );
  const bar = <button type="button" className="mainbar" title={CTRL_ENTER} disabled={!canSave} onClick={save}>{saveText}</button>;

  if (phone) {
    // Writing has the page to itself: the field is at the top, where the keyboard can't reach it.
    const write = () => {
      flushSync(() => setWriting(true));
      const el = area.current;
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(el.value.length, el.value.length);
    };
    return (
      <Sheet label={`Log ${a.title}`} size="full" className="tone log-page" style={toneVars(a.cover.bg)} onClose={() => (writing ? (setWriting(false), false) : close())} onBack={writing ? () => setWriting(false) : canGoBack ? () => void close() : undefined}>
        <div className="log-step log-fill" inert={writing || undefined}>
          <div className="log-cover">{cover(w)}{xBox}{dayBox}</div>
          <div className="log-main scrolls">
            {heads}
            <StarInput value={rating} onChange={setRating} size={stars} className="spread" />
            {called}
            <button type="button" className="log-text" onClick={write} aria-label={review ? 'Change what you wrote' : undefined}><span className={review ? undefined : 'none'}>{review || 'Write something'}</span></button>
            {rows}
          </div>
          {bar}
        </div>
        {writing && (
          <div className="write">
            <div className="write-top">
              <Cover album={a} size={48} />
              <span className="row-text"><Title text={a.title} w={w - 160} h={24} max={20} /><span className="by ellipsis">{a.artist}</span></span>
              <button type="button" className="text-btn" onClick={() => setWriting(false)}>Done</button>
            </div>
            <StarInput value={rating} onChange={setRating} size={40} />
            <textarea ref={area} aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} />
          </div>
        )}
        {layers}
      </Sheet>
    );
  }

  const text = <textarea className="log-area" aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} autoFocus={bp === 'desktop' && !!rating} />;
  const starRow = <StarInput value={rating} onChange={setRating} size={bp === 'desktop' ? 62 : 80} />;
  return (
    <Sheet label={`Log ${a.title}`} size="full" className={`tone log-dialog ${bp}`} style={toneVars(a.cover.bg)} onClose={() => leave(closeSheet)}>
      <div className="log-cover">{cover(600)}{bp === 'tablet' && <>{xBox}{dayBox}</>}</div>
      <div className="log-side">
        {bp === 'desktop' && <div className="log-boxes">{dayBox}{xBox}</div>}
        <div className="log-main scrolls">
          {heads}
          {starRow}
          {called}
          {text}
          {rows}
        </div>
        {bar}
      </div>
      {layers}
    </Sheet>
  );
}

/** `keeping`: for the reserve, so what's in it already doesn't have to be offered. */
function Finder({ typed, focus, onPick, big, keeping }: { typed: { current: string }; focus: boolean; onPick: (id: string) => void; big: boolean; keeping: boolean }) {
  const search = useAlbumSearch(typed);
  const [auto] = useState(big || (focus && !typed.current));
  const open = search.q.trim();
  return (
    <>
      <div className="find-top amber">
        <div className="find-title"><h1>Log an album</h1><IconButton icon="x" size={26} stroke={2.3} label="Close" onClick={closeSheet} /></div>
        <Field value={search.q} onChange={search.setQ} placeholder="Search any album" autoFocus={auto} className="dark" />
      </div>
      <div className="sheet-scroll find-list">
        {open && <AlbumResults search={search} big={big} onPick={(a) => onPick(a.id)} onLogged={(a) => { closeSheet(); openAlbum(a.id); }} />}
        {(!open || search.failed) && <SavedAlbums big={big} reserve={!keeping} onPick={(a) => onPick(a.id)} />}
      </div>
    </>
  );
}
