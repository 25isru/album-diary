import { useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { album } from '../data/albums';
import { fmtDay, logWhen } from '../data/dates';
import { fitsLine } from '../data/fit';
import { useSeen } from '../data/front';
import { pickedWhen, pickOf } from '../data/picks';
import { hasLogged, isHidden, reveal, todayKey, toggleLike, useData, userName } from '../data/store';
import { toneVars } from '../data/tone';
import type { Album, Log, Rec, State } from '../data/types';
import { go } from '../router';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { MoodLine } from './Mood';
import { Title } from './Title';
import { TrackLine } from './Tracks';
import { Star, Stars } from './ui';

// One log, as a block in its album's colour. Here are the parts; the phone's block, and the wide ones for the feed.

export interface LogView {
  log: Log;
  a: Album;
  mine: boolean;
  who: string;
  /** Their rating, until you've chosen to see it. */
  hidden: boolean;
  /** You've logged the album too, so you can guess what they gave it. */
  known: boolean;
  comments: number;
  /** You like it, or (on your own) they do. */
  liked: boolean;
  /** Whoever didn't log it picked it for them. */
  pick?: Rec;
}

export function viewOf(state: State, log: Log): LogView {
  const mine = log.userId === state.me;
  return {
    log, mine, a: album(log.albumId), who: mine ? 'You' : userName(log.userId), hidden: isHidden(state, log, state.me), known: hasLogged(state, state.me, log.albumId),
    comments: state.comments.reduce((n, c) => n + (c.logId === log.id && c.text ? 1 : 0), 0),
    liked: log.likes.some((l) => mine || l.userId === state.me),
    pick: pickOf(state, log)
  };
}

/** Shown while the app is open. The feed keeps those the size they were, so showing a rating never moves anything else. */
export const shownNow = new Set<string>();
export const show = (logId: string) => {
  shownNow.add(logId);
  reveal(logId);
};

export const openLog = (logId: string) => go(`/post/${logId}`);
export const openAlbum = (albumId: string) => go(`/album/${encodeURIComponent(albumId)}`);
export const openArtist = (name: string) => go(`/artist/${encodeURIComponent(name)}`);

/** Words that open something together. Only the artist's name among them goes its own way. */
export function Opens({ label, onClick, children, className = '', ...rest }: { label: string; onClick: (e: MouseEvent<HTMLElement>) => void; children: ReactNode } & Omit<HTMLAttributes<HTMLDivElement>, 'onClick'>) {
  return <div className={`opens ${className}`} {...rest}><button type="button" className="opens-it" aria-label={label} onClick={onClick} />{children}</div>;
}

/** Who made it, and when. Their name opens their page. */
export function By({ a, year, after = '', className = 'by', style }: { a: Album; year?: boolean; after?: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`by-line ${className}`} style={style}>
      {a.artist && <button type="button" className="flat artist" onClick={() => openArtist(a.artist)}><span className="ellipsis">{a.artist}</span></button>}
      {year && a.year ? <span>{a.artist && <>,&nbsp;</>}{a.year}{after}</span> : null}
    </span>
  );
}

/** On an album you've both logged, what they gave it is a guess first, on its own page. What's in the reserve has no page. */
export function ShowRating({ v, size = 15 }: { v: LogView; size?: number }) {
  if (v.known && !v.log.id.startsWith('kept-')) return <button type="button" className="show" style={{ fontSize: size }} aria-label={`Guess ${v.who}’s rating of ${v.a.title}`} onClick={() => openLog(v.log.id)}><Star part={-1} size={21} />Guess rating</button>;
  return <button type="button" className="show" style={{ fontSize: size }} aria-label={`Show ${v.who}’s rating of ${v.a.title}`} onClick={() => show(v.log.id)}><Icon name="eye" size={19} />Show rating</button>;
}

export function Rating({ v, size, text }: { v: LogView; size: number; text?: number }) {
  return v.hidden ? <ShowRating v={v} size={text} /> : <span className={shownNow.has(v.log.id) ? 'rv' : undefined}><Stars rating={v.log.rating} size={size} /></span>;
}

/** On theirs, your like. On your own there's no button: only their name, once they like it, or where there's no room, the heart. */
export function Heart({ v, size, bare }: { v: LogView; size: number; bare?: boolean }) {
  const [bump, setBump] = useState(0);
  if (v.mine) {
    if (!v.liked) return null;
    const who = userName(v.log.likes[0].userId);
    return <span className="act from" role="img" aria-label={`${who} liked this`} title={`${who} liked this`} style={{ fontSize: Math.round(size * 0.68) }}><Icon name="heart" size={Math.round(size * 0.78)} filled />{!bare && <span className="ellipsis">{who}</span>}</span>;
  }
  return (
    <button type="button" className="act" aria-pressed={v.liked} aria-label={v.liked ? 'Unlike' : 'Like'} onClick={() => { toggleLike(v.log.id); setBump((n) => n + 1); }}>
      <span key={bump} className={bump && v.liked ? 'pop' : undefined}><Icon name="heart" size={size} filled={v.liked} /></span>
    </button>
  );
}

export function Acts({ v, size }: { v: LogView; size: number }) {
  return (
    <span className="acts">
      <Heart v={v} size={size} />
      <button type="button" className="act" aria-label={v.comments ? `${v.comments} comment${v.comments > 1 ? 's' : ''}` : 'Comment'} onClick={() => openLog(v.log.id)}>
        <Icon name="chat" size={size} />{v.comments > 0 && v.comments}
      </button>
    </span>
  );
}

/** When it was logged. If it came from a pick it says whose: "today, your pick". Where there's no room for both (`room` px), the pick. */
export function whenOf(v: LogView, when: string, size = 14, room = Infinity): string {
  if (!v.pick) return when;
  const pick = `${v.mine ? `${userName(v.pick.from)}’s` : 'your'} pick`;
  const both = `${pickedWhen(v.log, todayKey())}, ${pick}`;
  return room === Infinity || fitsLine(`${v.who} ${both}`, size, room) ? both : pick;
}

/** On its own page, one from the reserve says when it was heard instead: "yesterday, heard 27 June". Whose pick it was is said there anyway. */
function heardOf({ who, log }: LogView, size: number, room = Infinity): string | null {
  if (!log.heard || log.heard === log.date) return null;
  const heard = `heard ${fmtDay(log.heard)}`;
  const both = `${pickedWhen(log, todayKey())}, ${heard}`;
  return room === Infinity || fitsLine(`${who} ${both}`, size, room) ? both : heard;
}

export const Who = ({ v, when, size = 14, room, page }: { v: LogView; when: string; size?: number; room?: number; page?: boolean }) => (
  <span className="who ellipsis" style={{ fontSize: size, lineHeight: `${Math.round(size * 1.3)}px` }}><b>{v.who}</b> {(page && heardOf(v, size, room)) || whenOf(v, when, size, room)}</span>
);

/** What was said about it, once it can be seen: the review, how it felt (`short`: in one word, beside the track) and the favourite track. */
export function Said({ v, size = 17, mood, className = '' }: { v: LogView; size?: number; mood?: 'all' | 'short'; className?: string }) {
  const felt = mood && v.log.mood.length > 0;
  if (v.hidden || (!v.log.review && !v.log.favTrack && !felt)) return null;
  const small = size > 20 ? 18 : Math.max(16, size - 2);
  const track = v.log.favTrack && <TrackLine albumId={v.a.id} name={v.log.favTrack} size={small} />;
  return (
    <div className={`said-in ${className}${shownNow.has(v.log.id) ? ' rv' : ''}`}>
      {v.log.review && <p className="said" style={{ fontSize: size, lineHeight: `${Math.round(size * 1.43)}px` }}>{v.log.review}</p>}
      {felt && mood === 'all' && <MoodLine log={v.log} a={v.a} size={small} />}
      {felt && mood === 'short' ? <div className="said-row">{track}<MoodLine log={v.log} a={v.a} size={small} short /></div> : track}
    </div>
  );
}

/** The phone's block: cover, who and what, the rating; the review and track below. On the log's own page (`page`) the rating is what's below, as `children`. */
export function LogBlock({ log, slot, when, w, cover: most = 132, title = 24, acts = true, page, children }: {
  log: Log; slot: string; when?: string; w: number; cover?: number; title?: number; acts?: boolean; page?: boolean; children?: ReactNode;
}) {
  const { state } = useData();
  const v = viewOf(state, log);
  const { a } = v;
  const ref = useRef<HTMLElement>(null);
  useSeen(ref, log);
  const cover = w < 375 ? Math.min(most, Math.round(w * 0.35)) : most;
  const open = () => (page ? openAlbum(a.id) : openLog(log.id));
  const text = (
    <>
      <Who v={v} when={when ?? logWhen(log.createdAt, log.date, todayKey())} room={w - cover - 28} page={page} />
      <Title text={a.title} as={page ? 'h1' : 'span'} w={w - cover - 28} h={cover - 98 + (cover > 140 ? 6 : 2)} max={title} min={15} track={-0.02} />
      <By a={a} />
    </>
  );
  return (
    <article ref={ref} className="block tone" style={toneVars(a.cover.bg)} aria-label={`${v.who}: ${a.title}`}>
      <div className="block-head">
        <button type="button" className="flat" tabIndex={-1} aria-hidden="true" onClick={open}>
          <Cover album={a} size={cover} slot={slot} />
        </button>
        <div className="block-body" style={{ height: cover }}>
          <Opens className="block-text" label={page ? `${a.title}, the album` : a.title} onClick={open}>{text}</Opens>
          <div className="block-foot">{page ? <span className="page-heart"><Heart v={v} size={23} /></span> : <><Rating v={v} size={w < 340 ? 15 : 17} />{acts && <Acts v={v} size={21} />}</>}</div>
        </div>
      </div>
      {page ? children : <Said v={v} mood="short" className="block-said" />}
    </article>
  );
}

/** Something about someone with no album to show: their name and a few words, in grey. */
export function Quiet({ who, text, children, big }: { who: string; text: string; children?: ReactNode; big?: { h: number; size: number } }) {
  if (big) {
    return <section className="quiet-big" aria-label={who} style={{ height: big.h }}><b>{who}</b><p className="title" style={{ fontSize: big.size, lineHeight: 1.02 }}>{text[0].toUpperCase() + text.slice(1)}</p>{children}</section>;
  }
  return <section className="quiet" aria-label={who}><span><b>{who}</b> {text}</span>{children}</section>;
}

export const colour = (a: Album): CSSProperties => toneVars(a.cover.bg);
