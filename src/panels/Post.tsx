import { useEffect, useRef, type ReactNode } from 'react';
import { logWhen } from '../data/dates';
import { fitsLine } from '../data/fit';
import { useSaw } from '../data/front';
import { usePane } from '../data/shape';
import { addComment, openSheet, todayKey, useData, wordFor } from '../data/store';
import { back } from '../router';
import { Composer } from '../components/Composer';
import { Cover } from '../components/Cover';
import { Ask, Called, Verdict } from '../components/Guess';
import { By, Heart, openAlbum, Opens, Said, show, viewOf, Who, type LogView } from '../components/Log';
import { BackOn, Pane, Shut } from '../components/Pane';
import { Title } from '../components/Title';
import { Icon } from '../components/Icon';
import { Empty, Star, Stars } from '../components/ui';
import { Comments, Picked } from '../screens/Post';

/** How large what someone wrote is set, in a column this wide. */
const reading = (w: number, n: number) => (w < 330 ? 16 : w < 480 ? 17 : w < 520 || n > 280 ? 20 : 24);
const clamp = (x: number, least: number, most: number) => Math.max(least, Math.min(most, x));

/**
 * One log and its comments, in a panel of any shape. The cover is always whole and as large as the words allow: beside them,
 * above them, or with the title next to it and the rest underneath. The stars are never by themselves, and what was written
 * always has the whole width of its column.
 */
export function PostPane({ logId }: { logId: string }) {
  const { state, ready } = useData();
  const { w, h, shape } = usePane();
  useSaw(logId);
  const log = state.logs.find((l) => l.id === logId);
  const comments = state.comments.filter((c) => c.logId === logId && c.text).sort((a, b) => (`${a.createdAt} ${a.id}` < `${b.createdAt} ${b.id}` ? -1 : 1));
  const end = useRef<HTMLDivElement>(null);
  const here = useRef<Set<string> | null>(null); // the ones that were here already
  if (ready) here.current ??= new Set(comments.map((c) => c.id));
  const last = comments.at(-1)?.id;
  const newest = useRef(last);
  const v = log && viewOf(state, log);
  /** It was hidden when you came, so what you see now has just been shown. */
  const asked = useRef(false);
  if (v?.hidden) asked.current = true;
  useEffect(() => {
    const box = end.current?.closest('[data-scroll]');
    if (box && last && last !== newest.current && here.current && !here.current.has(last)) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    newest.current = last;
  }, [last]);

  if (!log || !v) return <Pane shape="gone" label="Log">{ready && <Empty title="This log is gone" top={Math.max(30, h * 0.3)}><button type="button" className="btn" onClick={() => back('/feed')}>Back to Feed</button></Empty>}</Pane>;

  const { a } = v;
  if (shape === 'strip' || shape === 'rail') return <Small v={v} shape={shape} w={w} h={h} />;

  const foot = h < 300 ? 0 : h < 480 ? 48 : w < 560 ? 54 : 64;
  const H = h - foot;
  const when = logWhen(log.createdAt, log.date, todayKey());
  const word = wordFor(state, log.userId, log.rating);
  const tells = !v.hidden && (!!log.review || !!log.favTrack || log.mood.length > 0);
  const talks = comments.length > 0 || !!v.pick;
  const quiet = !tells && !comments.length;
  /** About how high everything under the rating is, in a column this wide. */
  const lengthOf = (W: number) => {
    const size = reading(W, log.review.length);
    const lines = (n: number, s: number) => Math.ceil((n * s * 0.505) / W + 0.3) * Math.round(s * 1.43);
    return (tells ? 8 + (log.review ? lines(log.review.length, size) : 0) + (log.mood.length ? 46 : 0) + (log.favTrack ? 48 : 0) : 0)
      + (v.pick ? 62 : 0) + comments.slice(-5).reduce((n, c) => n + 40 + lines(c.text.length, 17), 0) + (talks ? 18 : 0);
  };

  const composer = foot > 0 && <Composer key={log.id} id={log.id} onSend={(t) => addComment(log.id, t)} />;
  const art = (size: number) => (
    <div className="pn-art" data-part="cover" style={{ width: size, height: size }}>
      <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} px={size} slot="post" /></button>
      <BackOn />
    </div>
  );
  const edit = v.mine && <button type="button" className="text-btn" onClick={() => openSheet({ kind: 'log', editId: log.id })}>Edit</button>;
  const ends = (edit || !v.mine || v.liked) && <span className="pn-ends">{edit}<Heart v={v} size={24} bare={w < 560 || h < 350} /></span>;
  const endsW = (v.mine ? (edit ? 50 : 0) : 0) + 40;
  const name = (W: number, height: number, max: number, min = 17) => (
    <Opens className="pn-name" label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Title text={a.title} as="h1" w={W} h={height} max={max} min={min} lh={1.02} track={-0.035} /></Opens>
  );
  const by = (px: number, width: number) => <By a={a} year={fitsLine(`${a.artist}, ${a.year}`, px, width)} style={{ fontSize: px, lineHeight: `${Math.round(px * 1.35)}px` }} />;

  /** What the other gave it, or the question, `W` wide. `room`: how high it may be. `more`: the heart goes at the end of its last line. */
  const mark = (W: number, room: number, more = false) => {
    if (v.hidden && v.known) {
      const star = Math.round(clamp(Math.min((W - 24) / 5, room - 98), 30, 96));
      const q = clamp(room - star - 24 - 44, 26, 120);
      return <div data-part="mark"><Ask v={v} w={W} h={q} max={Math.min(58, q * 0.98)} star={star} end={more && ends} before={() => {}} /></div>;
    }
    const at = more && ends;
    if (v.hidden) {
      const size = clamp(Math.min(room * 0.5, (W - (at ? endsW : 0)) / 7.4), 20, 58);
      return <div className="pn-mark" data-part="mark"><button type="button" className="show title pn-show" style={{ fontSize: size }} onClick={() => show(log.id)}><Icon name="eye" size={Math.round(size * 0.9)} stroke={2.3} />Show rating</button>{at}</div>;
    }
    const spread = room >= 210 && W >= 250;
    const star = spread ? Math.round(clamp(Math.min((W - 24) / 5, room * 0.24), 30, 104)) : Math.round(clamp(Math.min((W - (at ? endsW : 0) - Math.min(room, W * 0.3, 110) * 1.35 - 24) / 5, room * 0.5), 16, 40));
    if (spread) return <div className="pn-mark" data-part="mark"><Verdict v={v} w={W} star={star} size={Math.round(clamp(room - star - 20 - 8, 90, Math.min(330, W * (word ? 1.15 : 0.66))))} fresh={asked.current} />{at}</div>;
    return <div className="pn-mark" data-part="mark"><Verdict v={v} w={W} row star={word ? Math.min(28, star) : star} size={Math.round(clamp(Math.min(room, W * 0.3), 44, 110))} line={word ? clamp(room - 40, 24, 110) : undefined} fresh={asked.current} />{at}</div>;
  };
  const markNeeds = (W: number) => (v.hidden && v.known ? 100 + Math.min(62, (W - 24) / 5) : v.hidden ? 48 : word ? 92 : 64);
  const rest = (W: number) => (
    <>
      <div data-part="said"><Said v={v} mood="all" size={reading(W, log.review.length)} className="pn-said" /></div>
      <section className={talks ? 'coms' : undefined} aria-label="Comments">{v.pick && <Picked rec={v.pick} />}<Comments list={comments} /><div ref={end} /></section>
    </>
  );
  const pane = (kind: string, x: 'bare' | 'cover', children: ReactNode, under?: ReactNode) => (
    <Pane color={a.cover.bg} label={a.title} shape={`${kind}${v.hidden ? ' hidden' : ''}`} className={`post ${kind}`} x={x} foot={under} footH={foot}>{children}</Pane>
  );

  // Beside it, where the cover still is a good part of the page.
  if (w - h >= 250 || w >= 560) {
    const side = Math.round(clamp(w * 0.42, 280, 600));
    let c = Math.min(h, w - side);
    if (h - c < 104) c = w - h >= 250 ? h : h - 104;
    const under = h - c;
    const R = w - c;
    const pad = R < 330 ? 20 : 28;
    const W = R - pad * 2;
    const px = R < 420 ? 16 : 18;
    const who = (room: number) => <div className="pn-who" data-part="who"><Who v={v} when={when} size={px - 1} room={room} page /></div>;
    if (under) {
      const room = quiet ? H - 54 - 24 : clamp(H - 54 - 24 - lengthOf(W), markNeeds(W), H * 0.52);
      const p = under < 130 ? 12 : 20;
      return pane('beside', 'bare', (
        <>
          <div className="pn-left" style={{ width: c }}>
            {art(c)}
            <div className="pn-head pn-under" data-part="head" style={{ height: under, padding: `0 ${c < 420 ? 20 : 28}px` }}>
              {name(c - (c < 420 ? 40 : 56), under - p * 2 - Math.round(px * 1.35) - 4, Math.min(120, under * 0.5), 20)}
              <div className="pn-by">{by(px, c - 40 - endsW)}{ends}</div>
            </div>
          </div>
          <div className="pn-right">
            <div className="pn-col" data-scroll="" style={{ padding: `16px ${pad}px 20px` }}>{who(W - 40)}<div className="pn-gap" />{mark(W, room)}{rest(W)}</div>
            {composer}
          </div>
        </>
      ));
    }
    // Low: the cover has the whole height. With a lot of room beside it, what was written gets a column of its own.
    const wide = R >= 560;
    const L = wide ? Math.round(quiet ? R * 0.52 : clamp(R * 0.44, 270, 470)) : R;
    const lw = L - pad * 2;
    const p = H < 230 ? 12 : 18;
    const words = H - p * 2 - 28 - Math.round(px * 1.35) - 8; // for the title and the rating together
    const lone = wide && quiet;
    const title = lone ? words : Math.round(words * (wide ? 0.5 : quiet ? 0.42 : 0.3));
    const room = clamp(words - title, 44, 220);
    // With the stars from side to side the heart has no place after them: it goes up to the artist.
    const up = lone || (!v.hidden && room >= 210 && lw >= 250);
    return pane('low', 'bare', (
      <>
        {art(c)}
        <div className="pn-right">
          <div className="pn-two">
            <div className={`pn-col${wide ? '' : ' by-x'}`} data-scroll={wide ? undefined : ''} style={{ width: L, padding: `${p}px ${pad}px` }}>
              {who(lw - (wide ? 0 : 36))}
              <div className="pn-head" data-part="head">{name(lw, title, Math.min(wide ? 110 : 60, title), 18)}<div className="pn-by">{by(px, lw - (up ? endsW : 0))}{up && ends}</div></div>
              {!lone && <><div className="pn-push" style={{ minHeight: H < 330 ? 0 : 14 }} />{mark(lw, room, !up)}</>}
              {!wide && rest(lw)}
            </div>
            {wide && <div className={`pn-col${quiet ? ' pn-mid' : ''}`} data-scroll="" style={{ flex: 1, padding: `${quiet ? 14 : p}px 52px 14px ${quiet ? 8 : 20}px` }}>{quiet && mark(R - L - 60, H - 40 - lengthOf(R - L - 60))}{rest(R - L - 72)}</div>}
          </div>
          {composer}
        </div>
      </>
    ));
  }

  const W = w - 32;
  // Above it: the cover from side to side. It scrolls along with the rest.
  const left = H - w;
  if (left >= 190) {
    const fixed = 14 + 44 + 24 + 20 + lengthOf(W);
    const free = Math.max(left - fixed, 34 + markNeeds(W));
    const title = clamp(Math.min(free * 0.42, free - markNeeds(W)), 34, 130);
    return pane('stack', 'cover', (
      <div className="pn-col" data-scroll="">
        {art(w)}
        <div className="pn-in" style={{ minHeight: left, padding: '10px 16px 12px' }}>
          <div className="pn-head" data-part="head">
            <div className="pn-who"><Who v={v} when={when} size={15} room={W - 50} page />{ends}</div>
            {name(W, title, Math.min(84, title), 20)}
            {by(16, W)}
          </div>
          <div className="pn-push" />
          {mark(W, clamp(free - title, markNeeds(W), 260))}
          {rest(W)}
        </div>
      </div>
    ), composer);
  }

  // As wide as it's high: the title beside it, everything else under it.
  const needs = 22 + markNeeds(W) + Math.min(lengthOf(W), H * 0.42);
  const c = Math.round(clamp(H - needs, Math.max(110, w * (quiet ? 0.34 : 0.4)), w - (w < 420 ? 166 : 196)));
  const R = w - c - 32;
  const room = quiet ? H - c - 26 : clamp(H - c - 22 - lengthOf(W), markNeeds(W), 150);
  return pane('block', 'bare', (
    <div className="pn-col" data-scroll="">
      <div className="pn-row" style={{ height: c }}>
        {art(c)}
        <div className="pn-head pn-fill" data-part="head" style={{ width: w - c, padding: c < 150 ? '10px 16px 8px' : '14px 16px 12px' }}>
          <Who v={v} when={when} size={R < 190 ? 14 : 15} room={R - 34} page />
          {name(R, c - (c < 150 ? 18 : 26) - 22 - 30, Math.min(84, c * 0.4), 16)}
          <div className="pn-push" />
          <div className="pn-by">{by(R < 190 ? 15 : 16, R)}</div>
        </div>
      </div>
      <div className={`pn-in${quiet ? ' pn-mid' : ''}`} style={{ minHeight: H - c, padding: '12px 16px 10px' }}>
        {mark(W, room, true)}
        {rest(W)}
      </div>
    </div>
  ), composer);
}

/** Pulled shut: the cover, what it is, and what it got. */
function Small({ v, shape, w, h }: { v: LogView; shape: 'strip' | 'rail'; w: number; h: number }) {
  const { state } = useData();
  const { log, a } = v;
  const word = wordFor(state, log.userId, log.rating);
  const art = <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} size={shape === 'strip' ? h : w} slot="post" /></button>;
  const ask = <button type="button" className="show" onClick={() => (v.known ? undefined : show(log.id))}>{v.known ? <Star part={-1} size={20} /> : <Icon name="eye" size={19} />}{shape === 'rail' ? (v.known ? 'Guess' : 'Show') : v.known ? 'Guess rating' : 'Show rating'}</button>;
  if (shape === 'rail') {
    return (
      <Shut color={a.cover.bg} label={a.title} shape="rail">
        {art}
        <div className="pn-head" style={{ padding: '12px 10px' }}><b>{v.who}</b><Title text={a.title} w={w - 20} h={Math.min(150, h - w - 120)} max={24} min={13} /><span className="by ellipsis">{a.artist}</span></div>
        <div className="pn-push" />
        <div className="pn-rail-end">{v.hidden ? ask : <><Title text={word || String(log.rating)} w={w - 20} h={70} max={word ? 24 : 46} min={13} /><Stars rating={log.rating} size={17} /></>}</div>
      </Shut>
    );
  }
  const room = w - h - 24;
  const right = room > 420;
  return (
    <Shut color={a.cover.bg} label={a.title} shape="strip">
      {art}
      <div className="pn-head pn-grow" style={{ padding: '0 18px', justifyContent: 'center' }}><Title text={a.title} w={right ? room - 250 : room - 110} h={42} max={34} min={17} /><span className="by ellipsis"><b>{v.who}</b> {a.artist}</span></div>
      {v.hidden ? ask : word && right ? <div className="pn-word"><Called text={word} w={200} h={62} max={44} /></div> : <span className="title pn-num">{log.rating % 1 ? log.rating.toFixed(1) : log.rating}</span>}
      {right && !v.hidden && <Stars rating={log.rating} size={word ? 18 : 24} />}
      {room > 620 && <Heart v={v} size={24} />}
    </Shut>
  );
}
