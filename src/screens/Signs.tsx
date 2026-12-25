import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Desk } from '../cat/desk';
import { daysBetween, YEAR_START } from '../data/dates';
import { dinner } from '../data/dinner';
import { useHoard } from '../data/hoard';
import { useSize } from '../data/media';
import { forYou, LONGEST, onWall, signsLeft, untilSign } from '../data/signs';
import { friendJoined, friendName, friendOf, openSheet, sawSign, sendSign, takeDown, useData, userName } from '../data/store';
import type { Sign } from '../data/types';
import { back } from '../router';
import { BackBar, Page } from '../components/Page';

// Where you write to each other. Fiona holds the sign, you write on it, and she takes it to the other phone. Every one there
// has been is on the wall.

export const SIGN_RED = '#e5493a';

type Drawings = typeof import('../cat/desk');
let drawings: Drawings | null = null;
export function useDesk() {
  const [d, set] = useState(drawings);
  useEffect(() => {
    if (!d) void import('../cat/desk').then((m) => set((drawings = m)));
  }, [d]);
  return d;
}

export function Signs() {
  const { state } = useData();
  const { bp, w } = useSize();
  const { h, on, today, born } = useHoard();
  const d = useDesk();
  const wide = w >= 900;
  const me = state.users[state.me];
  const friendId = friendOf(state.me);
  const friend = state.users[friendId];
  const gone = !!(me && friend && dinner(state.logs, me, friend, today)?.gone);
  const left = signsLeft(state, h);
  const off = state.settings[friendId]?.cat === false;
  const has = left > 0 && !gone && !off && friendJoined();
  const day = born ? Math.min(364, daysBetween(YEAR_START, today)) : -1;

  const desk = useRef<Desk | null>(null);
  const [busy, setBusy] = useState(false);
  /** On its way, so not on the wall yet, and what she just hung there. */
  const [carried, setCarried] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const hangs = (id: string) => {
    setCarried(null);
    setFresh(id);
  };

  // One for you, while you're here.
  const waiting = forYou(state)[0];
  const showing = useRef<string | null>(null);
  useEffect(() => {
    if (!d || !waiting || busy || showing.current === waiting.id || !desk.current) return;
    const { id, userId, text } = waiting;
    showing.current = id;
    setCarried(id);
    desk.current.brings(userName(userId), text, () => sawSign(id), () => hangs(id));
  }, [d, waiting, busy]);

  const give = (text: string) => {
    const id = sendSign(text);
    setCarried(id);
    desk.current?.gives(text, () => hangs(id));
  };
  const wall = onWall(state).filter((x) => x.id !== carried && (x.seen || x.userId === state.me || !!fresh && x.id === fresh));
  const wait = gone ? 'Fiona ran away' : off ? `${friendName()} has Fiona turned off` : `${untilSign(h)} more ${untilSign(h) === 1 ? 'dinner' : 'dinners'}`;

  const stage = <Stage d={d} desk={desk} now={{ day, on, has, gone }} busy={busy} onBusy={setBusy} onGive={give} wait={wait} base={bp === 'phone' ? Math.min(2.7, w / 144) : 2.9} />;
  return (
    <Page noTabs color={SIGN_RED} className="signs" bar={<BackBar title={friendJoined() ? `To ${friendName()}` : 'Signs'} onBack={() => back('/fiona')}><span className="her-age">{left ? `${left} ${left === 1 ? 'sign' : 'signs'} left` : 'No signs left'}</span></BackBar>} foot={wide ? undefined : stage}>
      {wide ? <div className="signs-wide"><div className="signs-side">{stage}</div><Wall d={d} signs={wall} fresh={fresh} cols={Math.max(2, Math.min(6, Math.floor((w - 440) / 200)))} /></div>
        : <Wall d={d} signs={wall} fresh={fresh} cols={bp === 'phone' ? 2 : 3} />}
    </Page>
  );
}

/** Until there's a sign to write on, where she holds it. */
const HIDDEN = { display: 'none' };

function Stage({ d, desk, now, busy, onBusy, onGive, wait, base }: {
  d: Drawings | null; desk: { current: Desk | null }; now: { day: number; on: string[]; has: boolean; gone: boolean }; busy: boolean; onBusy: (yes: boolean) => void; onGive: (text: string) => void; wait: string; base: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { w, h } = useSize();
  const key = JSON.stringify(now);
  const has = now.has || busy;
  useLayoutEffect(() => {
    const el = host.current;
    if (!d || !el || !input.current) return;
    // Up to the bar. In a frame that ends where the keyboard starts.
    const all = el.closest<HTMLElement>('.frame, .signs-side') ?? document.documentElement;
    const foot = el.nextElementSibling as HTMLElement;
    const bar = all.matches('.signs-side') ? 0 : document.querySelector<HTMLElement>('.signs ~ .bar, .frame > .bar')?.offsetHeight ?? 0;
    const it = new d.Desk(el, input.current, base, () => all.clientHeight - bar - foot.offsetHeight, onBusy);
    desk.current = it;
    return () => {
      it.leave();
      desk.current = null;
    };
  }, [d, base]);
  useLayoutEffect(() => desk.current?.set(now), [d, base, key]);
  useEffect(() => desk.current?.sized(), [w, h]);
  // With real keys you can start right away.
  useEffect(() => {
    if (d && now.has && window.matchMedia('(hover: hover) and (pointer: fine)').matches) window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
  }, [d]);

  const give = () => {
    const el = input.current!;
    const text = el.value.trim();
    if (busy || !now.has) return;
    // Nothing on it yet.
    if (!text) return el.focus();
    el.value = '';
    el.blur();
    onGive(text);
  };
  return (
    <div className="desk action-bar" data-still="">
      <div ref={host} className="desk-room">
        <input ref={input} type="text" style={HIDDEN} maxLength={LONGEST} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" aria-label="Write on the sign" disabled={!now.has}
          onInput={() => desk.current?.show()} onSelect={() => desk.current?.show()} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) give(); }} />
      </div>
      {has ? <button type="button" className="mainbar" disabled={busy} onClick={give}>Give to Fiona</button> : <p className="mainbar">{wait}</p>}
    </div>
  );
}

/** All of them, the latest first, in as many columns as there's room for. */
function Wall({ d, signs, fresh, cols }: { d: Drawings | null; signs: Sign[]; fresh: string | null; cols: number }) {
  const wall = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(0);
  const { w } = useSize();
  useLayoutEffect(() => setWide(Math.floor((wall.current!.clientWidth - 24 - (cols - 1) * 8) / cols)), [w, cols]);
  // By how many there were before it: a new one only moves what's under it, and nothing goes to another column.
  const all = useMemo(() => signs.map((s, i) => ({ s, n: signs.length - 1 - i })), [signs]);
  return (
    <div ref={wall} className="signs-wall">
      {d && wide > 0 && Array.from({ length: cols }, (_, c) => (
        <div key={c} style={{ width: wide }}>
          {all.filter(({ n }) => n % cols === c).map(({ s, n }) => <Hung key={s.id} d={d} s={s} n={n} wide={wide} fresh={s.id === fresh} />)}
        </div>
      ))}
    </div>
  );
}
function Hung({ d, s, n, wide, fresh }: { d: Drawings; s: Sign; n: number; wide: number; fresh: boolean }) {
  const { state } = useData();
  const ref = useRef<HTMLCanvasElement>(null);
  const mine = s.userId === state.me;
  useLayoutEffect(() => d.pinned(ref.current!, wide, s.text, mine, n), [d, wide, s.text, mine, n]);
  const sign = <canvas ref={ref} aria-hidden="true" />;
  const cls = `hung${fresh ? ' fresh' : ''}`;
  return mine
    ? <button type="button" className={cls} aria-label={`You: ${s.text}`} onClick={() => openSheet({ kind: 'ask', title: 'Take it down?', yes: 'Take it down', no: 'Keep it', danger: true, onYes: () => takeDown(s.id) })}>{sign}</button>
    : <div className={cls} role="img" aria-label={`${userName(s.userId)}: ${s.text}`}>{sign}</div>;
}
