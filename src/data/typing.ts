// "Is writing …": said every few seconds for as long as it's true, and forgotten when it stops.
import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { demo } from './demo';
import { friendOf, getState, NOBODY } from './store';

const EVERY = 3000;
const LASTS = 7000;
let said = 0;

export function sayTyping(on: boolean) {
  const me = getState().me;
  if (demo || !me || !navigator.onLine) return;
  const here = doc(db, 'typing', me);
  const now = Date.now();
  if (on && now - said > EVERY) {
    said = now;
    setDoc(here, { at: serverTimestamp() }).catch(() => {});
  } else if (!on && said) {
    said = 0;
    deleteDoc(here).catch(() => {});
  }
}

/** Is your friend writing to you right now? */
export function useTyping(me: string): boolean {
  const friend = friendOf(me);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (demo || friend === NOBODY) return;
    let timer = 0;
    let first = true;
    const stop = onSnapshot(doc(db, 'typing', friend), (d) => {
      window.clearTimeout(timer);
      const at = (d.data({ serverTimestamps: 'estimate' })?.at as Timestamp | undefined)?.toMillis() ?? 0;
      // What's there already can be left behind by an app that was closed in the middle of a word. After that it's as it happens, whatever
      // time it is here.
      const now = !!at && (!first || Math.abs(Date.now() - at) < 20_000);
      first = false;
      setOn(now);
      if (now) timer = window.setTimeout(() => setOn(false), LASTS);
    }, () => {});
    return () => {
      window.clearTimeout(timer);
      stop();
      setOn(false);
    };
  }, [friend]);
  return on;
}
