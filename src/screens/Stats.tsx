import { useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { usePref } from '../data/prefs';
import { morphFrom } from '../vt';
import { album } from '../data/catalog';
import { addDays, dayOfYear, fmtShort, monthDays, MONTHS, YEAR, YEAR_START } from '../data/dates';
import { friendOf, isHidden, logOn, logsOf, longestStreak, openSheet, scheduledOn, streak, todayKey, useStore, userName } from '../data/store';
import type { UserId } from '../data/types';
import { useBreakpoint } from '../data/media';
import { go } from '../router';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { BellButton, Empty, Sk } from '../components/ui';

// Chart marks use steps of the two identity colours that sit inside the dark-surface
// lightness band (validated with the dataviz palette checks). Text stays in text colours.
const MARK: Record<'me' | 'friend', string> = { me: '#D18A1E', friend: '#6A93F2' };

export function Stats() {
  const { state, ui } = useStore();
  const me = state.me;
  const friend = friendOf(me);
  const [statsFriend, setStatsFriend] = usePref('statsFriend');
  const who: UserId = statsFriend ? friend : me;
  const setWho = (u: UserId) => setStatsFriend(u !== me);
  const isMe = who === me;
  const bp = useBreakpoint();
  const color = MARK[isMe ? 'me' : 'friend'];
  const today = todayKey();

  const logs = logsOf(state, who);
  const visible = logs.filter((l) => !isHidden(state, l, me));
  const hiddenCount = logs.length - visible.length;

  const seg = (
    <div className={`seg${bp === 'phone' ? '' : ' inline'}`} role="group" aria-label="Whose stats" style={bp === 'phone' ? { marginTop: 12 } : undefined}>
      <button type="button" aria-pressed={isMe} onClick={() => setWho(me)}>You</button>
      <button type="button" aria-pressed={!isMe} onClick={() => setWho(friend)}>{userName(friend)}</button>
    </div>
  );
  const head = bp === 'phone' ? (
    <>
      <div className="top-row">
        <h1 className="h">Stats</h1>
        <div className="row-8">
          <button type="button" className="icon-btn" aria-label="Settings" onClick={() => go('/settings')}><Icon name="gear" size={22} /></button>
          <BellButton />
        </div>
      </div>
      {seg}
    </>
  ) : (
    <div className="top-row"><h1 className="h page-title">Stats</h1>{seg}</div>
  );

  if (!ui.ready) {
    return (
      <main className="page" aria-busy="true">
        {head}
        <div className="kpis" style={{ marginTop: 16 }}>{[0, 1, 2, 3].map((i) => <Sk key={i} h={84} r={16} />)}</div>
        <Sk h={190} r={24} style={{ marginTop: 16 }} />
        <Sk h={170} r={24} style={{ marginTop: 16 }} />
      </main>
    );
  }

  if (!logs.length) {
    return (
      <main className="page">
        {head}
        <div style={{ marginTop: 16 }}>
          <Empty icon="stats" title="No stats yet" text={isMe ? 'Log an album to start your year.' : `${userName(friend)} hasn’t logged anything yet.`}>
            {isMe && <button type="button" className="btn btn-primary" onClick={() => openSheet({ kind: 'log' })}>Log today’s album</button>}
          </Empty>
        </div>
      </main>
    );
  }

  const daysSoFar = dayOfYear(today);
  const avg = visible.length ? visible.reduce((s, l) => s + l.rating, 0) / visible.length : null;
  const firstListens = logs.filter((l) => !l.relisten).length;
  const cur = streak(state, who, today);
  const best = longestStreak(state, who);
  const year = <YearGrid who={who} color={color} />;
  const ratings = <RatingSpread ratings={visible.map((l) => l.rating)} hidden={hiddenCount} color={color} />;
  const decades = (
    <Bars title="Decades" color={color}
      rows={countBy(logs.map((l) => `${Math.floor(album(l.albumId).year / 10) * 10}s`)).sort((a, b) => a.name.localeCompare(b.name))} />
  );
  const artists = (
    <Bars title="Top artists" color={color}
      rows={countBy(logs.map((l) => album(l.albumId).artist)).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, 5)} />
  );
  const both = <BothHeard />;

  return (
    <main className="page">
      {head}
      <div key={who} style={{ display: 'contents' }}>

      <section className="kpis" aria-label="Summary" style={{ marginTop: 16 }}>
        <Tile i={0} label="Albums logged" value={logs.length} sub={`of ${daysSoFar} day${daysSoFar === 1 ? '' : 's'}`} />
        <Tile i={1} label="Average rating" value={avg} decimals={1} sub={hiddenCount ? `${hiddenCount} hidden` : 'out of 5'} />
        <Tile i={2} label="Current streak" value={cur} sub={`Longest ${best}`} />
        <Tile i={3} label="First listens" value={firstListens} sub={`${logs.length - firstListens} relisten${logs.length - firstListens === 1 ? '' : 's'}`} />
      </section>

      {bp === 'desktop' ? (
        <div className="stats-desk">
          <div className="flush stack-24">{year}{artists}</div>
          <div className="flush stack-24">{ratings}{decades}{both}</div>
        </div>
      ) : bp === 'tablet' ? (
        <>
          {year}
          <div className="two-col" style={{ marginTop: 24 }}>
            <div className="flush stack-24">{ratings}{artists}</div>
            <div className="flush stack-24">{decades}{both}</div>
          </div>
        </>
      ) : (
        <>{year}{ratings}{decades}{artists}{both}</>
      )}
      </div>
    </main>
  );
}

function countBy(xs: string[]) {
  const m = new Map<string, number>();
  xs.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  return [...m].map(([name, value]) => ({ name, value }));
}

/** Counts up to the value when it first shows (instant with reduced motion). */
function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0));
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Tile({ label, value, sub, decimals = 0, i }: { label: string; value: number | null; sub: string; decimals?: number; i: number }) {
  const v = useCountUp(value ?? 0);
  return (
    <div className="panel kpi rise" style={{ '--i': i } as CSSProperties}>
      <span className="label muted">{label}</span>
      <span className="kpi-value" aria-label={value === null ? 'None' : value.toFixed(decimals)}>{value === null ? '–' : v.toFixed(decimals)}</span>
      <span className="meta">{sub}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The year: 12 rows × 31 days. Scrub or tap to read a day; arrows move by day / month.

function YearGrid({ who, color }: { who: UserId; color: string }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const [sel, setSel] = useState(today);

  const months = MONTHS.map((_, m) => monthDays(YEAR, m));
  const logged = logsOf(state, who).length;

  const pickAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const d = el?.dataset.day;
    if (d) setSel(d);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || e.buttons) pickAt(e.clientX, e.clientY);
  };
  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -30, ArrowDown: 30 };
    if (!(e.key in step)) return;
    e.preventDefault();
    let next = sel;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const [y, m, d] = sel.split('-').map(Number);
      const nm = m - 1 + (e.key === 'ArrowDown' ? 1 : -1);
      if (nm < 0 || nm > 11) return;
      const max = months[nm].length;
      next = `${y}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, max)).padStart(2, '0')}`;
    } else next = addDays(sel, step[e.key]);
    if (next >= YEAR_START && next.startsWith(String(YEAR))) setSel(next);
  };

  const log = logOn(state, who, sel);
  const sched = !log && sel >= today ? scheduledOn(state, who, sel) : undefined;
  const hidden = log ? isHidden(state, log, me) : false;
  const a = log ? album(log.albumId) : sched ? album(sched.albumId) : null;
  const status = log ? (hidden ? 'Rating hidden' : `${log.rating.toFixed(1)} stars`) : sched ? 'Scheduled' : sel < today ? 'Nothing logged' : sel === today ? 'Today' : 'Not yet';

  return (
    <section className="card" style={{ marginTop: 16 }} aria-label={`${YEAR}: ${logged} albums logged`}>
      <div className="card-in" style={{ gap: 12 }}>
        <div className="section-head" style={{ minHeight: 28 }}>
          <h2 className="h">{YEAR}</h2>
          <span className="meta">{logged} of 365</span>
        </div>
        <div className="year" role="group" tabIndex={0} aria-label="Year by day. Use arrow keys to move between days."
          onPointerMove={onMove} onPointerDown={(e) => pickAt(e.clientX, e.clientY)} onKeyDown={onKey}>
          {months.map((days, m) => (
            <div key={m} className="year-row" style={{ '--i': m } as CSSProperties}>
              <span className="year-m" aria-hidden="true">{MONTHS[m][0]}</span>
              {Array.from({ length: 31 }, (_, i) => {
                const d = days[i];
                if (!d) return <span key={i} />;
                const has = !!logOn(state, who, d);
                const cls = `yd${d === sel ? ' sel' : ''}${d === today ? ' now' : ''}${!has && d < today ? ' miss' : ''}`;
                return <span key={i} data-day={d} className={cls} style={has ? { background: color } : undefined} />;
              })}
            </div>
          ))}
        </div>
        <div aria-live="polite" className="year-read">
          {a && log ? (
            <button type="button" className="row" onClick={() => { morphFrom(log.id, 'stats'); go(`/post/${log.id}`); }} style={{ minHeight: 56, padding: '4px 8px', borderRadius: 12 }}>
              <Cover album={a} size={40} morph={log.id} slot="stats" />
              <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="meta ellipsis">{fmtShort(sel)} · {status}</span>
              </span>
              <Icon name="chevronRight" size={16} stroke={2} style={{ color: 'var(--muted)', flex: 'none' }} />
            </button>
          ) : (
            <div className="row" style={{ minHeight: 56, padding: '4px 8px', cursor: 'default' }}>
              {a ? <Cover album={a} size={40} opacity={0.5} /> : <span style={{ width: 40, height: 40, borderRadius: 8, flex: 'none', border: '1px dashed rgba(255,255,255,0.25)' }} />}
              <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a ? a.title : fmtShort(sel)}</span>
                <span className="meta ellipsis">{a ? `${fmtShort(sel)} · ${status}` : status}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function RatingSpread({ ratings, hidden, color }: { ratings: number[]; hidden: number; color: string }) {
  const [active, setActive] = useState<number | null>(null);
  const bins = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);
  const counts = bins.map((b) => ratings.filter((r) => r === b).length);
  const max = Math.max(1, ...counts);
  const peak = counts.indexOf(Math.max(...counts));
  const H = 96;

  return (
    <section className="card" style={{ marginTop: 16 }} aria-label="Ratings">
      <div className="card-in" style={{ gap: 12 }}>
        <div className="section-head" style={{ minHeight: 28 }}>
          <h2 className="h">Ratings</h2>
          {hidden > 0 && <span className="meta">{hidden} hidden</span>}
        </div>
        {ratings.length === 0 ? (
          <p className="meta" style={{ padding: '24px 0', textAlign: 'center' }}>All ratings hidden</p>
        ) : (
          <div>
            <div className="cols" style={{ height: H + 20 }} onPointerLeave={() => setActive(null)}>
              {bins.map((b, i) => {
                const h = counts[i] ? Math.max(4, (counts[i] / max) * H) : 0;
                const show = active === null ? i === peak && counts[i] > 0 : active === i;
                return (
                  <button key={b} type="button" className={`col${active === i ? ' on' : ''}`}
                    aria-label={`${b} stars: ${counts[i]} album${counts[i] === 1 ? '' : 's'}`}
                    onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}>
                    {show && <span className="col-val" style={{ bottom: h + 4 }}>{counts[i]}</span>}
                    <span className="col-bar" style={{ height: h, background: color, '--i': i } as CSSProperties} />
                  </button>
                );
              })}
            </div>
            <div className="cols-axis" aria-hidden="true">
              {bins.map((b) => <span key={b}>{Number.isInteger(b) ? `${b}★` : ''}</span>)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function Bars({ title, rows, color }: { title: string; rows: { name: string; value: number }[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card" style={{ marginTop: 16 }} aria-label={title}>
      <div className="card-in" style={{ gap: 12 }}>
        <h2 className="h">{title}</h2>
        <ul className="bars">
          {rows.map((r, i) => (
            <li key={r.name} aria-label={`${r.name}: ${r.value}`}>
              <span className="ellipsis bars-name">{r.name}</span>
              <span className="bars-track" aria-hidden="true">
                <span className="bars-bar" style={{ width: `${(r.value / max) * 100}%`, background: color, '--i': i } as CSSProperties} />
                <span className="bars-val">{r.value}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function BothHeard() {
  const { state } = useStore();
  const me = state.me;
  const friend = friendOf(me);
  const mine = logsOf(state, me);
  const theirs = logsOf(state, friend);
  const shared = mine
    .map((m) => ({ m, t: theirs.find((t) => t.albumId === m.albumId) }))
    .filter((x): x is { m: typeof x.m; t: NonNullable<typeof x.t> } => !!x.t);
  if (!shared.length) return null;
  return (
    <section className="section" aria-label="You both logged" style={{ marginTop: 24 }}>
      <div className="section-head">
        <span className="caps">You both logged</span>
        <span className="both-key" aria-hidden="true"><span><i style={{ background: MARK.me }} />You</span><span><i style={{ background: MARK.friend }} />{userName(friend)}</span></span>
      </div>
      <div className="list">
        {shared.map(({ m, t }) => {
          const a = album(m.albumId);
          const hidden = isHidden(state, t, me);
          return (
            <button key={m.id} type="button" className="row" onClick={() => go(`/post/${t.id}`)}>
              <Cover album={a} size={48} />
              <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="meta ellipsis">{a.artist}</span>
              </span>
              <span className="both" aria-label={`You ${m.rating}, ${userName(friend)} ${hidden ? 'hidden' : t.rating}`}>
                <span><i style={{ background: MARK.me }} />{m.rating.toFixed(1)}</span>
                <span><i style={{ background: MARK.friend }} />{hidden ? '?.?' : t.rating.toFixed(1)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
