import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent, type ReactNode } from 'react';
import { dayAt, dayNumber, demo, demoDay, LAST_DAY, setDemo } from '../data/demo';
import { fmtLong, fmtShort, fmtTiny } from '../data/dates';
import { toggleTalk } from '../data/draft';
import { usePanel } from '../data/inPanel';
import { deviceName, useBreakpoint, useCanDock, useDocked } from '../data/media';
import { account, demoAs, dismissToast, friendOf, holdToast, initialOf, moveDemo, newTalk, openInbox, openSheet, unreadCount, useData, useStore, userName } from '../data/store';
import { forYou } from '../data/signs';
import { TAB_GROUPS, useRoute } from '../router';
import { Icon, type IconName } from './Icon';

// ---------------------------------------------------------------------------
// Ratings
// ---------------------------------------------------------------------------

const FULL = '12,2 14.9,8.6 22,9.3 16.7,14 18.2,21 12,17.4 5.8,21 7.3,14 2,9.3 9.1,8.6';
const HALF = '12,2 12,17.4 5.8,21 7.3,14 2,9.3 9.1,8.6';

/** 3.5 → "3½", 0.5 → "½". */
export const say = (r: number): string => `${Math.floor(r) || (r % 1 ? '' : 0)}${r % 1 ? '½' : ''}`;

/** `part`: 1, 0.5 or 0 of it. Less than nothing is only its outline, still to be filled in. */
export function Star({ part, size }: { part: number; size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {part < 0 ? <polygon points={FULL} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" /> : <polygon points={FULL} fill="currentColor" fillOpacity={part >= 1 ? 1 : 0.24} />}
      {part === 0.5 && <polygon points={HALF} fill="currentColor" />}
    </svg>
  );
}
const part = (r: number, i: number) => (r >= i ? 1 : r >= i - 0.5 ? 0.5 : 0);

export function Stars({ rating, size, gap = 2 }: { rating: number; size: number; gap?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${say(rating)} out of 5`} style={{ gap }}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} part={part(rating, i)} size={size} />)}
    </span>
  );
}

/** Five stars to rate with: the left half of a star is a half. Tapping the rating you already have clears it. */
export function StarInput({ value, onChange, size, className = '', label = 'Rating in half stars' }: {
  value: number; onChange: (v: number) => void; size: number; className?: string; label?: string;
}) {
  const [bump, setBump] = useState<{ i: number; n: number } | null>(null);
  // Pointing at a star with a mouse shows what a click gives.
  const [over, setOver] = useState(0);
  const set = (v: number) => {
    setOver(0);
    if (v === value) {
      onChange(0);
      setBump(null);
      return;
    }
    onChange(v);
    setBump((b) => ({ i: Math.ceil(v), n: (b?.n ?? 0) + 1 }));
  };
  const half = (v: number, side: string) => (
    <button type="button" className={`half ${side}`} aria-label={`${say(v)} star${v > 1 ? 's' : ''}`} aria-pressed={value === v} onClick={() => set(v)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(v)} />
  );
  return (
    <div className={`stars star-input ${className}`} role="group" aria-label={label} onPointerLeave={() => setOver(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`star${over ? ' over' : ''}`} style={{ width: size, height: size }}>
          <span key={bump?.i === i ? bump.n : 0} className={bump?.i === i ? 'pop' : undefined}><Star part={part(over || value, i)} size={size} /></span>
          {half(i - 0.5, 'l')}
          {half(i, 'r')}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small controls
// ---------------------------------------------------------------------------

export function Avatar({ size = 28 }: { size?: number }) {
  const { state } = useData();
  return <span className="avatar" aria-hidden="true" style={{ width: size, height: size }}>{initialOf(state.me)}</span>;
}

export function IconButton({ icon, label, size = 24, stroke = 2, filled, className = '', ...rest }: {
  icon: IconName; label: string; size?: number; stroke?: number; filled?: boolean; className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'>) {
  return <button type="button" className={`ib ${className}`} aria-label={label} title={label} {...rest}><Icon name={icon} size={size} stroke={stroke} filled={filled} /></button>;
}

const inboxLabel = (n: number) => (n ? `Notifications, ${n} new` : 'Notifications');

export function BellButton() {
  const { state } = useData();
  const n = unreadCount(state, state.me);
  return (
    <button type="button" className="ib" data-bell="" aria-label={inboxLabel(n)} onClick={openInbox}>
      <Icon name="bell" />
      {n > 0 && <i className="dot" aria-hidden="true" />}
    </button>
  );
}

const talkLabel = (n: number) => (n ? `Messages, ${n} new` : 'Messages');

/** Opens Messages, or closes them where they're beside the page. */
export function TalkButton() {
  const { state } = useData();
  const n = newTalk(state, state.me).length;
  const docked = useDocked();
  return (
    <button type="button" className="ib" aria-label={talkLabel(n)} aria-expanded={docked || undefined} title={useCanDock() ? 'Messages (M)' : undefined} onClick={toggleTalk}>
      <Icon name="chat" />
      {n > 0 && <i className="dot" aria-hidden="true" />}
    </button>
  );
}

/** To her own page. */
export function FionaButton() {
  const { path } = useRoute();
  const { state } = useData();
  const sign = forYou(state).length > 0;
  return <a href="#/fiona" className="ib" aria-label={sign ? 'Fiona, a new sign' : 'Fiona'} aria-current={path.startsWith('/fiona') ? 'page' : undefined}><Icon name="cat" />{sign && <i className="dot" aria-hidden="true" />}</a>;
}

export function MeButton() {
  return <a href="#/settings" className="ib" aria-label="Settings"><Avatar /></a>;
}

/** A few words to choose from, the chosen one bright: You or your friend, Both, and so on. */
export function Words<T extends string>({ options, value, onChange, label, className = '' }: {
  options: { id: T; text: string }[]; value: T; onChange: (v: T) => void; label: string; className?: string;
}) {
  return (
    <div className={`words ${className}`} role="group" aria-label={label}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.text}</button>)}
    </div>
  );
}

/** Narrows a list down. Off, it opens its choices; on, it says what's chosen and tapping it takes it off. */
/** `gives`: the one that gets shorter when they don't all fit. */
export function Chip({ text, on, gives, onOpen, onClear }: { text: ReactNode; on: boolean; gives?: boolean; onOpen: (e: ReactMouseEvent<HTMLButtonElement>) => void; onClear: () => void }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}${on && gives ? ' gives' : ''}`} title={on ? 'Remove' : undefined} onClick={(e) => (on ? onClear() : onOpen(e))}>
      <span className="ellipsis">{text}</span><Icon name={on ? 'x' : 'down'} size={14} stroke={2.5} />
    </button>
  );
}

export function Switch({ on, onChange, label, busy, disabled }: { on: boolean; onChange: () => void; label: string; busy?: boolean; disabled?: boolean }) {
  return <button type="button" role="switch" className="sw" aria-label={label} aria-checked={on} aria-busy={busy || undefined} disabled={disabled} onClick={onChange}><i /></button>;
}

/** Where a menu opens: under the button. */
export const under = (e: ReactMouseEvent<HTMLElement>, right = false, width = 280) => {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: right ? r.right - width : r.left, y: r.bottom + 6 };
};

// ---------------------------------------------------------------------------
// Getting around
// ---------------------------------------------------------------------------

export const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/today', label: 'Today', icon: 'today' },
  { path: '/feed', label: 'Feed', icon: 'feed' },
  { path: '/library', label: 'Library', icon: 'library' },
  { path: '/later', label: 'Listen later', icon: 'mark' }
];
/** Icons that fill in while their tab is open. The others are lines either way. */
export const fills = (icon: IconName, on: boolean) => on && (icon === 'library' || icon === 'mark');

/** The tab a path is in, and where that tab was left (the library remembers whether it showed albums or stats). */
export function useTab() {
  const { path } = useRoute();
  const last = useRef('/library');
  if (TAB_GROUPS['/library'].includes(path)) last.current = path;
  return {
    is: (tab: string) => (TAB_GROUPS[tab] ?? [tab]).includes(path),
    to: (tab: string) => (tab === '/library' ? last.current : tab)
  };
}

/** Tapping the tab you're on takes you back to the top. */
export function onTabClick(e: { preventDefault: () => void }, on: boolean) {
  if (!on) return;
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function TabBar() {
  const tab = useTab();
  const link = (t: (typeof TABS)[number]) => {
    const on = tab.is(t.path);
    return (
      <a key={t.path} href={`#${tab.to(t.path)}`} className="tab" aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on)}>
        <Icon name={t.icon} filled={fills(t.icon, on)} stroke={on && t.icon === 'library' ? 0.7 : 1.9} />
        {t.label}
      </a>
    );
  };
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.slice(0, 2).map(link)}
      <button type="button" className="tab" aria-label="Log an album" onClick={() => openSheet({ kind: 'log' })}>
        <span className="tab-log"><Icon name="plus" size={25} stroke={2.5} /></span>
      </button>
      {TABS.slice(2).map(link)}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/** What's going on for as long as it lasts: no connection, or the demo. */
export function Strip() {
  const { ui } = useStore();
  if (demo) return <DemoStrip />;
  return ui.offline ? <div className="strip" role="status"><span>{`Offline. What’s new is kept on this ${deviceName()}.`}</span></div> : null;
}
/** Moves the demo through the year, a day at a time or all the way, and shows it as either of you. */
function DemoStrip() {
  const phone = useBreakpoint() === 'phone';
  const { state, ready } = useData();
  const [n, setN] = useState(() => dayNumber(demoDay()));
  const drawn = useRef({ at: 0, timer: 0 });
  // The date is under your finger at once. The app behind it follows as fast as it can.
  const to = (next: number) => {
    const day = Math.max(0, Math.min(LAST_DAY, next));
    setN(day);
    const d = drawn.current;
    window.clearTimeout(d.timer);
    const move = () => {
      moveDemo(dayAt(day));
      d.at = performance.now();
    };
    d.timer = window.setTimeout(move, Math.max(0, 110 - (performance.now() - d.at)));
  };
  const key = dayAt(n);
  return (
    <div className="strip demo" role="group" aria-label="Demo">
      {!phone && <b>Demo</b>}
      {ready && (
        <span className="demo-who" role="group" aria-label="Who you are">
          {[account(), friendOf(account())].map((u) => (
            <button key={u} type="button" className="ib" aria-pressed={u === state.me} aria-label={`As ${userName(u)}`} onClick={() => demoAs(u)}>{phone ? <i>{initialOf(u)}</i> : userName(u)}</button>
          ))}
        </span>
      )}
      <span className="demo-day">
        <button type="button" className="ib" aria-label="The day before" disabled={!n} onClick={() => to(n - 1)}><Icon name="left" size={20} stroke={2.4} /></button>
        <span>{phone ? fmtTiny(key) : fmtShort(key)}</span>
        <button type="button" className="ib" aria-label="The next day" disabled={n === LAST_DAY} onClick={() => to(n + 1)}><Icon name="right" size={20} stroke={2.4} /></button>
      </span>
      <input type="range" min={0} max={LAST_DAY} value={n} aria-label="Day of the year" aria-valuetext={fmtLong(key)} style={{ '--at': n / LAST_DAY } as CSSProperties} onChange={(e) => to(Number(e.target.value))} />
      {phone ? <button type="button" className="ib" aria-label="Turn off the demo" onClick={() => setDemo(false)}><Icon name="x" size={20} stroke={2.4} /></button> : <button type="button" onClick={() => setDemo(false)}>Turn off</button>}
    </div>
  );
}
/** Is there one along the bottom of this? It's the window's, so not in a panel. */
export function useStrip(): boolean {
  const { ui } = useStore();
  const panel = usePanel();
  return !panel && (demo || ui.offline);
}

/** Swipe it away: to either side, or to where it came from, down or `up`. `hold`: not while you have it in your hand. */
export function useAway(away: () => void, hold: (on?: boolean) => void, up = false) {
  const drag = useRef<{ x: number; y: number; at: number; on: boolean } | null>(null);
  const way = up ? -1 : 1;
  const offset = (e: PointerEvent) => {
    const dx = e.clientX - drag.current!.x;
    const dy = (e.clientY - drag.current!.y) * way;
    // One direction at a time; the wrong way it only gives a little.
    return Math.abs(dx) > Math.abs(dy) ? { x: dx, y: 0 } : { x: 0, y: dy > 0 ? dy : dy / 5 };
  };
  const end = (e: PointerEvent) => {
    const d = drag.current;
    const el = e.currentTarget as HTMLElement;
    if (!d?.on) {
      drag.current = null;
      return;
    }
    const o = offset(e);
    drag.current = null;
    delete el.dataset.drag;
    const far = Math.max(Math.abs(o.x), o.y);
    if (e.type === 'pointerup' && (far > 56 || (far > 16 && far / Math.max(1, performance.now() - d.at) > 0.4))) {
      el.style.translate = o.x ? `${Math.sign(o.x) * window.innerWidth}px 0` : `0 ${160 * way}px`;
      el.style.opacity = '0';
      away();
      return;
    }
    el.style.translate = el.style.opacity = '';
    hold(false);
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button === 0 && !(e.currentTarget as HTMLElement).classList.contains('leaving')) drag.current = { x: e.clientX, y: e.clientY, at: performance.now(), on: false };
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const el = e.currentTarget as HTMLElement;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return; // still a tap on what's in it
        d.on = true;
        el.setPointerCapture(e.pointerId);
        el.dataset.drag = '';
        hold();
      }
      const o = offset(e);
      el.style.translate = `${o.x}px ${o.y * way}px`;
      el.style.opacity = String(Math.max(0.3, 1 - Math.max(Math.abs(o.x) / 280, o.y / 140)));
    },
    onPointerUp: end,
    onPointerCancel: end
  };
}

/** A message at the bottom. Swipe it down or to either side to put it away. What your friend says comes by in News.tsx. */
export function Toast({ dark }: { dark: boolean }) {
  const { ui } = useStore();
  const t = ui.toast;
  const swipe = useAway(() => t && dismissToast(t.id), holdToast);
  if (!t) return null;
  return (
    <div key={t.id} className={`toast${dark ? ' dark' : ''}${t.leaving ? ' leaving' : ''}`} role="status" {...swipe}>
      <span className="ellipsis">{t.text}</span>
      {t.action && <button type="button" onClick={() => { dismissToast(t.id); t.action!.run(); }}>{t.action.label}</button>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Nothing here, and not here yet
// ---------------------------------------------------------------------------

/** Holds the place of something that's loading. */
export function Bone({ w = '100%', h = 14, on = false, style }: { w?: number | string; h?: number | string; on?: boolean; style?: CSSProperties }) {
  return <span className={`bone${on ? ' on' : ''}`} aria-hidden="true" style={{ width: w, height: h, ...style }} />;
}

export function BoneRow({ w = 150, cover = 56 }: { w?: number; cover?: number }) {
  return (
    <div className="row" aria-hidden="true">
      <Bone w={cover} h={cover} />
      <span className="bone-lines"><Bone w={w} h={15} /><Bone w={w * 0.6} h={12} /></span>
    </div>
  );
}

export function Empty({ title, children, top = 150 }: { title: ReactNode; children?: ReactNode; top?: number }) {
  return <div className="empty" style={{ paddingTop: top }}><h2>{title}</h2>{children}</div>;
}

/** True once, a moment after something first shows: for looking after things that needn't hold up the first frame. */
export function useLater(ms: number): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
  return on;
}
