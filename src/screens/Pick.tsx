import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { album } from '../data/albums';
import { saveForDay, scheduledFor } from '../data/actions';
import { addDays, fmtDay, YEAR_END, YEAR_START } from '../data/dates';
import { deal, dealtAt, onward, stopAt } from '../data/deck';
import { lineWidth } from '../data/fit';
import { yearAndGenres } from '../data/genres';
import { useSize } from '../data/media';
import { findTrack, loadMany, loadTracks, useTracks, type Track } from '../data/music';
import { playPreview, stopPreview, togglePreview, usePreview, warm } from '../data/player';
import { friendOf, isHidden, logOn, logsOf, scheduledOn, sheetOpen, todayKey, useData, userName } from '../data/store';
import { toneVars } from '../data/tone';
import type { Album, State } from '../data/types';
import { used } from '../data/usage';
import { back, currentPath, go, replace } from '../router';
import { Cover } from '../components/Cover';
import { openAlbum, openArtist } from '../components/Log';
import { BackBar, Page } from '../components/Page';
import { Title } from '../components/Title';
import { Glyph, HowLong } from '../components/Tracks';
import { Bone, Empty, useStrip, Words } from '../components/ui';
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

/** Which album today: covers to flick through, and the one in the middle fills the page with its colour and plays. */
export function Pick() {
  const { ready } = useData();
  if (ready) return <Deck />;
  return <Page noTabs busy label="Loading your list" bar={<BackBar title="Pick" onBack={() => back('/later')} />}><div className="deck-wait"><Bone w={300} h={300} /></div></Page>;
}

function Deck() {
  const { state } = useData();
  const { bp, w, h } = useSize();
  const phone = bp === 'phone';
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
  const size = Math.round(Math.min(w - (phone ? 70 : 160), tall * (phone ? 0.42 : 0.43)));
  const step = size + (phone ? 7 : 8);
  // It goes round: after the last comes the first one again, so there's always one on either side.
  const n = ids.length;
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
    const last = (row.current?.children.length ?? 1) - 1;
    L.aim = Math.max(0, Math.min(last, L.aim + by));
    L.moving = true;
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
  useEffect(() => {
    let sum = 0;
    let last = 0;
    let quiet = 0;
    const onWheel = (e: WheelEvent) => {
      if (sheetOpen() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (e.timeStamp - last > 180) sum = 0;
      last = e.timeStamp;
      sum += e.deltaMode ? e.deltaY * 30 : e.deltaY;
      if (Math.abs(sum) < 50 || e.timeStamp < quiet) return;
      quiet = e.timeStamp + 240;
      move(Math.sign(sum));
      sum = 0;
    };
    const onKey = (e: KeyboardEvent) => {
      if (sheetOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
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
  }, [move]);

  // A few hundred of them, so not again for every other thing that changes. Only those nearby have their picture.
  const reach = phone ? 4 : Math.ceil(w / step / 2) + 3;
  const looks = ids.map((x) => album(x).cover.bg).join();
  const slots = useMemo(() => Array.from({ length: count }, (_, k) => {
    const x = album(ids[k % n]);
    return <Slot key={k} art={x} bg={x.cover.bg} size={size} near={Math.abs(k - at) <= reach} on={k === at} onOpen={open} k={k} />;
  }), [ids, looks, count, n, size, reach, at, open]);

  const box = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => setRoom(box.current?.clientHeight ?? 0), [w, h, size]);

  const bar = <BackBar title="Pick" onBack={() => back('/later')}>{some && <Words label="Which ones" value={only ? 'friend' : 'all'} onChange={(v) => setOnly(v === 'friend')} options={[{ id: 'all', text: 'All' }, { id: 'friend', text: `From ${userName(friend)}` }]} />}</BackBar>;
  if (!a) return <Page noTabs bar={bar}><Empty title="Nothing to pick from" top={phone ? 210 : 260}><button type="button" className="btn" onClick={addAlbums}>Find an album</button></Empty></Page>;

  const planned = scheduledFor(a.id);
  const day = freeDay(state, a.id);
  const save = () => {
    if (!day) return;
    saveForDay(a.id, day);
    if (day === todayKey()) (from === '/today' ? back : replace)('/today');
    else if (n > 1) move(1);
  };
  const foot = (planned || day) && (
    <button type="button" className="mainbar" style={toneVars(a.cover.bg)} disabled={!!planned} onClick={save}>
      {planned ? `Saved for ${fmtDay(planned)}` : day === todayKey() ? 'Listen today' : `Save for ${fmtDay(day!)}`}
    </button>
  );
  const note = theirs.get(a.id)?.note;
  const pad = phone ? 16 : bp === 'desktop' ? 28 : 24;
  // On a low window the song goes beside the artist. Along the bottom there's room for Fiona.
  const low = !phone && room < 290;
  const left = room - (phone ? (room < 230 ? 158 : 178) : low ? 146 : 190) - (note ? 28 : 0);
  const whose = song?.theirs ? `${userName(friend)}’s favourite` : '';
  const hear = song && <Song a={a} name={song.name} whose={whose} onPlay={setSound} toggle={toggle} />;
  // As many of its genres as there's room for.
  const about = yearAndGenres(a).split(', ');
  const px = phone ? 17 : 20;
  const taken = (phone ? 0 : 190) + (low && song ? Math.min(w * 0.4, lineWidth(song.name + whose, 18, 700) + 70) : 0);
  while (about.length > 1 && lineWidth(a.artist, px, 700) + lineWidth(`, ${about.join(', ')}`, px, 400) + taken > w - pad * 2) about.pop();

  return (
    <Page noTabs className="picks" bar={bar} foot={foot}>
      <div ref={row} className={`deck${phone ? '' : ' wide'}`} role="group" aria-label="Albums" onScroll={onScroll} style={{ height: size, gap: step - size, paddingInline: (w - size) / 2 }}>
        {slots}
      </div>
      <section ref={box} className="deck-block" aria-live="polite">
        <i ref={under} /><i ref={over} />
        <div ref={text} className="deck-text" style={{ ...toneVars(a.cover.bg), padding: phone ? '14px 16px 0' : `18px ${pad}px 0` }}>
          {room > 0 && <Title as="h2" text={a.title} w={w - pad * 2} h={left} max={phone ? 104 : 150} min={20} lh={0.95} track={-0.04} />}
          <div className="deck-by">
            {a.artist && <button type="button" className="flat artist" onClick={() => openArtist(a.artist)}><b className="ellipsis">{a.artist}</b></button>}
            <span className="ellipsis">{a.artist && about[0] ? ', ' : ''}{about.join(', ')}</span>
            {!phone && <HowLong album={a} />}
            {low && hear}
          </div>
          {phone && <HowLong album={a} />}
          {note && <p className="deck-note ellipsis"><b>{userName(friend)}</b> {note}</p>}
          {!low && hear}
          {song && <Along albumId={a.id} name={song.name} />}
        </div>
      </section>
    </Page>
  );
}

const Slot = memo(function Slot({ art, bg, size, near, on, k, onOpen }: { art: Album; bg: string; size: number; near: boolean; on: boolean; k: number; onOpen: (k: number, id: string) => void }) {
  return (
    <div className="deck-slot" style={{ width: size, backgroundColor: near ? undefined : bg }} aria-hidden={!on || undefined}>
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

function Song({ a, name, whose, onPlay, toggle }: { a: Album; name: string; whose: string; onPlay: (on: boolean) => void; toggle: { current: () => void } }) {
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
      <Glyph size={15} playing={pv.playing} loading={pv.loading} /><b className="ellipsis">{name}</b>{whose && <span className="soft">{whose}</span>}
    </button>
  );
}

/** How far the song is, along the whole edge that Fiona walks on. */
function Along({ albumId, name }: { albumId: string; name: string }) {
  const pv = usePreview(albumId, name);
  return pv.on && <span className="progress" aria-hidden="true"><i style={{ transform: `scaleX(${pv.p.toFixed(3)})` }} /></span>;
}
