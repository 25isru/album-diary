// Is the app in front of you, and are you there? On a computer, only while you're using it. Then nothing has to be
// pushed (push.ts), and what you have open counts as seen.
import { useEffect, type RefObject } from 'react';
import { byTouch } from './pointer';
import { isNews, saw, useData } from './store';
import type { Log } from './types';

const AWAY = 2 * 60_000;
const touch = byTouch();
let used = Date.now();
export const inFront = (): boolean => document.visibilityState === 'visible' && (touch || (document.hasFocus() && Date.now() - used < AWAY));

const told = new Set<() => void>();
const tell = () => told.forEach((f) => f());
const use = () => {
  const away = Date.now() - used > AWAY;
  used = Date.now();
  if (away) tell();
};
for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(e, use, { passive: true });
document.addEventListener('visibilitychange', tell);
window.addEventListener('focus', tell);
window.addEventListener('blur', tell);
/** Whenever it may have changed. */
export function onFront(f: () => void): () => void {
  told.add(f);
  return () => { told.delete(f); };
}

/** For a page about one log or album: what's under the bell about it isn't new to you any more, also what comes in while it's open. */
export function useSaw(id: string) {
  const { state, ready } = useData();
  useEffect(() => {
    if (!ready) return;
    const look = () => { if (inFront()) saw(id); };
    look();
    return onFront(look);
  }, [id, ready, state.logs, state.comments, state.recs]);
}

/** For a log of theirs on a page with other things: once it has been in front of you for a moment, it isn't new under the bell any more. */
export function useSeen(ref: RefObject<Element | null>, log: Log | undefined) {
  const { ready } = useData();
  const fresh = ready && !!log && isNews(log);
  const id = log?.id;
  useEffect(() => {
    const el = ref.current;
    if (!fresh || !id || !el) return;
    let timer = 0;
    let here = false;
    const look = () => {
      window.clearTimeout(timer);
      if (here && inFront()) timer = window.setTimeout(() => inFront() && saw(id, true), 700);
    };
    const eye = new IntersectionObserver((all) => {
      here = all[all.length - 1].isIntersecting;
      look();
    }, { threshold: 0.6 });
    eye.observe(el);
    const off = onFront(look);
    return () => {
      window.clearTimeout(timer);
      eye.disconnect();
      off();
    };
  }, [fresh, id]);
}
