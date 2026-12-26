import { hasNoDay, pendingRecs } from './store';
import type { State } from './types';

// The albums to pick one from, in the order you flick through them: by chance, and another one every day. Within a day it
// stays as it was dealt, so nothing comes by twice before you've had them all, and what you saw a moment ago is one back.

let dealt = { day: '', who: '', order: [] as string[], at: '' };

/** What you could listen to: what's on your list without a day, and what your friend picked for you. */
export function toPick(s: State, today: string): string[] {
  const mine = s.later.filter((i) => i.userId === s.me);
  const recs = pendingRecs(s, s.me).filter((r) => !mine.some((i) => i.albumId === r.albumId));
  return [...mine.filter((i) => hasNoDay(i, today)).map((i) => i.albumId), ...recs.map((r) => r.albumId)];
}

/** Those in today's order. New ones end up anywhere among them. */
export function deal(s: State, today: string): string[] {
  const left = new Set(toPick(s, today));
  const same = dealt.day === today && dealt.who === s.me;
  const order = same ? dealt.order.filter((id) => left.delete(id)) : [];
  for (const id of left) order.splice(Math.floor(Math.random() * (order.length + 1)), 0, id);
  // The one you were at may have a day by now: then it's whatever came after it.
  let at = same ? dealt.at : '';
  if (!order.includes(at)) {
    const from = dealt.order.indexOf(at);
    at = [...dealt.order.slice(from + 1), ...dealt.order].find((id) => same && from >= 0 && order.includes(id)) ?? order[0] ?? '';
  }
  dealt = { day: today, who: s.me, order, at };
  return order;
}
export const dealtAt = () => dealt.at;
export const stopAt = (id: string) => { dealt.at = id; };

/** Opened again, it goes on with the next one. */
export function onward() {
  const { order, at } = dealt;
  if (at) dealt.at = order[(order.indexOf(at) + 1) % order.length];
}
