import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Dress, Living, Supper } from '../cat';
import { album, artUrl } from '../data/albums';
import { onFelt, useCat } from '../data/cat';
import { addDays, YEAR_START } from '../data/dates';
import { demo } from '../data/demo';
import { dinner } from '../data/dinner';
import { hoardOf, saw, unseen } from '../data/hoard';
import { usePlaying } from '../data/player';
import { forYou } from '../data/signs';
import { friendOf, getState, hasNoDay, isFresh, newTalk, sawSign, toast, todayKey, unreadCount, userName, useStore } from '../data/store';
import type { State } from '../data/types';
import { thingBy, wearing } from '../data/unlocks';
import { currentPath, go, useRoute } from '../router';
import { openAlbum } from './Log';

/** Where her bowl stands, and where she has a room to herself. */
const HOME = '/today';
const ROOM = '/fiona';
const atHers = (path: string) => path.startsWith(ROOM);
/** Where she isn't: her own page has her on it already, and in Messages she'd be on top of what's said. */
const away = (path: string) => atHers(path) || path === '/messages';
/** The last day this device was sure of what everyone had logged. */
let sure = '';
/** Her dinner, with the covers. `undefined` when this device may be behind: then she'd be hungry, or gone, for nothing. */
function supper(s: State, fresh: boolean, today: string): Supper | null | undefined {
  if (fresh) sure = today;
  if (sure !== today) return undefined;
  const me = s.users[s.me];
  const friend = s.users[friendOf(s.me)];
  const d = me && friend ? dinner(s.logs, me, friend, today) : null;
  const plate = (id: string | null) => {
    if (!id) return null;
    const a = album(id);
    return { id, src: a.art ? artUrl(a, 120) : '' };
  };
  return d && { ...d, bowl: [plate(d.bowl[0]), plate(d.bowl[1])] };
}

/** What she has on and what she plays with. `null`: the year hasn't begun, and she has what she always had. */
function dress(s: State, today: string): Dress | null {
  if (today < YEAR_START || !s.me) return null;
  const { got, today: joke } = hoardOf(s, today);
  return { on: wearing(got, s.settings, today).on, has: got.map((g) => g.id), fresh: unseen(got), joke: joke?.id ?? null };
}

/** The cat. It lives outside React, and this tells it what's going on. */
export function Cat() {
  const on = useCat();
  const [cat, setLiving] = useState<Living | null>(null);

  useEffect(() => {
    if (!on || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let living: Living | null = null;
    let gone = false;
    // After everything else, and once it's known how she's doing.
    let timer = window.setTimeout(() => void import('../cat').then(async ({ letIn }) => {
      for (let i = 0; i < 25 && !gone && !isFresh(); i++) await new Promise((r) => { timer = window.setTimeout(r, 100); });
      if (gone) return;
      living = letIn({
        open: openAlbum,
        showed: (id) => {
          saw(id);
          if (!atHers(currentPath())) toast(`Fiona got ${thingBy(id)!.a}`, { label: 'Show', run: () => go(ROOM) });
        },
        gave: sawSign,
        answer: () => go(`${ROOM}/signs`),
        gift: () => {
          const s = getState();
          const saved = s.later.filter((i) => i.userId === s.me && hasNoDay(i, todayKey()));
          if (!saved.length) return null;
          const a = album(saved[Math.floor(Math.random() * saved.length)].albumId);
          return { id: a.id, bg: a.cover.bg, src: a.art ? artUrl(a, 80) : '' };
        }
      }, todayKey(), currentPath() === HOME, supper(getState(), isFresh(), todayKey()), dress(getState(), todayKey()), away(currentPath()));
      setLiving(living);
    }), 1500);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      living?.leave();
      setLiving(null);
    };
  }, [on]);

  return cat && <Tells cat={cat} />;
}

function Tells({ cat }: { cat: Living }) {
  const { state, ui } = useStore();
  const route = useRoute();
  const playing = usePlaying();
  const mine = state.logs.filter((l) => l.userId === state.me).length;
  const likes = state.logs.filter((l) => l.userId !== state.me && l.likes.length).length;
  const unread = unreadCount(state, state.me) + newTalk(state, state.me).length;
  const today = todayKey();
  const was = useRef({ mine, likes, unread, today });

  useEffect(() => {
    const w = was.current;
    was.current = { mine, likes, unread, today };
    // Another day has other albums, and more than a couple at once is the app loading, not you.
    if (today !== w.today) return;
    if (mine === w.mine + 1) {
      const newest = getState().logs.filter((l) => l.userId === getState().me).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      cat.logged(newest.rating, newest.mood);
    } else if (likes === w.likes + 1) cat.heard('like');
    else if (unread === w.unread + 1) cat.heard('new');
  }, [cat, mine, likes, unread, today]);
  const said = ui.toast?.id;
  useEffect(() => {
    if (said) cat.heard('toast');
  }, [cat, said]);
  useEffect(() => cat.playing(playing), [cat, playing]);
  useEffect(() => {
    onFelt(cat.felt);
    return () => onFelt(null);
  }, [cat]);
  useEffect(() => cat.dated(today), [cat, today]);
  // Yours: how it felt to your friend may still be hidden from you.
  const heard = (d: string) => state.logs.find((l) => l.userId === state.me && l.date === d);
  const mood = (heard(today) ?? heard(addDays(today, -1)))?.mood;
  useEffect(() => cat.tuned(mood ?? []), [cat, mood]);
  const eats = supper(state, ui.fresh, today);
  const key = JSON.stringify(eats);
  const now = useRef(eats);
  now.current = eats;
  const told = useRef<string | undefined>('');
  useEffect(() => {
    // The first minutes of a day are the only ones that come after the day before.
    const t = new Date();
    if (told.current !== key) cat.dined(now.current, { midnight: !demo && t.getHours() === 0 && t.getMinutes() < 5, had: demo });
    told.current = key;
  }, [cat, key]);
  const wears = dress(state, today);
  const wearsKey = JSON.stringify(wears);
  const nowOn = useRef(wears);
  nowOn.current = wears;
  useEffect(() => cat.dressed(nowOn.current), [cat, wearsKey]);
  const sign = forYou(state)[0];
  useEffect(() => cat.carries(sign ? { id: sign.id, from: userName(sign.userId), text: sign.text } : null), [cat, sign?.id]);
  // Before anything of the new page is on the screen, so the cat never goes with the old one.
  const first = useRef(route);
  useLayoutEffect(() => {
    if (first.current !== route) {
      cat.inside(away(route.path));
      cat.paged(route.path === HOME);
    }
    first.current = route;
  }, [cat, route]);
  return null;
}
