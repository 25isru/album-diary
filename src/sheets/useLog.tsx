import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { album, shortTitle } from '../data/albums';
import { felt } from '../data/cat';
import { fmtDay, fmtShort } from '../data/dates';
import { demo } from '../data/demo';
import { genresOf } from '../data/genres';
import { pushStatus } from '../data/push';
import type { Album, Log, Mood } from '../data/types';
import { dropUnfinished, keepUnfinished, unfinished, type Unfinished } from '../data/unfinished';
import {
  deleteLog, dropKept, friendJoined, keepAlbum, keptAs, laterItem, logOn, logsOf, missedDays, openSheet, RATINGS, RESERVE, RESERVED, reserveOf, reserving, saveLog, schedule, scheduledOn, todayKey,
  toast, undoPoint, useData, wordFor, type Sheet as SheetSpec
} from '../data/store';
import { Cover } from '../components/Cover';
import { DayPicker } from '../components/Month';
import { Title } from '../components/Title';
import { TrackPicker } from '../components/Tracks';
import { Menu, OnTop, Sheet } from '../components/Sheet';
import { loadFaces, MoodSheet } from '../components/Mood';
import { AskSheet } from './AskSheet';

export type LogSpec = Extract<SheetSpec, { kind: 'log' }>;
type Layer = 'day' | 'mood' | 'track' | 'discard' | 'delete' | null;
/** Where it's being written says what happens around it. */
export interface Around {
  close: () => void;
  saved: (id: string) => void;
  /** `remove` takes it away. */
  deleted: (remove: () => void) => void;
  /** The log was taken back: this is what it was. */
  undone?: (was: Omit<Unfinished, 'at'>) => void;
  /** What you've written so far is kept by itself (data/unfinished.ts). */
  drafts?: boolean;
}

/**
 * Logging: find an album, then rate it. Any day works. A past day needs a rating. Today and later days can be rated now,
 * or just get the album and be rated when the day comes. A rating can be cleared: on today or a later day that leaves the
 * album planned there, even for a saved log. One album a day: days holding another album are taken. One without a day can
 * go in the reserve, rated. From there it opens here just as you left it.
 *
 * This is all of it but how it looks: the popup (LogSheet) and the panel (panels/Log) share it.
 */
export function useLog(spec: LogSpec, to: Around) {
  const { state } = useData();
  const me = state.me;
  const today = todayKey();
  const editing = spec.editId ? state.logs.find((l) => l.id === spec.editId && l.userId === me) : undefined;

  const [albumId, setAlbumId] = useState<string | null>(editing?.albumId ?? spec.albumId ?? null);
  /** It came from the reserve. Stays so while the popup closes, whatever became of it. */
  const [inReserve, setInReserve] = useState(() => (!editing && albumId ? keptAs(state, me, albumId) : undefined));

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
  const [draft] = useState(() => (albumId && to.drafts ? unfinished(albumId, editing?.id) : undefined));
  const [day, setDay] = useState<string | null>(() => (draft?.day && !taken(draft.day, albumId) ? draft.day : editing?.date ?? defaultDay(albumId)));
  const heardBefore = (id: string | null) => !!id && state.logs.some((l) => l.userId === me && l.albumId === id && l.id !== editing?.id);
  const from = (x: Pick<Log, 'rating' | 'review' | 'favTrack' | 'mood' | 'relisten'> | undefined, id: string | null) => (
    { rating: x?.rating ?? 0, review: x?.review ?? '', fav: x?.favTrack ?? '', mood: x?.mood ?? [], relisten: x?.relisten ?? heardBefore(id), day: editing?.date }
  );
  const start = useRef(from(editing ?? kept(albumId), albumId));
  const [rating, setRating] = useState(spec.rating ?? (draft ?? start.current).rating);
  const [review, setReview] = useState((draft ?? start.current).review);
  const [fav, setFav] = useState((draft ?? start.current).fav);
  const [mood, setMood] = useState<Mood[]>((draft ?? start.current).mood);
  const [relisten, setRelisten] = useState((draft ?? start.current).relisten);
  const [layer, setLayer] = useState<Layer>(null);
  const [menu, setMenu] = useState({ x: 0, y: 0, up: false });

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
  const said = { rating, review, fav, mood, relisten, day };
  const keepDraft = useEffectEvent(() => {
    if (!to.drafts || !albumId || done.current) return;
    if (changed) keepUnfinished({ ...said, albumId, editId: editing?.id });
    else dropUnfinished(albumId, editing?.id);
  });
  useEffect(() => keepDraft(), [rating, review, fav, moodKey, relisten, day]);
  /** Logged, or thrown away: there's nothing left to keep. */
  const done = useRef(false);
  const finish = () => {
    done.current = true;
    if (albumId) dropUnfinished(albumId, editing?.id);
  };
  /** Where you were going when it asked. */
  const onward = useRef<() => void>(to.close);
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
  /** A review, a mood or a favourite track needs a rating to go with it. */
  const notesOnly = !rating && (!!review.trim() || !!fav || mood.length > 0);
  const keep = day === RESERVE;
  const plan = !!day && !keep && day >= today && !rating && !notesOnly && ownDay(albumId) !== day;
  const canSave = !!a && !!day && (rating > 0 || plan);
  const save = () => {
    if (!a || !day || !canSave) return;
    const back = undoPoint();
    const draft = { ...said, albumId: a.id, editId: editing?.id };
    const undo = () => {
      back();
      to.undone?.(draft);
    };
    finish();
    const log = { albumId: a.id, rating, review: review.trim(), favTrack: fav, relisten, mood };
    if (keep) {
      keepAlbum(log, kept(a.id)?.id);
      to.close();
      toast(inReserve ? 'Saved' : 'In reserve', undo);
      return;
    }
    if (!rating) {
      // Not rated: the album goes on its day, and is rated when the day comes.
      if (editing) deleteLog(editing.id);
      if (inReserve) dropKept(inReserve.id);
      schedule(a.id, day);
      to.close();
      toast(`Saved for ${day === today ? 'today' : fmtDay(day)}`, undo);
      return;
    }
    const first = !logsOf(state, me).length;
    to.saved(saveLog({ ...log, date: day }, editing?.id));
    toast(editing ? 'Saved' : day === today ? `Logged ${shortTitle(a.title)}` : `Logged for ${fmtDay(day)}`, undo);
    if (first && !editing && friendJoined() && !demo) void pushStatus().then((p) => p === 'off' && window.setTimeout(() => openSheet({ kind: 'know' }), 900));
  };
  const remove = () => {
    if (!editing) return;
    const undo = undoPoint();
    finish();
    to.deleted(() => deleteLog(editing.id));
    toast('Log deleted', undo);
  };

  const dayText = !day ? 'Which day?' : keep ? 'Reserve' : day === today ? 'Today' : fmtShort(day);
  const dayShort = day && !keep ? fmtDay(day) : '';
  const saveText = editing ? 'Save'
    : !day ? 'Pick a day'
    : keep ? (inReserve ? 'Save' : 'Put in reserve')
    : plan ? `Save for ${day === today ? 'today' : dayShort}`
    : day === today ? 'Log it' : `Log for ${dayShort}`;
  const none = () => setLayer(null);

  return {
    a, editing, inReserve, choose, toFind, rating, setRating, review, setReview, fav, setFav, mood, setMood, relisten, setRelisten, day, keep, changed, leave, canSave, save, finish,
    /** What you call the rating you're giving it, if you have words for them. */
    word: RATINGS.some((r) => wordFor(state, me, r)) ? wordFor(state, me, rating) : null,
    dayText, dayShort, saveText, layer, setLayer,
    openMood: () => { was.current = moodKey; setLayer('mood'); },
    openMenu: (what: 'day' | 'track', x: number, y: number, up = false) => { setMenu({ x, y, up }); setLayer(what); },
    layers: (phone: boolean) => a && <Layers a={a} {...{ phone, layer, menu, none, editing, fav, setFav, mood, setMood, remove }} moodDone={() => { none(); if (moodKey !== was.current) felt(mood); }} onward={() => onward.current()}
      days={<>
        <DayPicker mode="any" albumId={a.id} allow={editing?.date ?? ownDay(a.id) ?? undefined} selected={(!keep && day) || undefined} onPick={(k) => { setDay(k); none(); }} />
        {!editing && (reserving(today) || inReserve) && (
          <button type="button" className="res-row" aria-pressed={keep} disabled={taken(RESERVE, a.id)} onClick={() => { setDay(RESERVE); none(); }}>
            Reserve<span className="res-mini">{Array.from({ length: RESERVED }, (_, i) => reserveOf(state, me)[i]).map((k, i) => (k ? <Cover key={k.id} album={album(k.albumId)} size={30} /> : <i key={i} />))}</span>
          </button>
        )}
      </>} />
  };
}
export type Logging = ReturnType<typeof useLog>;

/** What goes on top of it while you choose something. */
function Layers({ a, phone, layer, menu, none, editing, fav, setFav, mood, setMood, moodDone, remove, onward, days }: {
  a: Album; phone: boolean; layer: Layer; menu: { x: number; y: number; up: boolean }; none: () => void; editing?: Log; fav: string; setFav: (v: string) => void; mood: Mood[]; setMood: (m: Mood[]) => void;
  moodDone: () => void; remove: () => void; onward: () => void; days: ReactNode;
}) {
  const popup = (what: 'day' | 'track', title: string, body: ReactNode, size: 'normal' | 'tall', width: number) => layer === what && (
    phone ? <Sheet key={what} label={title} title={title} size={size} onClose={none}><div className="sheet-scroll">{body}</div></Sheet>
      : <Menu key={what} label={title} x={menu.x} y={menu.y} up={menu.up} width={width} onClose={none}>{body}</Menu>
  );
  return (
    <>
      <OnTop>{popup('day', 'Which day?', days, 'normal', 378) || null}</OnTop>
      <OnTop>{layer === 'mood' ? <MoodSheet key="m" album={a} value={mood} onChange={setMood} onClose={moodDone} /> : null}</OnTop>
      <OnTop>{popup('track', 'Favourite track', <TrackPicker album={a} value={fav} onPick={(v) => { setFav(v); none(); }} />, 'tall', 392) || null}</OnTop>
      <OnTop>{layer === 'discard' ? <AskSheet key="x" title={editing ? 'Discard your changes?' : 'Discard this log?'} yes="Discard" no="Keep it" danger onNo={none} onYes={onward} />
        : layer === 'delete' ? <AskSheet key="d" title="Delete this log?" yes="Delete" no="Keep it" danger onNo={none} onYes={remove} /> : null}</OnTop>
    </>
  );
}

/** The word, in the place that's kept for it, so nothing moves when it comes. */
export const Word = ({ log: { word, rating }, w, h = 34, max = 28 }: { log: Logging; w: number; h?: number; max?: number }) => (
  word === null ? null : <div className="log-word" aria-live="polite">{rating > 0 && <Title key={rating} text={word} className="rv" w={w} h={h} max={max} min={Math.min(16, max)} />}</div>
);
