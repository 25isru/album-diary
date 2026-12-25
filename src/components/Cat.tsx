import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Living } from '../cat';
import { album, artUrl } from '../data/albums';
import { useCat } from '../data/cat';
import { usePlaying } from '../data/player';
import { getState, hasNoDay, todayKey, unreadCount, useStore } from '../data/store';
import { useRoute } from '../router';
import { openAlbum } from './Log';

/** The cat. It lives outside React, and this tells it what's going on. */
export function Cat() {
  const on = useCat();
  const [cat, setLiving] = useState<Living | null>(null);

  useEffect(() => {
    if (!on || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let living: Living | null = null;
    let gone = false;
    // After everything else.
    const timer = window.setTimeout(() => void import('../cat').then(({ letIn }) => {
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
      }, todayKey());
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
  // Before anything of the new page is on the screen, so the cat never goes with the old one.
  const first = useRef(route);
  useLayoutEffect(() => {
    if (first.current !== route) cat.paged();
    first.current = route;
  }, [cat, route]);
  return null;
}
