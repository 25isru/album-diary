import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { album } from '../data/albums';
import { saveForDay, scheduledFor } from '../data/actions';
import { addDays, fmtDay, YEAR_END, YEAR_START } from '../data/dates';
import { deal, dealtAt, onward, stopAt } from '../data/deck';
import { lineWidth } from '../data/fit';
import { yearAndGenres } from '../data/genres';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { findTrack, lengthOf, loadMany, loadTracks, useTracks, type Track } from '../data/music';
import { isIn, logIn } from '../data/panels';
import { usePane } from '../data/shape';
import { playPreview, stopPreview, togglePreview, usePreview, warm } from '../data/player';
import { dismissToast, friendOf, getState, isHidden, logOn, logsOf, scheduledOn, sheetOpen, todayKey, undoPoint, useData, userName } from '../data/store';
import { toneVars } from '../data/tone';
import type { Album, State } from '../data/types';
import { used } from '../data/usage';
import { back, currentPath, go, replace } from '../router';
import { Cover } from '../components/Cover';
import { openAlbum, openArtist } from '../components/Log';
import { BackBar, Page } from '../components/Page';
import { BackOn, Pane, Shut } from '../components/Pane';
import { Title } from '../components/Title';
import { fmtLength, Glyph, HowLong } from '../components/Tracks';
import { Bone, Empty, IconButton, useStrip, Words } from '../components/ui';
import { addAlbums } from '../sheets/Sheets';

let from = '';
export const openPick = () => {
  from = currentPath();
  onward();
  go('/pick');
};
/** Where you can open it from, their songs are looked up already. */
export function usePickSoon(s: State) {
  const { ready } = useData();
  useEffect(() => {
    if (!ready) return;
    const soon = window.setTimeout(() => void loadMany(nearFirst(deal(s, todayKey()))), 1200);
    return () => window.clearTimeout(soon);
  }, [ready, s.later, s.recs]);
}
/** From the one you're at, and the one before it. */
function nearFirst(all: string[]): Album[] {
  const from = Math.max(0, all.indexOf(dealtAt()));
  const near = [...all.slice(from), ...all.slice(0, from)];
  return [near[0], near[1], near.at(-1)!, ...near.slice(2, -1)].filter((x, i, l) => x && l.indexOf(x) === i).map(album);
}

/** The first day that's still free for this album, which is nearly always today. */
function freeDay(s: State, id: string): string | null {
  let day = todayKey() < YEAR_START ? YEAR_START : todayKey();
  while (logOn(s, s.me, day) || (scheduledOn(s, s.me, day) && scheduledOn(s, s.me, day)!.albumId !== id)) day = addDays(day, 1);
  return day <= YEAR_END ? day : null;
}

const BAR = { phone: 0, tablet: 96, desktop: 84 };
/** What's under the covers in the row along the bottom, and above them. */
const UNDER = 52;
/**
 * On a computer, and on a tablet on its side: one big cover with its words beside it, and the others small in a row along
 * the bottom. Null where there's no room for words beside a cover.
 */
function beside(w: number, h: number, others: boolean): { cover: number; cell: number } | null {
  const least = others ? Math.round(Math.max(76, Math.min(124, h * 0.145))) + UNDER : 0;
  const cover = Math.floor(Math.min(h - least, w * 0.6, w - 340));
  const rest = h - cover;
  return cover < 200 || w - cover < 340 || rest > Math.min(312, cover * 0.9) ? null : { cover, cell: others ? rest - UNDER : 0 };
}

/** Which album today: covers to flick through, and the one in the middle fills the page with its colour and plays. */
export function Pick() {
  const { ready } = useData();
  if (ready) return <Deck />;
  return <Page noTabs busy label="Loading your list" bar={<BackBar title="Pick" onBack={() => back('/later')} />}><div className="deck-wait"><Bone w={300} h={300} /></div></Page>;
}

function Deck() {
  const { state } = useData();
  const { bp } = useSize();
  const pane = usePane();
  const { w, h } = pane;
  const phone = bp === 'phone';
  // In a small panel the covers have the room of the bar too. In a low one they're as high as it is.
  const panel = usePanel();
  const shape = panel && pane.shape;
  const [low, small] = [shape === 'low', shape === 'small'];
  const shut = shape === 'strip' || shape === 'rail' ? shape : null;
  const me = state.me;
  const friend = friendOf(me);
  const [only, setOnly] = useState(false);
  // As it was when the page opened: what gets a day while you're here keeps its place.
  const [all] = useState(() => deal(state, todayKey()));
  const theirs = useMemo(() => new Map(state.recs.filter((r) => r.from === friend).map((r) => [r.albumId, r])), [state.recs, friend]);
  // Your friend's picks by themselves, if there are any among the others.
  const picked = all.filter((id) => theirs.has(id));
  const some = picked.length > 0 && picked.length < all.length;
  const key = (only && some ? picked : all).join(' ');
  const ids = useMemo(() => key.split(' ').filter(Boolean), [key]);

  // On a low window the title needs the room more than the cover does.
  const tall = h - (useStrip() ? 44 : 0);
  const n = ids.length;
  const side = low ? { cover: h, cell: 0 } : phone || small ? null : beside(w, tall - BAR[bp], n > 1);
  const size = side?.cover ?? Math.round(small ? Math.min(w - 90, h * (h < 330 ? 0.46 : 0.52)) : phone ? Math.min(w - 70, tall * 0.42) : Math.min(w - 160, tall * 0.48, tall - 430));
  /** How wide the part with the covers is. With room, you see the ones beside it too. */
  const view = side && low && n > 1 ? Math.round(Math.max(size, Math.min(size * 2.5, w - 340))) : size;
  const step = size + (side ? 0 : phone ? 7 : 8);
  // It goes round: after the last comes the first one again, so there's always one on either side.
  const rounds = n > 1 ? Math.ceil(80 / n) : 0;
  const count = n * (rounds * 2 + 1);
  /** The place in the middle round for the album you're at, or for the next one that's in this list. */
  const home = () => {
    const from = Math.max(0, all.indexOf(dealtAt()));
    const id = [...all.slice(from), ...all.slice(0, from)].find((x) => ids.includes(x));
    return rounds * n + Math.max(0, ids.indexOf(id ?? ''));
  };
  const [pos, setPos] = useState({ ids, at: home() });
  const at = pos.ids === ids ? pos.at : home();
  /** The one it comes to rest on. While you're flicking there is none. */
  const [rest, setRest] = useState<number | null>(at);
  const id = ids[at % n];
  const a = id ? album(id) : null;

  const row = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLElement>(null);
  const over = useRef<HTMLElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const others = useRef<Follow | null>(null);
  const live = useRef({ ids, step, at, aim: at, timer: 0, x: at, t: 0, by: 1, moving: false, lit: [] as HTMLElement[] });
  live.current.ids = ids;
  live.current.step = step;

  /** Everything that goes along with your finger: the colour of the one that's leaving turns into the next one's. */
  const paint = useCallback(() => {
    const L = live.current;
    const el = row.current;
    if (!el || !L.ids.length) return;
    const last = el.children.length - 1;
    const x = Math.max(0, Math.min(last, el.scrollLeft / L.step));
    const i = Math.floor(x + 0.004);
    const part = Math.max(0, x - i) < 0.004 ? 0 : x - i;
    const colour = (k: number) => album(L.ids[Math.min(last, k) % L.ids.length]).cover.bg;
    under.current!.style.backgroundColor = colour(i);
    over.current!.style.backgroundColor = colour(i + 1);
    over.current!.style.opacity = String(part);
    text.current!.style.opacity = String(Math.max(0, 1 - 2.6 * Math.min(part, 1 - part)));
    const lit = [i - 1, i, i + 1, i + 2].map((k) => el.children[k] as HTMLElement).filter(Boolean);
    for (const e of L.lit) if (!lit.includes(e)) e.style.removeProperty('--on');
    lit.forEach((e, k) => e.style.setProperty('--on', String(Math.max(0, 1 - Math.abs(x - (i - 1 + k + (i ? 0 : 1)))))));
    L.lit = lit;
    others.current?.(x, L.aim);
    return x;
  }, []);

  const onScroll = useCallback(() => {
    const L = live.current;
    const x = paint();
    if (x === undefined) return;
    const k = Math.round(x);
    const now = performance.now();
    // Covers a second. Below three it won't get past the one it's at, so that one can start before it stands still.
    const speed = (1000 * Math.abs(x - L.x)) / Math.max(1, now - L.t);
    L.x = x;
    L.t = now;
    window.clearTimeout(L.timer);
    L.timer = window.setTimeout(() => {
      L.aim = L.at;
      L.moving = false;
      stopAt(L.ids[L.at % L.ids.length]);
      setRest(L.at);
    }, 150);
    if (k !== L.at) {
      L.by = Math.sign(k - L.at);
      L.at = k;
      stopPreview();
      setRest(null);
      setPos({ ids: L.ids, at: k });
    }
    if (speed < 3 || (L.moving && k === L.aim)) setRest(k);
  }, [paint]);

  // Another list, or another size: the same album stays in the middle.
  useLayoutEffect(() => {
    const L = live.current;
    L.at = L.aim = L.x = at;
    setPos({ ids, at });
    setRest(at);
    row.current?.scrollTo({ left: at * step, behavior: 'instant' });
    paint();
  }, [ids, step]);
  useLayoutEffect(() => void paint());
  useEffect(() => () => window.clearTimeout(live.current.timer), []);

  const move = useCallback((by: number) => {
    const L = live.current;
    if (!row.current) {
      // Shut, there's only the one you're at.
      const k = (((L.at + by) % L.ids.length) + L.ids.length) % L.ids.length + Math.floor(L.at / L.ids.length) * L.ids.length;
      L.by = Math.sign(by);
      L.at = L.aim = L.x = k;
      stopPreview();
      stopAt(L.ids[k % L.ids.length]);
      setPos({ ids: L.ids, at: k });
      return setRest(k);
    }
    const last = row.current.children.length - 1;
    L.aim = Math.max(0, Math.min(last, L.aim + by));
    L.moving = true;
    // Far away, it doesn't go past all the ones in between.
    if (Math.abs(by) > 4) row.current?.scrollTo({ left: (L.aim - 2 * Math.sign(by)) * L.step, behavior: 'instant' });
    row.current?.scrollTo({ left: L.aim * L.step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, []);

  /** The one in the middle opens. Beside it, it comes to the middle first. */
  const open = useCallback((k: number, id: string) => (k === live.current.at ? openAlbum(id) : move(k - live.current.at)), [move]);

  // All their songs at once, from the one you're at.
  useEffect(() => void loadMany(nearFirst(all)), [all]);

  // Once you've started one, the next ones start by themselves, until you stop one.
  const [sound, setSound] = useState(false);
  const song = useSong(a, rest !== null, state);
  const name = song?.name;
  useEffect(() => {
    if (sound && rest !== null && id && name) playPreview(id, name, true);
  }, [rest, id, name]);
  // The one you're at is fetched before you tap it. After that so are the next two and the one before, so there's no wait.
  useEffect(() => {
    if (rest === null || !n) return;
    const drop: (() => void)[] = [];
    let over = false;
    const { by } = live.current;
    for (const k of sound ? [0, by, 2 * by, -by] : [0]) {
      const x = album(ids[(rest + k + n * 4) % n]);
      void loadTracks(x).then((tracks) => {
        const t = !over && tracks && songOf(state, x, tracks);
        if (t) drop.push(warm(x.id, t.name, !k));
      });
    }
    return () => {
      over = true;
      drop.forEach((f) => f());
    };
  }, [rest, sound, ids]);

  // Which ones you got to see, how many, and whether you listened.
  const seen = useRef({ n: 0, sound: false, picks: false });
  useEffect(() => {
    if (rest !== null) seen.current.n++;
  }, [rest]);
  if (sound) seen.current.sound = true;
  if (only) seen.current.picks = true;
  useEffect(() => {
    const s = seen.current;
    return () => used('deck', { seen: s.n, sound: s.sound, picks: s.picks });
  }, []);

  // With a mouse and keys: the wheel and the arrows go one further, and space plays.
  const toggle = useRef(() => {});
  const here = usePanel()?.id;
  useEffect(() => {
    let sum = 0;
    let last = 0;
    let quiet = 0;
    const onWheel = (e: WheelEvent) => {
      if (sheetOpen() || (here !== undefined && !(e.target as Element).closest(`[data-panel="${here}"]`)) || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || (e.target as Element).closest('.deck-strip:not(.all)')) return;
      if (e.timeStamp - last > 180) sum = 0;
      last = e.timeStamp;
      sum += e.deltaMode ? e.deltaY * 30 : e.deltaY;
      if (Math.abs(sum) < 50 || e.timeStamp < quiet) return;
      quiet = e.timeStamp + 240;
      move(Math.sign(sum));
      sum = 0;
    };
    const onKey = (e: KeyboardEvent) => {
      if (sheetOpen() || !isIn(here) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move(e.key === 'ArrowRight' ? 1 : -1);
      else if (e.key === ' ' && !(e.target as HTMLElement).closest('button, a')) toggle.current();
      else return;
      e.preventDefault();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [move, here]);

  // A few hundred of them, so not again for every other thing that changes. Only those nearby have their picture.
  const reach = (phone || side) && view === size ? 4 : Math.ceil(w / step / 2) + 3;
  const looks = ids.map((x) => album(x).cover.bg).join();
  const slots = useMemo(() => Array.from({ length: count }, (_, k) => {
    const x = album(ids[k % n]);
    return <Slot key={k} art={x} bg={x.cover.bg} size={size} near={Math.abs(k - at) <= reach} on={k === at} onOpen={open} k={k} />;
  }), [ids, looks, count, n, size, reach, at, open]);

  const box = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => setRoom(box.current?.clientHeight ?? 0), [w, h, size]);

  const bar = <BackBar title="Pick" onBack={() => back('/later')}>{some && <Words label="Which ones" value={only ? 'friend' : 'all'} onChange={(v) => setOnly(v === 'friend')} options={[{ id: 'all', text: 'All' }, { id: 'friend', text: `From ${userName(friend)}` }]} />}</BackBar>;
  if (!a && shut) return <Shut label="Pick" shape={shut}><div className="pn-head pn-empty"><Title text="Pick" w={w - 20} h={40} max={28} min={16} /></div></Shut>;
  if (!a) return <Page noTabs bar={bar}><Empty title="Nothing to pick from" top={phone ? 210 : 260}><button type="button" className="btn" onClick={addAlbums}>Find an album</button></Empty></Page>;

  const planned = scheduledFor(a.id);
  const day = freeDay(state, a.id);
  const save = () => {
    if (!day) return;
    const undo = undoPoint();
    saveForDay(a.id, day);
    // In a panel it's there to write about, from the first song on. Its × is for choosing again: then it has no day yet.
    if (panel && day === todayKey()) {
      dismissToast(); // it would lie across where you save it
      return logIn(panel.id, { albumId: a.id, date: day }, undo);
    }
    if (day === todayKey()) (from === '/today' ? back : replace)('/today');
    else if (n > 1) move(1);
  };
  const foot = (planned || day) && (
    <button type="button" className="mainbar" style={toneVars(a.cover.bg)} disabled={!!planned} onClick={save}>
      {planned ? `Saved for ${fmtDay(planned)}` : day === todayKey() ? 'Listen today' : `Save for ${fmtDay(day!)}`}
    </button>
  );
  const note = theirs.get(a.id)?.note;
  const colour = toneVars(a.cover.bg);
  const hear = song && <Song a={a} name={song.name} whose={song.theirs ? `${userName(friend)}’s favourite` : ''} stacked={!!side} onPlay={setSound} toggle={toggle} />;
  const who = a.artist && <button type="button" className="flat artist" onClick={() => openArtist(a.artist)}><b className="ellipsis">{a.artist}</b></button>;
  const said = note && <p className="deck-note ellipsis"><b>{userName(friend)}</b> {note}</p>;
  const along = song && <Along albumId={a.id} name={song.name} />;
  /** As many of its genres as there's room for. */
  const about = (px: number, wide: number) => {
    const all = yearAndGenres(a).split(', ');
    while (all.length > 1 && lineWidth(a.artist, px, 700) + lineWidth(`, ${all.join(', ')}`, px, 400) > wide) all.pop();
    return <span className="ellipsis">{a.artist && all[0] ? ', ' : ''}{all.join(', ')}</span>;
  };

  if (shut) {
    const turn = n > 1 && <div className="deck-turn"><IconButton icon="left" size={22} stroke={2.3} label="The one before" onClick={() => move(-1)} /><IconButton icon="right" size={22} stroke={2.3} label="The next one" onClick={() => move(1)} /></div>;
    const cover = <div data-part="cover" style={{ flex: 'none' }}><button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover key={a.id} album={a} size={shut === 'rail' ? w : h} slot="deck" /></button></div>;
    const button = (planned || day) && <button type="button" className="mainbar" disabled={!!planned} onClick={save}>{planned ? 'Saved' : 'Listen'}</button>;
    if (shut === 'rail') {
      return (
        <Shut color={a.cover.bg} label="Pick" shape="rail">
          {cover}
          <div className="pn-head" style={{ padding: '12px 10px' }}><Title text={a.title} w={w - 20} h={Math.min(150, h - w - 210)} max={24} min={13} /><span className="by ellipsis">{a.artist}</span></div>
          <div className="pn-push" />
          {turn}
          <div className="deck-go">{button}</div>
        </Shut>
      );
    }
    const words = w - h - 140 - (n > 1 ? 92 : 0) - 36;
    return (
      <Shut color={a.cover.bg} label="Pick" shape="strip" className="deck-shut">
        {cover}
        <div className="pn-head pn-grow" style={{ padding: '0 18px' }}><Title text={a.title} w={words > 620 ? words - 400 : words} h={46} max={34} min={15} /><span className="by ellipsis">{a.artist}{words > 620 && about(15, words - 400)}</span></div>
        {words > 620 && <div className="deck-time" style={{ fontSize: 17 }}><Time album={a} size={44} w={150} /></div>}
        {words > 620 && hear}
        {turn}
        <div className="lg-go">{button}</div>
      </Shut>
    );
  }

  if (side) {
    const big = size > 700;
    const pad = big ? 40 : 28;
    const top = size < 340 ? 14 : pad - 6;
    const px = big ? 24 : 20;
    const mins = Math.round(Math.max(30, Math.min(96, size * 0.115)));
    const gap = Math.round(Math.max(6, Math.min(30, size * 0.04)));
    const button = foot ? (big ? 88 : size < 340 ? 56 : 72) : 0;
    const frame = (children: ReactNode) => (low
      ? <Pane label="Pick" shape="low" className="picks">{children}</Pane>
      : <Page noTabs className="picks" bar={bar}>{children}</Page>);
    const wide = w - view - pad * 2;
    const free = size - button - top - (8 + Math.round(px * 1.35)) - (gap + mins) - (note ? 34 : 0) - 16;
    // On a low window the song goes beside the length.
    const flat = free - gap - 44 < (wide < 420 ? 50 : Math.min(120, size * 0.3));
    return frame(
        <div className="deck-side">
          <div className="deck-main" style={{ height: size }}>
            <div ref={row} className={`deck${view > size ? ' wide' : ''}`} role="group" aria-label="Albums" onScroll={onScroll} style={{ width: view, height: size, paddingInline: (view - size) / 2 }}>{slots}</div>
            {low && <BackOn to="/later" />}
            <div className="deck-beside" style={colour}>
              <section className="deck-block" aria-live="polite">
                <i ref={under} /><i ref={over} />
                <div ref={text} className="deck-text" style={{ ...colour, padding: `${top}px ${pad}px 0` }}>
                  <Title as="h2" text={a.title} w={wide} h={Math.min(low ? 400 : 1e4, flat ? free : free - gap - 44, size * 0.45)} max={Math.round(Math.min(210, size * 0.25))} min={20} lh={0.98} track={-0.04} />
                  <div className="deck-by" style={{ marginTop: 8, fontSize: px, lineHeight: `${Math.round(px * 1.35)}px` }}>{who}{about(px, wide)}</div>
                  <div className="deck-time" style={{ marginTop: gap, height: mins, fontSize: px }}><Time album={a} size={mins} w={(flat ? wide * 0.6 : wide) - px * 5.5} />{flat && hear}</div>
                  {said}
                  {!flat && <div style={{ marginTop: gap - 4, fontSize: px }}>{hear}</div>}
                  {along}
                </div>
              </section>
              {foot && <div className="deck-foot" style={{ height: button }}>{foot}</div>}
            </div>
          </div>
          {n > 1 && side.cell > 0 && <Strip ids={ids} count={count} at={at} cell={side.cell} w={w} follow={others} onMove={move} aim={() => live.current.aim} />}
        </div>
    );
  }

  const pad = phone ? 16 : bp === 'desktop' ? 28 : 24;
  const px = phone ? 17 : 20;
  const less = small && room < 150;
  const left = room - (less ? 14 + 31 : phone ? (room < 230 ? 158 : 178) : 190) - (note && !less ? 28 : 0);
  const inside = (
    <>
      <div ref={row} className={`deck${phone ? '' : ' wide'}`} role="group" aria-label="Albums" onScroll={onScroll} style={{ height: size, gap: step - size, paddingInline: (w - size) / 2 }}>
        {slots}
      </div>
      <section ref={box} className="deck-block" aria-live="polite">
        <i ref={under} /><i ref={over} />
        <div ref={text} className="deck-text" style={{ ...colour, padding: phone ? '14px 16px 0' : `18px ${pad}px 0` }}>
          {room > 0 && <Title as="h2" text={a.title} w={w - pad * 2} h={left} max={phone ? 104 : 150} min={20} lh={0.95} track={-0.04} />}
          <div className="deck-by">{who}{about(px, w - pad * 2 - (less ? 110 : phone ? 0 : 190))}{(!phone || less) && <HowLong album={a} />}</div>
          {phone && !less && <HowLong album={a} />}
          {!less && said}
          {!less && hear}
          {along}
        </div>
      </section>
    </>
  );
  return small
    ? <Pane label="Pick" shape="small" className="picks" x="cover" foot={foot}>{inside}<BackOn to="/later" /></Pane>
    : <Page noTabs className="picks" bar={bar} foot={foot}>{inside}</Page>;
}

/** How long it takes, in letters you can't miss: that's what you decide by. */
function Time({ album: a, size, w }: { album: Album; size: number; w: number }) {
  const t = useTracks(a);
  if (!t || t.status === 'loading') return <Bone on w={size * 3} h={size * 0.7} />;
  const list = t.status === 'ok' ? t.tracks : [];
  const n = list.length || a.tracks;
  const ms = lengthOf(list);
  const count = n > 0 && `${n} ${n === 1 ? 'track' : 'tracks'}`;
  const long = ms > 0 ? fmtLength(ms) : count || '';
  return <>{long && <b className="title" style={{ fontSize: Math.min(size, w / long.length / 0.49), lineHeight: `${size}px` }}>{long}</b>}{ms > 0 && count && <span>{count}</span>}</>;
}

const GAP = 8;
const FIRST = 28;
/** Tells the row along the bottom where the large ones are, and where they're going. */
type Follow = (x: number, aim: number) => void;
/**
 * The others, in a row along the bottom, each with how long it takes. Scroll it sideways to look through all of them: the one
 * you're at stays in its frame. Press another, and the frame goes there while the row stays put. Change album in any other way,
 * and the row goes along, with the frame on the left. If they all fit, there's nothing to scroll.
 */
function Strip({ ids, count, at, cell, w, follow, onMove, aim }: {
  ids: string[]; count: number; at: number; cell: number; w: number; follow: RefObject<Follow | null>; onMove: (by: number) => void; aim: () => number;
}) {
  const n = ids.length;
  const step = cell + GAP;
  const all = n * step <= w - FIRST * 2;
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLElement>(null);
  // `free`: you moved the row yourself. `to`: the one you pressed in it, until it's there. `put`: where it was put, anything else is you.
  const live = useRef({ x: at, free: false, to: null as number | null, put: 0, raf: 0 });
  const [first, setFirst] = useState(at);
  const rest = useRef(0);
  const drag = useRef<{ x: number; left: number; on: boolean; v: number; last: number; t: number } | null>(null);
  const put = (left: number) => {
    const el = box.current!;
    el.scrollLeft = left;
    live.current.put = el.scrollLeft;
  };
  useImperativeHandle(follow, () => (x, going) => {
    const L = live.current;
    if (all || !box.current) return;
    frame.current!.style.transform = `translate3d(${x * step}px, 0, 0)`;
    const moved = Math.abs(x - L.x) > 0.01;
    L.x = x;
    if (L.to !== null && going === L.to) {
      // On its way to the one you pressed: the row stays where you have it.
      if (x === going) L.to = null;
      return;
    }
    L.to = null;
    if (!L.free) {
      if (!L.raf) put(x * step);
      return;
    }
    if (!moved) return;
    // Another way: back to the one you're at, while that's still on its way too.
    L.free = false;
    const off = box.current.scrollLeft - x * step;
    const start = performance.now();
    const back = (t: number) => {
      const k = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, Math.max(0, t - start) / 340);
      L.raf = k < 1 ? requestAnimationFrame(back) : 0;
      put(L.x * step + off * (1 - k) ** 3);
    };
    L.raf = requestAnimationFrame(back);
  }, [all, step]);
  // Another list, or another size.
  useLayoutEffect(() => {
    const L = live.current;
    cancelAnimationFrame(L.raf);
    Object.assign(L, { x: at, free: false, to: null, raf: 0 });
    if (all) return;
    frame.current!.style.transform = `translate3d(${at * step}px, 0, 0)`;
    put(at * step);
    setFirst(at);
  }, [ids, step, all]);

  const mine = () => {
    const L = live.current;
    cancelAnimationFrame(L.raf);
    L.raf = 0;
    L.free = true;
  };
  const onScroll = () => {
    const L = live.current;
    const left = box.current!.scrollLeft;
    if (Math.abs(left - L.put) > 2 && !L.raf) L.free = true;
    L.put = left;
    setFirst(Math.floor(left / step / 4) * 4);
    // It goes round: lying still, it's put back to the round the frame is in, where the same covers are. So it never ends.
    window.clearTimeout(rest.current);
    if (L.free) rest.current = window.setTimeout(() => {
      const off = Math.round((box.current!.scrollLeft / step - L.x) / n) * n * step;
      if (off && !drag.current) put(box.current!.scrollLeft - off);
    }, 160);
  };
  useEffect(() => () => window.clearTimeout(rest.current), []);
  // A mouse wheel only goes up and down: over the row that's sideways.
  useEffect(() => {
    const el = box.current!;
    const onWheel = (e: WheelEvent) => {
      if (all || e.ctrlKey) return;
      mine();
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const by = e.deltaMode ? e.deltaY * 30 : e.deltaY;
      el.scrollBy({ left: by * 1.6, behavior: Math.abs(by) < 60 ? 'instant' : 'smooth' });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [all]);

  const pick = useCallback((k: number) => {
    if (all) return onMove(k - (aim() % n));
    if (k === aim()) return onMove(0);
    mine();
    live.current.to = k;
    onMove(k - aim());
  }, [onMove, all, n]);
  // With the mouse you can also pull it, and throw it. A finger scrolls it by itself.
  const was = useRef(false);
  const pull = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.on && Math.abs(e.clientX - d.x) < 6) return;
    if (!d.on) e.currentTarget.setPointerCapture(e.pointerId);
    d.on = true;
    mine();
    d.v = 0.7 * ((d.last - e.clientX) / Math.max(1, e.timeStamp - d.t)) + 0.3 * d.v;
    [d.last, d.t] = [e.clientX, e.timeStamp];
    box.current!.scrollLeft = d.left + d.x - e.clientX;
  };
  const drop = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    was.current = !!d?.on;
    drag.current = null;
    if (d?.on && e.timeStamp - d.t < 60 && Math.abs(d.v) > 0.3) box.current!.scrollBy({ left: d.v * 260, behavior: 'smooth' });
  };
  const from = all ? 0 : Math.max(0, first - 8);
  const to = all ? n - 1 : Math.min(count - 1, first + Math.ceil(w / step) + 12);
  const here = at % n;
  return (
    <div ref={box} className={`deck-strip${all ? ' all' : ''}`} role="group" aria-label="All of them" onScroll={onScroll}
      onPointerDown={(e) => { was.current = false; if (!all && e.button === 0 && e.pointerType === 'mouse') drag.current = { x: e.clientX, left: box.current!.scrollLeft, on: false, v: 0, last: e.clientX, t: e.timeStamp }; }}
      onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
      onClickCapture={(e) => { if (was.current) { e.stopPropagation(); e.preventDefault(); } was.current = false; }}>
      <div style={{ width: all ? undefined : (count - 1) * step + w }}>
        {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((k) => <Small key={k} k={k} id={ids[k % n]} left={FIRST + k * step} cell={cell} on={k % n === here} again={!all && k % n === here && k !== at} onPick={pick} />)}
        <i ref={frame} style={{ width: cell, height: cell, left: FIRST, ...(all && { transform: `translateX(${here * step}px)` }) }} />
      </div>
    </div>
  );
}

const Small = memo(function Small({ id, k, left, cell, on, again, onPick }: { id: string; k: number; left: number; cell: number; on: boolean; again: boolean; onPick: (k: number) => void }) {
  const a = album(id);
  const t = useTracks(a, false);
  const list = t?.status === 'ok' ? t.tracks : null;
  const ms = list ? lengthOf(list) : 0;
  // Its song is fetched when you point at it.
  const song = list && songOf(getState(), a, list).name;
  return (
    <button type="button" className={`flat deck-small${on ? ' on' : ''}${again ? ' again' : ''}`} style={{ left, width: cell }} aria-label={`${a.title}, ${a.artist}`} aria-current={on || undefined} title={`${a.title}, ${a.artist}`} data-song={song || undefined} data-of={song ? id : undefined} onClick={() => onPick(k)}>
      <Cover album={a} size={cell} slot="small" />
      <span>{ms > 0 ? fmtLength(ms) : list ? `${list.length} tracks` : ' '}</span>
    </button>
  );
});

const Slot = memo(function Slot({ art, bg, size, near, on, k, onOpen }: { art: Album; bg: string; size: number; near: boolean; on: boolean; k: number; onOpen: (k: number, id: string) => void }) {
  return (
    <div className="deck-slot" style={{ width: size, backgroundColor: near ? undefined : bg }} aria-hidden={!on || undefined} data-part={on ? 'cover' : undefined}>
      {near && <button type="button" className="flat" style={{ backgroundColor: bg }} tabIndex={on ? 0 : -1} aria-label={`${art.title}, ${art.artist}`} onClick={() => onOpen(k, art.id)}><Cover album={art} px={size} slot={on ? 'deck' : 'x'} /></button>}
    </div>
  );
});

/** What to hear of an album: the song your friend liked best, if you know what they gave it. Or else its first real one. */
function useSong(a: Album | null, load: boolean, s: State): { name: string; theirs: boolean } | null {
  const t = useTracks(a, load);
  return a && t?.status === 'ok' ? songOf(s, a, t.tracks) : null;
}
function songOf(s: State, a: Album, tracks: Track[]): { name: string; theirs: boolean } {
  const log = logsOf(s, friendOf(s.me)).find((l) => l.albumId === a.id && l.favTrack && !isHidden(s, l, s.me));
  const fav = log?.favTrack && findTrack(tracks, log.favTrack);
  if (fav) return { name: fav.name, theirs: true };
  const can = tracks.filter((x) => x.preview);
  const list = can.length ? can : tracks;
  return { name: (list.find((x) => x.ms > 90_000) ?? list[0]).name, theirs: false };
}

function Song({ a, name, whose, stacked, onPlay, toggle }: { a: Album; name: string; whose: string; stacked: boolean; onPlay: (on: boolean) => void; toggle: { current: () => void } }) {
  const pv = usePreview(a.id, name);
  const press = () => {
    onPlay(!pv.playing);
    togglePreview(a.id, name);
  };
  useEffect(() => {
    toggle.current = press;
    return () => { toggle.current = () => {}; };
  });
  if (pv.missing) return null;
  return (
    <button type="button" className="deck-song" aria-label={`${pv.playing ? 'Pause' : 'Play'} ${name}`} onClick={press}>
      <Glyph size={15} playing={pv.playing} loading={pv.loading} />{stacked ? <span><b className="ellipsis">{name}</b>{whose && <span className="soft">{whose}</span>}</span> : <><b className="ellipsis">{name}</b>{whose && <span className="soft">{whose}</span>}</>}
    </button>
  );
}

/** How far the song is, along the whole edge that Fiona walks on. */
function Along({ albumId, name }: { albumId: string; name: string }) {
  const pv = usePreview(albumId, name);
  return pv.on && <span className="progress" aria-hidden="true"><i style={{ transform: `scaleX(${pv.p.toFixed(3)})` }} /></span>;
}
