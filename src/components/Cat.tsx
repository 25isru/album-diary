import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Living, Supper } from '../cat';
import { album, artUrl } from '../data/albums';
import { useCat } from '../data/cat';
import { dinner } from '../data/dinner';
import { usePlaying } from '../data/player';
import { friendOf, getState, hasNoDay, isFresh, todayKey, unreadCount, useStore } from '../data/store';
import type { State } from '../data/types';
import { currentPath, useRoute } from '../router';
import { openAlbum } from './Log';

/** Where her bowl stands. */
const HOME = '/today';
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
        gift: () => {
          const s = getState();
          const saved = s.later.filter((i) => i.userId === s.me && hasNoDay(i, todayKey()));
          if (!saved.length) return null;
          const a = album(saved[Math.floor(Math.random() * saved.length)].albumId);
          return { id: a.id, bg: a.cover.bg, src: a.art ? artUrl(a, 80) : '' };
        }
      }, todayKey(), currentPath() === HOME, supper(getState(), isFresh(), todayKey()));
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
  const unread = unreadCount(state, state.me);
  const was = useRef({ mine, likes, unread });

  useEffect(() => {
    const w = was.current;
    was.current = { mine, likes, unread };
    // More than a couple at once is the app loading, not you.
    if (mine === w.mine + 1) {
      const newest = getState().logs.filter((l) => l.userId === getState().me).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      cat.heard('log', newest.rating);
    } else if (likes === w.likes + 1) cat.heard('like');
    else if (unread === w.unread + 1) cat.heard('new');
  }, [cat, mine, likes, unread]);
  const said = ui.toast?.id;
  useEffect(() => {
    if (said) cat.heard('toast');
  }, [cat, said]);
  useEffect(() => cat.playing(playing), [cat, playing]);
  const today = todayKey();
  useEffect(() => cat.dated(today), [cat, today]);
  const eats = supper(state, ui.fresh, today);
  const key = JSON.stringify(eats);
  const now = useRef(eats);
  now.current = eats;
  const told = useRef<string | undefined>('');
  useEffect(() => {
    if (told.current !== key) cat.dined(now.current);
    told.current = key;
  }, [cat, key]);
  // Before anything of the new page is on the screen, so the cat never goes with the old one.
  const first = useRef(route);
  useLayoutEffect(() => {
    if (first.current !== route) cat.paged(route.path === HOME);
    first.current = route;
  }, [cat, route]);
  return null;
}
