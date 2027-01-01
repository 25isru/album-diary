import { useMemo, useRef } from 'react';
import { usePref } from '../data/prefs';
import { logWhen } from '../data/dates';
import { fitText, fitTitle } from '../data/fit';
import { useSeen } from '../data/front';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { friendOf, openSheet, todayKey, useData, userName } from '../data/store';
import type { State } from '../data/types';
import { Cover } from '../components/Cover';
import { Acts, By, colour, LogBlock, openLog, Opens, Rating, shownNow, viewOf, Who, type LogView } from '../components/Log';
import { LogFace, MoodLine } from '../components/Mood';
import { Page, TitleBar } from '../components/Page';
import { Title } from '../components/Title';
import { TrackLine } from '../components/Tracks';
import { BellButton, Bone, Empty, TalkButton, Words } from '../components/ui';
import { useGrow } from '../components/useGrow';

/** Whose logs you chose to see, the newest first. */
export const feedOf = (s: State, filter: 'both' | 'me' | 'friend') => s.logs
  .filter((l) => filter === 'both' || (l.userId === s.me) === (filter === 'me'))
  .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

export function Feed() {
  const { state, ready } = useData();
  const { bp, w } = useSize();
  const me = state.me;
  const friend = friendOf(me);
  const [filter, setFilter] = usePref('feedFilter');
  const phone = bp === 'phone';
  const panel = usePanel();
  const alone = phone && !panel; // in a panel there's a menu beside it

  const logs = useMemo(() => feedOf(state, filter), [state.logs, filter, me]);
  const rows = useMemo(() => (phone ? [] : flow(logs.map((l) => viewOf(state, l)), w)), [phone, logs, state, w]);
  const { count, end } = useGrow(phone ? logs.length : rows.length, 7);

  const bar = (
    <TitleBar title="Feed">
      <Words label="Whose logs" value={filter} onChange={setFilter} options={[{ id: 'both', text: 'Both' }, { id: 'friend', text: userName(friend) }, { id: 'me', text: 'You' }]} />
      {alone && <><TalkButton /><BellButton /></>}
    </TitleBar>
  );

  if (!ready) {
    return (
      <Page bar={bar} busy label="Loading the feed">
        <div className="bone-blocks">{(phone ? [132, 262, 132, 236] : [400, 300, 300]).map((h, i) => (
          <div key={i} className="block bones" style={{ height: h }}><Bone on w={phone ? 132 : h} h={phone ? 132 : h} /><div className="bone-lines"><Bone on w={110} h={12} /><Bone on w={[190, 160, 170, 150][i]} h={22} /><Bone on w={80} h={13} /></div></div>
        ))}</div>
      </Page>
    );
  }
  if (!logs.length) {
    return (
      <Page bar={bar}>
        <Empty title={filter === 'both' ? 'Nothing here yet' : filter === 'me' ? 'You haven’t logged anything' : `Nothing from ${userName(friend)} yet`} top={phone ? 210 : 260}>
          {filter !== 'friend' && <button type="button" className="btn" onClick={() => openSheet({ kind: 'log' })}>Log today’s album</button>}
        </Empty>
      </Page>
    );
  }
  return (
    <Page bar={bar}>
      {phone ? logs.slice(0, count).map((l) => <LogBlock key={l.id} log={l} slot="feed" w={w} />)
        : rows.slice(0, count).map((r) => <div key={r[0].v.log.id} className="feed-row">{r.map((c) => <Tile key={c.v.log.id} {...c} />)}</div>)}
      {end && <div ref={end} />}
    </Page>
  );
}

// ---------------------------------------------------------------------------
// On tablets and computers a log takes the room it needs: the newest is biggest, one with a review is large, a bare
// rating is a small strip, and now and then one with little to say stands tall beside a written one.

interface Cell {
  v: LogView;
  as: 'side' | 'tall' | 'strip';
  w: number;
  h: number;
  /** Largest sizes of the title and the review. */
  ts: number;
  fs: number;
  pad: number;
  /** Its title may take two lines. */
  two: boolean;
}

/** A log whose rating you've just shown keeps the room it had, so nothing else on the page moves. */
const kindOf = (v: LogView) => (v.hidden || shownNow.has(v.log.id) ? 'hid' : !v.log.review ? (v.log.favTrack ? 'song' : 'bare') : v.log.review.length > 58 ? 'big' : 'short');

/** The title of a large block, and how high the name comes to. */
function nameIn({ v, as, w, h, ts, fs, pad, two }: Cell) {
  const tall = as === 'tall';
  const tw = tall ? w - 40 : w - h - pad * 2;
  const sub = tall ? 16 : 17;
  const t = fitTitle(v.a.title, tw, Math.round(ts * 1.04) * (two ? 2 : 1), ts, { min: 17, one: Math.round(ts * 0.68), lh: 1.03 });
  const gap = Math.max(4, Math.round(ts / 8));
  return { t, tw, sub, gap, rw: Math.min(700, tw), above: tall ? 10 : Math.round(fs * 0.8), nameH: 22 + gap + t.line * t.lines + 3 + sub + 7 };
}

const TRACK = 44;
const FOOT = 46;
/** Never lower than what's in it. That counts while it's hidden too, so there's room for it once it's shown. */
function roomy(c: Cell): Cell {
  const { review, favTrack, mood } = c.v.log;
  const row = favTrack || mood.length;
  let h = c.h;
  // A higher block has a wider cover, which can cost the title some of its size: look again.
  for (let i = 0; i < 3; i++) {
    const { rw, above, nameH } = nameIn({ ...c, h });
    const said = review ? fitText(review, rw, 48, 16) : null;
    const need = c.pad - 6 + nameH + (said || row ? above : 0) + (said ? said.line * said.lines : 0) + (row ? TRACK : 0) + FOOT + 12;
    if (need <= h) break;
    h = need;
  }
  return { ...c, h };
}
/** Next to each other, they're as high as the highest. */
const level = (row: Cell[]): Cell[] => {
  const h = Math.max(...row.map((c) => c.h));
  return row.map((c) => ({ ...c, h }));
};

function flow(all: LogView[], W: number): Cell[][] {
  if (!all.length) return [];
  const big = W >= 1040;
  const k = big ? Math.min(1.35, Math.max(0.84, W / 1208)) : Math.min(1.25, Math.max(0.93, W / 732));
  const px = (n: number) => Math.round(n * k);
  // Two or three next to each other end exactly at the edge.
  const share = (n: number, i: number) => Math.round((W * (i + 1)) / n) - Math.round((W * i) / n);
  const side = (v: LogView, w: number, h: number, ts: number, fs: number, pad: number): Cell => roomy({ v, as: 'side', w, h: px(h), ts: px(ts), fs: Math.round(fs * Math.min(k, 1.15)), pad: px(pad), two: px(h) >= 260 });
  const tall = (v: LogView, w: number, h: number): Cell => ({ v, as: 'tall', w, h, ts: px(28), fs: 17, pad: 20, two: true });
  const strip = (v: LogView, w: number, h: number): Cell => ({ v, as: 'strip', w, h: px(h), ts: px(22), fs: 0, pad: 18, two: false });

  const rows: Cell[][] = [big ? [side(all[0], W, 400, 84, 24, 32)] : [side(all[0], W, 320, 46, 19, 22)]];
  let i = 1;
  let half = false; // the row before was two halves: never twice in a row
  let calm = 2; // rows since the last tall one
  while (i < all.length) {
    const g = all.slice(i, i + 3);
    const ks = g.map(kindOf);
    const two = ks.slice(0, 2);
    const quiet = two.map((x) => x === 'hid' || x === 'bare' || x === 'song');
    const small = two.length === 2 && two.every((x) => x === 'hid' || x === 'bare');
    const bare2 = two.length === 2 && two[0] === 'bare' && two[1] === 'bare';
    calm++;
    if (big && calm > 2 && two.length === 2 && quiet[0] !== quiet[1]) {
      const S = px(350);
      const H = S + 163;
      const t = tall(g[quiet[0] ? 0 : 1], S, H);
      const s: Cell = { ...side(g[quiet[0] ? 1 : 0], W - S, 0, 42, 19, 24), h: H, two: true };
      rows.push(quiet[0] ? [t, s] : [s, t]);
      i += 2;
      half = false;
      calm = 0;
      continue;
    }
    if (!big && calm > 3 && two.length === 2 && !two.includes('big') && !bare2) {
      const H = share(2, 0) + 163;
      rows.push([tall(g[0], share(2, 0), H), tall(g[1], share(2, 1), H)]);
      i += 2;
      calm = 0;
      continue;
    }
    if (big && ks.length === 3 && ks.every((x) => x === 'bare')) {
      rows.push(g.map((v, n) => strip(v, share(3, n), 160)));
      i += 3;
      half = false;
    } else if (bare2 || (big && half && small)) {
      rows.push(g.slice(0, 2).map((v, n) => strip(v, share(2, n), big ? 166 : 160)));
      i += 2;
      half = false;
    } else if (big && !half && two.length === 2 && two[0] !== 'big') {
      rows.push(level(g.slice(0, 2).map((v, n) => side(v, share(2, n), 302, 30, 16, 20))));
      i += 2;
      half = true;
    } else {
      const h = (big ? { big: 300, short: 260, hid: 220, song: 220, bare: 166 } : { big: 280, short: 240, hid: 200, song: 200, bare: 166 })[ks[0]];
      rows.push([big ? side(g[0], W, h, h > 220 ? 46 : h > 166 ? 38 : 30, 20, 28) : side(g[0], W, h, h > 200 ? 34 : 30, 17, 20)]);
      i++;
      half = false;
    }
  }
  return rows;
}

function Tile(cell: Cell) {
  const { v, as, w, h, ts, fs, pad } = cell;
  const { log, a } = v;
  const ref = useRef<HTMLElement>(null);
  useSeen(ref, log);
  const open = () => openLog(log.id);
  const when = logWhen(log.createdAt, log.date, todayKey());
  const review = v.hidden ? '' : log.review;
  const track = v.hidden ? '' : log.favTrack;
  const felt = !v.hidden && log.mood.length > 0;
  const row = track || felt;
  const seen = shownNow.has(log.id) ? ' rv' : '';
  const label = `${v.who}: ${a.title}`;

  if (as === 'strip') {
    return (
      <article ref={ref} className="tile strip-tile tone" style={{ ...colour(a), width: w, height: h }} aria-label={label}>
        <button type="button" className="flat" tabIndex={-1} aria-hidden="true" onClick={open}><Cover album={a} size={h} slot="feed" /></button>
        <div className="tile-body" style={{ padding: `12px ${pad}px 4px` }}>
          <Opens className="tile-name" label={label} onClick={open}>
            <Who v={v} when={when} size={15} room={w - h - pad * 2 - (felt ? 44 : 0)} />
            <Title text={a.title} w={w - h - pad * 2 - (felt ? 44 : 0)} h={Math.round(ts * 1.06)} max={ts} min={15} />
            <By a={a} style={{ fontSize: 15 }} />
          </Opens>
          {felt && <LogFace log={log} a={a} h={42} />}
          <div className="tile-foot"><Rating v={v} size={18} text={16} /><Acts v={v} size={23} /></div>
        </div>
      </article>
    );
  }

  const tall = as === 'tall';
  const { t, sub, gap, rw, above, nameH } = nameIn(cell);
  const name = (
    <Opens className="tile-name" label={label} onClick={open}>
      <Who v={v} when={when} size={16} room={rw} />
      <span className="title" style={{ fontSize: t.size, lineHeight: `${t.line}px`, letterSpacing: '-0.03em', marginTop: gap, marginLeft: -Math.round(t.size / 40), WebkitLineClamp: t.lines }}>{a.title}</span>
      <By a={a} style={{ fontSize: sub, lineHeight: `${sub + 7}px`, marginTop: 3 }} />
    </Opens>
  );
  const room = (tall ? Math.round(h * 0.4) : h - (pad - 6) - 12 - FOOT - nameH - above) - (row ? TRACK : 0);
  const say = review ? fitText(review, rw, room, fs) : null;
  const said = (review || row) && (
    <div className={`tile-said${seen}`} style={{ paddingTop: above }}>
      {say && <button type="button" className="flat" tabIndex={-1} onClick={open}><p className="said clamp" style={{ fontSize: say.size, lineHeight: `${say.line}px`, maxWidth: 700, WebkitLineClamp: say.lines }}>{review}</p></button>}
      {row && (
        <div className="said-row">
          {track && <TrackLine albumId={a.id} name={track} size={Math.max(16, (say?.size ?? fs) - 2)} />}
          {felt && <MoodLine log={log} a={a} size={Math.max(16, (say?.size ?? fs) - 2)} short />}
        </div>
      )}
    </div>
  );
  const foot = <div className="tile-foot"><Rating v={v} size={h > 400 && !tall ? 28 : 22} text={17} /><Acts v={v} size={23} /></div>;

  if (tall) {
    // What's written pushes the words up over the cover's lower edge.
    const words = 13 + nameH + FOOT + 12 + (say || row ? above : 0) + (say ? say.line * Math.min(say.lines, Math.max(1, Math.ceil(review.length / (rw / 8.6)))) : 0) + (row ? TRACK : 0);
    return (
      <article ref={ref} className="tile tall tone" style={{ ...colour(a), width: w, height: h }} aria-label={label}>
        <button type="button" className="flat tile-pic" tabIndex={-1} aria-hidden="true" style={{ height: h - words }} onClick={open}><Cover album={a} px={w} slot="feed" /></button>
        <div className="tile-body" style={{ padding: '13px 20px 12px' }}>{name}{said}{foot}</div>
      </article>
    );
  }
  return (
    <article ref={ref} className="tile tone" style={{ ...colour(a), width: w, height: h }} aria-label={label}>
      <button type="button" className="flat" tabIndex={-1} aria-hidden="true" onClick={open}><Cover album={a} size={h} slot="feed" /></button>
      <div className="tile-body" style={{ padding: `${pad - 6}px ${pad}px 12px` }}>{name}{said}{foot}</div>
    </article>
  );
}
