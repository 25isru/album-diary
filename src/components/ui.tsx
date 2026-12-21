import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { isDesktop } from '../data/media';
import { closeSheet, dismissToast, unreadCount, useStore, openSheet } from '../data/store';
import { USERS } from '../data/seed';
import type { UserId } from '../data/types';
import { useRoute } from '../router';
import { Icon, type IconName } from './Icon';

const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z';

function StarShape({ size, fill }: { size: number; fill: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} fill={fill} />
    </svg>
  );
}

const portion = (r: number, i: number) => (r >= i ? '100%' : r >= i - 0.5 ? '50%' : '0%');

export function Stars({ rating, size = 18, color = '#FFB547' }: { rating: number; size?: number; color?: string }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="star" style={{ width: size, height: size }}>
          <StarShape size={size} fill="rgba(255,255,255,0.22)" />
          <span className="fill" style={{ width: portion(rating, i) }}>
            <StarShape size={size} fill={color} />
          </span>
        </span>
      ))}
    </span>
  );
}

/** Compact rating for lists: one star and the number. `hidden` shows ?.? until revealed. */
export function RatingTag({ rating, color = '#FFB547', hidden = false }: { rating: number; color?: string; hidden?: boolean }) {
  return (
    <span className={`rating-tag${hidden ? ' hidden' : ''}`} role="img" aria-label={hidden ? 'Rating hidden' : `${rating} out of 5 stars`}>
      <StarShape size={14} fill={hidden ? 'rgba(255,255,255,0.3)' : color} />
      <span aria-hidden="true">{hidden ? '?.?' : rating.toFixed(1)}</span>
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  // The star you just set gives a little bounce.
  const [bump, setBump] = useState<{ i: number; n: number } | null>(null);
  const set = (v: number) => {
    onChange(v);
    setBump((b) => ({ i: Math.ceil(v), n: (b?.n ?? 0) + 1 }));
  };
  return (
    <div className="stars star-input" role="group" aria-label="Rating in half stars" style={{ gap: 4 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="star">
          <span key={bump?.i === i ? bump.n : 0} className={`star-art${bump?.i === i ? ' pop' : ''}`}>
            <StarShape size={44} fill="rgba(255,255,255,0.16)" />
            <span className="fill" style={{ width: portion(value, i) }}>
              <StarShape size={44} fill="#FFB547" />
            </span>
          </span>
          <button type="button" className="half l" aria-label={`${i - 0.5} stars`} aria-pressed={value === i - 0.5} onClick={() => set(i - 0.5)} />
          <button type="button" className="half r" aria-label={`${i} star${i > 1 ? 's' : ''}`} aria-pressed={value === i} onClick={() => set(i)} />
        </span>
      ))}
    </div>
  );
}

export function Avatar({ user, me, size = 32 }: { user: UserId; me: UserId; size?: number }) {
  const mine = user === me;
  const c = mine ? '#FFB547' : '#7DA6FF';
  return (
    <span aria-hidden="true" style={{
      width: size, height: size, flex: 'none', borderRadius: size / 2, background: mine ? '#33260F' : '#16213A', color: c,
      boxShadow: `0 0 0 2px ${c}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700
    }}>
      {USERS[user].initial}
    </span>
  );
}

export function BellButton() {
  const { state } = useStore();
  const n = unreadCount(state, state.me);
  return (
    <button type="button" className="icon-btn hdr-bell" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}
      onClick={() => openSheet({ kind: 'notifications', since: state.lastSeen[state.me] })}>
      <Icon name="bell" size={22} />
      {n > 0 && <span className="badge" aria-hidden="true">{n}</span>}
    </button>
  );
}

export const TABS: { path: string; label: string; short: string; icon: IconName }[] = [
  { path: '/today', label: 'Today', short: 'Today', icon: 'today' },
  { path: '/feed', label: 'Feed', short: 'Feed', icon: 'feed' },
  { path: '/later', label: 'Listen later', short: 'Later', icon: 'later' },
  { path: '/stats', label: 'Stats', short: 'Stats', icon: 'stats' }
];

/** Tapping the tab you're on takes you back to the top. */
export function onTabClick(e: { preventDefault: () => void }, on: boolean) {
  if (!on) return;
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function TabBar() {
  const { path } = useRoute();
  const active = TABS.findIndex((t) => t.path === path);
  return (
    <>
    <div className="dock-fade" aria-hidden="true" />
    <div className="dock">
      <nav className="tabbar" aria-label="Main">
        {active >= 0 && <span className="tab-pill" aria-hidden="true" style={{ '--i': active } as CSSProperties} />}
        {TABS.map((t) => {
          const on = path === t.path;
          return (
            <a key={t.path} href={`#${t.path}`} className="tab" aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on)}>
              <span className="ind"><Icon name={t.icon} size={22} filled={on && t.icon === 'later'} /></span>
              {t.label}
            </a>
          );
        })}
      </nav>
      <button type="button" className="dock-log" aria-label="Log an album" onClick={() => openSheet({ kind: 'log' })}>
        <Icon name="plus" size={26} stroke={2.2} />
      </button>
    </div>
    </>
  );
}

/** True while a sheet plays its closing animation. */
export const SheetLeaving = createContext(false);

type SheetSize = 'normal' | 'medium' | 'tall' | 'wide';

/**
 * Bottom sheet on phones and tablets, centred dialog on desktop.
 * Close it with the X, Escape, the scrim, by dragging the handle down (mouse or touch),
 * or on touch screens by swiping down anywhere once the content is scrolled to the top.
 */
export function Sheet({ label, children, size = 'normal', tint, bare = false }: { label: string; children: ReactNode; size?: SheetSize; tint?: string; bare?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const drag = useRef<{ t: number; dy: number } | null>(null);
  const leaving = useContext(SheetLeaving);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    document.documentElement.classList.add('locked');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSheet();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('locked');
      prev?.focus?.({ preventScroll: true });
    };
  }, []);

  // --- dragging, shared by the handle and touch swipes ---
  const begin = () => {
    drag.current = { t: performance.now(), dy: 0 };
    ref.current?.classList.add('dragging');
    ref.current?.classList.remove('settle');
  };
  const moveTo = (raw: number) => {
    const d = drag.current;
    if (!d || !ref.current) return;
    d.dy = raw > 0 ? raw : raw / 6;
    ref.current.style.transform = `translateY(${d.dy}px)`;
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0.2, 1 - Math.max(0, d.dy) / 500));
  };
  const finish = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !ref.current) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    ref.current.classList.remove('dragging');
    if (d.dy > 110 || (v > 0.6 && d.dy > 24)) {
      closeSheet();
      return;
    }
    ref.current.classList.add('settle');
    ref.current.style.transform = '';
    if (scrim.current) scrim.current.style.opacity = '';
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Popup scrollbars show while scrolling, then fade.
  const fade = useRef(0);
  const onScroll = (e: { target: EventTarget }) => {
    const el = e.target as HTMLElement;
    el.classList.add('scrolling');
    window.clearTimeout(fade.current);
    fade.current = window.setTimeout(() => el.classList.remove('scrolling'), 900);
  };

  // Handle: works with a mouse, a pen or a finger.
  const startY = useRef(0);
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    startY.current = e.clientY;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // pointer already gone
    }
    begin();
  };
  const onMove = (e: PointerEvent) => {
    if (drag.current) moveTo(e.clientY - startY.current);
  };
  const onUp = () => finish();

  // Swipe down anywhere on the sheet (touch only), once whatever is under the finger is
  // scrolled to the top. Swiping up still scrolls the content as usual.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let t: { y: number; on: boolean } | null = null;
    const start = (e: TouchEvent) => {
      t = null;
      if (e.touches.length !== 1 || isDesktop()) return;
      const target = e.target as HTMLElement;
      if (target.closest('.sheet-handle, input, textarea, select, [data-no-swipe]')) return;
      for (let n: HTMLElement | null = target; n && n !== el; n = n.parentElement) {
        if (n.scrollTop > 0) return;
      }
      t = { y: e.touches[0].clientY, on: false };
    };
    const move = (e: TouchEvent) => {
      if (!t) return;
      const y = e.touches[0].clientY;
      if (!t.on) {
        const dy = y - t.y;
        if (dy < -4) {
          t = null; // scrolling the content up
          return;
        }
        if (dy < 10) return;
        t.on = true;
        t.y = y;
        begin();
      }
      e.preventDefault();
      moveTo(y - t.y);
    };
    const end = () => {
      if (t?.on) finishRef.current();
      t = null;
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, []);

  return (
    <>
      <div ref={scrim} className={`scrim${leaving ? ' leaving' : ''}`} onClick={closeSheet} />
      <div className="sheet-wrap">
        <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={`sheet ${size}${leaving ? ' leaving' : ''}`} onScrollCapture={onScroll}>
          <div className="sheet-handle" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <span className="grabber" aria-hidden="true" />
          </div>
          {tint && <div className="sheet-tint" style={{ background: `radial-gradient(90% 42% at 25% 0%, ${tint}, rgba(0,0,0,0) 72%)` }} />}
          <button type="button" className="icon-btn quiet sheet-close" aria-label="Close" onClick={closeSheet}>
            <Icon name="close" size={18} stroke={2} />
          </button>
          {bare ? <div className="sheet-body">{children}</div> : <div className="sheet-scroll">{children}</div>}
        </section>
      </div>
    </>
  );
}

export function Toast() {
  const { ui } = useStore();
  const t = ui.toast;
  if (!t) return null;
  return (
    <div key={t.id} className={`toast${t.undo ? ' has-undo' : ''}${t.leaving ? ' leaving' : ''}`} role="status">
      <Icon name="check" size={18} stroke={2.2} style={{ color: '#9CE37D' }} />
      <span className="ellipsis">{t.text}</span>
      {t.undo && (
        <button type="button" className="toast-undo" onClick={() => { t.undo?.(); dismissToast(t.id); }}>Undo</button>
      )}
    </div>
  );
}

export function Sk({ w = '100%', h = 14, r, style }: { w?: number | string; h?: number; r?: number; style?: CSSProperties }) {
  return <div className="sk" style={{ width: w, height: h, borderRadius: r ?? Math.min(h / 2, 12), flex: 'none', ...style }} />;
}

export function SkRow({ cover = 48, lines = ['65%', '40%'] }: { cover?: number; lines?: string[] }) {
  return (
    <div className="row" aria-hidden="true" style={{ pointerEvents: 'none' }}>
      <Sk w={cover} h={cover} r={8} />
      <div className="grow stack-8">
        <Sk w={lines[0]} h={14} />
        <Sk w={lines[1]} h={10} />
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="glow-wrap">
      <div className="glow" style={{ left: 48, right: 48, background: 'linear-gradient(135deg, #7DA6FF, #FFB547)', opacity: 0.2, filter: 'blur(40px)' }} />
      <div className="card">
        <div className="empty">
          <span className="empty-icon"><Icon name={icon} size={26} stroke={1.6} /></span>
          <div className="stack-4">
            <h2 className="h">{title}</h2>
            {text && <p className="soft">{text}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

