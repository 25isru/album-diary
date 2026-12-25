import { album, onAlbumsChange } from './albums';
import { toStamp, YEAR_START } from './dates';
import { clock, demo } from './demo';
import { friendOf, getState, setSetting, todayKey, useData } from './store';
import type { State } from './types';
import { hoard, wearing, type Got, type Hoard } from './unlocks';

// Fiona's things as the app knows them now, worked out once for everything that wants to know.

let version = 0;
onAlbumsChange(() => version++);
let last: { logs: unknown; recs: unknown; me: string; friend: string; today: string; version: number; h: Hoard } | null = null;

export function hoardOf(s: State, today = todayKey()): Hoard {
  const friend = friendOf(s.me);
  if (last && last.logs === s.logs && last.recs === s.recs && last.me === s.me && last.friend === friend && last.today === today && last.version === version) return last.h;
  const h = hoard({ logs: s.logs, recs: s.recs, me: s.me, friend, today, album });
  last = { logs: s.logs, recs: s.recs, me: s.me, friend, today, version, h };
  return h;
}
export function useHoard() {
  const { state } = useData();
  const today = todayKey();
  const h = hoardOf(state, today);
  return { h, ...wearing(h.got, state.settings, today), today, born: today >= YEAR_START };
}

/** Puts something on her, or takes it off. What was said last counts, also if the other phone's clock is a little fast. */
export function dressIn(on: string[]) {
  const s = getState();
  const before = [...Object.values(s.settings).map((x) => x?.wear?.at ?? ''), hoardOf(s).got.at(-1)?.at ?? ''].sort().at(-1)!;
  let at = toStamp(clock());
  if (at <= before && before.slice(0, 10) <= at.slice(0, 10)) at = toStamp(new Date(new Date(before).getTime() + 1000));
  setSetting('wear', { on, at });
}

// What you've seen her get, on this device.

const HAD = 'rotation-cat-had';
/** In the demo that starts over every time, and goes back with the slider. */
let shown: Set<string> | null = null;
let ofDemo = demo;
function had(): Set<string> | null {
  if (shown && ofDemo === demo) return shown;
  ofDemo = demo;
  shown = null;
  if (demo) return null;
  try {
    const ids = JSON.parse(localStorage.getItem(HAD) ?? 'null');
    if (Array.isArray(ids)) shown = new Set(ids);
  } catch { /* as if it's the first time */ }
  return shown;
}
function keep(ids: Iterable<string>) {
  shown = new Set(ids);
  if (demo) return;
  try {
    localStorage.setItem(HAD, JSON.stringify([...shown]));
  } catch { /* she'll show it again */ }
}
/** What she has that you haven't seen yet, the oldest first. After a while away only the last of it: it's a cat, not a list. */
export function unseen(got: Got[]): string[] {
  const seen = had();
  const ids = got.map((g) => g.id);
  if (!seen) {
    // The first time here. What she already had is just what she has.
    const lately = Date.now() - 2 * 864e5;
    keep(demo ? ids : got.filter((g) => new Date(g.at).getTime() < lately).map((g) => g.id));
    return ids.filter((id) => !shown!.has(id));
  }
  const fresh = ids.filter((id) => !seen.has(id));
  if (demo && (fresh.length > 1 || seen.size > ids.length)) {
    // Dragged past it.
    keep(ids);
    return [];
  }
  if (fresh.length > 2) keep([...seen, ...fresh.slice(0, -1)]);
  return fresh.slice(-2);
}
export const saw = (id: string) => keep([...(had() ?? []), id]);
