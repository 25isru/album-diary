import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Den } from '../cat/den';
import { album, artUrl } from '../data/albums';
import { addDays, daysBetween, fmtTiny, monthDays, MONTHS, weekdayShort, YEAR, YEAR_START } from '../data/dates';
import { dinner } from '../data/dinner';
import { dressIn, useHoard } from '../data/hoard';
import { useSize } from '../data/media';
import { onWall, signsLeft, untilSign } from '../data/signs';
import { friendJoined, friendOf, useData, userName } from '../data/store';
import { tone, toneVars } from '../data/tone';
import { put, SECRETS, thingBy, type Ahead, type Got } from '../data/unlocks';
import { back } from '../router';
import { openAlbum } from '../components/Log';
import { Cover } from '../components/Cover';
import { useDesk } from './Signs';
import { BackBar, Page } from '../components/Page';

// Fiona's page: her room, her dinners, and everything she's been given for what the two of you listen to.

type Drawings = typeof import('../cat/den');
let drawings: Drawings | null = null;
function useDrawings() {
  const [d, set] = useState(drawings);
  useEffect(() => {
    if (!d) void import('../cat/den').then((m) => set((drawings = m)));
  }, [d]);
  return d;
}

/** "5 weeks old". */
function age(day: number, today: string): string {
  if (day < 0) return '';
  if (!day) return 'Born today';
  const [n, what] = day < 14 ? [day, 'day'] : day < 59 ? [Math.floor(day / 7), 'week'] : [Number(today.slice(5, 7)) - 1, 'month'];
  return `${n} ${what}${n === 1 ? '' : 's'} old`;
}

const secretsThereAre = new Set(SECRETS.map((s) => s.id)).size;

export function Fiona() {
  const { state } = useData();
  const { bp, w } = useSize();
  const { h, on, by, today, born } = useHoard();
  const d = useDrawings();
  const phone = bp === 'phone';
  const wide = w >= 900;
  const [toy, setToy] = useState('');
  const me = state.users[state.me];
  const friend = state.users[friendOf(state.me)];
  const gone = !!(me && friend && dinner(state.logs, me, friend, today)?.gone);
  const day = born ? Math.min(364, daysBetween(YEAR_START, today)) : -1;

  // What she got last of what she has on now, and the album that did it: the room is in its colour.
  const mine = useMemo(() => new Map(h.got.map((g) => [g.id, g])), [h]);
  const last = gone ? undefined : mine.get(toy || (on.at(-1) ?? ''));
  const thing = last && thingBy(last.id);
  const from = last?.albumId ? album(last.albumId) : null;
  const color = from?.cover.bg ?? '#26262a';

  const pick = (id: string) => {
    if (thingBy(id)?.slot === 'toy') return setToy(toy === id ? '' : id);
    setToy('');
    dressIn(on.includes(id) ? on.filter((x) => x !== id) : put(on, id));
  };
  // Leaving something off again.
  useEffect(() => {
    if (toy && !mine.has(toy)) setToy('');
  }, [toy, mine]);

  const got = [...h.got].reverse();
  const near = h.ahead.filter((a) => a.of && a.n);
  const next = near.slice(0, 3);
  const rest = h.ahead.filter((a) => !next.includes(a));
  const cols = phone ? 3 : wide ? (w > 1180 ? 5 : 4) : 4;

  return (
    <Page noTabs bar={<BackBar title="Fiona" onBack={() => back('/today')}><span className="her-age">{age(day, today)}</span></BackBar>} barColor={color} className="her-page">
      <div className={wide ? 'her wide' : 'her'}>
        <div className="her-side">
          <Room d={d} day={day} on={on} toy={toy} joke={h.today?.id ?? null} gone={gone} color={color}>
            <h2>{gone ? 'Fiona ran away' : thing?.name ?? 'Just Fiona'}</h2>
            {last && thing && (from
              ? <button type="button" className="flat her-from" onClick={() => openAlbum(from.id)}>
                <Cover album={from} size={48} slot="her-from" />
                <span><b className="ellipsis">{from.title}</b><span className="ellipsis">{`${thing.how}, ${fmtTiny(last.at.slice(0, 10))}`}</span></span>
              </button>
              : <p>{thing.how}</p>)}
            {by && !gone && !toy && on.length > 0 && by !== state.me && <p className="her-by">{`${userName(by)} picked it`}</p>}
          </Room>
          {born && <Dinners d={d} run={h.run} today={today} />}
        </div>
        <div className="her-things">
          {born && friendJoined() && <SignsRow left={signsLeft(state, h)} more={untilSign(h)} />}
          {next.length > 0 && (
            <section>
              <h2>Next</h2>
              {next.map((a) => <Next key={a.id} d={d} a={a} day={day} fits={Math.max(3, Math.floor(((wide ? w - 420 : w) - (phone ? 148 : 190)) / 34))} />)}
            </section>
          )}
          {got.length > 0 && (
            <section>
              <h2>Hers<i>{got.length}</i></h2>
              <div className="her-wall" style={{ '--cols': cols } as CSSProperties}>
                {got.map((g) => <Hers key={g.id} d={d} g={g} day={day} on={on.includes(g.id) || toy === g.id} onPick={() => pick(g.id)} />)}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section>
              <h2>{got.length || next.length ? 'Not yet' : 'Things to get her'}</h2>
              <div className="her-wall" style={{ '--cols': cols } as CSSProperties}>
                {rest.map((a) => <NotYet key={a.id} d={d} a={a} day={day} />)}
              </div>
            </section>
          )}
          {h.secrets.length > 0 && (
            <section>
              <h2>Secrets<i>{`${h.secrets.length} of ${secretsThereAre}`}</i></h2>
              <div className="her-secrets" style={{ '--cols': phone ? 6 : wide ? 10 : 8 } as CSSProperties}>
                {h.secrets.map((s) => {
                  const a = album(s.albumId!);
                  return <button key={s.id} type="button" className="flat" aria-label={`${a.title}, ${a.artist}`} title={a.title} onClick={() => openAlbum(a.id)}><Cover album={a} px={80} slot="secret" /></button>;
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </Page>
  );
}

/** Her room, with her in it, and how tall she was on the first of every month. */
function Room({ d, day, on, toy, joke, gone, color, children }: { d: Drawings | null; day: number; on: string[]; toy: string; joke: string | null; gone: boolean; color: string; children: React.ReactNode }) {
  const room = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLCanvasElement>(null);
  const den = useRef<Den | null>(null);
  const { bp, w } = useSize();
  const base = bp === 'phone' ? 2.4 : 3.1;
  const key = JSON.stringify([day, on, toy, joke, gone]);
  useLayoutEffect(() => {
    if (!d || !room.current) return;
    const it = new d.Den(room.current, base);
    den.current = it;
    return () => {
      it.leave();
      den.current = null;
    };
  }, [d, base]);
  useLayoutEffect(() => den.current?.set({ day, on, toy, joke, gone }), [d, base, key]);
  useEffect(() => den.current?.sized(), [w]);
  useEffect(() => {
    if (!d || !marks.current) return;
    const months = day < 0 ? [] : MONTHS.flatMap((name, m) => {
      const at = daysBetween(YEAR_START, monthDays(YEAR, m)[0]);
      return at <= day ? [{ day: at, name: name.slice(0, 3) }] : [];
    });
    d.drawMarks(marks.current, tone(color).ink, base, months);
  }, [d, base, day, color, w]);
  return (
    <div ref={room} className="her-room tone" style={toneVars(color)} onClick={(e) => e.target instanceof Element && !e.target.closest('button') && den.current?.poke()}>
      <canvas ref={marks} className="her-marks" aria-hidden="true" />
      <div className="her-label">{children}</div>
    </div>
  );
}

/** The next one to write, and the latest on the wall. */
function SignsRow({ left, more }: { left: number; more: number }) {
  const { state } = useData();
  const d = useDesk();
  const wall = onWall(state).filter((x) => x.seen || x.userId === state.me).slice(0, 8).map((x) => ({ text: x.text, mine: x.userId === state.me }));
  const first = left ? { text: `Write to ${userName(friendOf(state.me))}`, mine: true } : { text: `${more} more ${more === 1 ? 'dinner' : 'dinners'}`, mine: false, hint: true };
  const row = [first, ...wall];
  return (
    <section>
      <a href="#/fiona/signs" className="her-signs" aria-label={`Signs, ${left} left`}>
        <h2>Signs{left > 0 && <i>{`${left} left`}</i>}</h2>
        <Drawn deps={[d, JSON.stringify(row)]} draw={(v) => d?.row(v, row)} />
      </a>
    </section>
  );
}

/** The last seven days of her bowl. */
function Dinners({ d, run, today }: { d: Drawings | null; run: number; today: string }) {
  const { state } = useData();
  const friend = friendOf(state.me);
  // Her first week is there from its first day.
  const first = addDays(today, -6) < YEAR_START ? YEAR_START : addDays(today, -6);
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const days = week.map((key) => [state.me, friend].map((u) => {
    const l = key > today ? undefined : state.logs.find((x) => x.userId === u && x.date === key);
    const a = l && album(l.albumId);
    return a ? (a.art ? artUrl(a, 60) : '') : null;
  }));
  return (
    <section className="her-fed">
      <h2>{run > 1 ? `Fed ${run} days in a row` : 'Dinner'}</h2>
      <div>
        {week.map((key, i) => (
          <span key={key} className={key > today ? 'none' : undefined}>
            <Drawn deps={[d, ...days[i]]} draw={(v) => d?.drawDinner(v, days[i], i)} />
            <span aria-current={key === today ? 'date' : undefined}>{weekdayShort(key)}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

// There are forty of them, and a phone has other things to do while a page opens: a few every frame, from the top.
const toDraw = new Map<HTMLCanvasElement, () => void>();
let drawing = 0;
function drawSome() {
  const till = performance.now() + 7;
  for (const [v, draw] of toDraw) {
    toDraw.delete(v);
    if (v.isConnected) draw();
    if (performance.now() > till) break;
  }
  drawing = toDraw.size ? requestAnimationFrame(drawSome) : 0;
}

/** A canvas that's drawn once, and again when what's on it or its size changes. */
function Drawn({ draw, deps, className }: { draw: (v: HTMLCanvasElement) => void; deps: unknown[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { w } = useSize();
  // The list is as long every time.
  useLayoutEffect(() => {
    const v = ref.current;
    if (!v) return;
    toDraw.set(v, () => draw(v));
    drawing ||= requestAnimationFrame(drawSome);
  }, [w, ...deps]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
/** From one week to the next you don't see her grow on something this small. */
const week = (day: number) => (day < 0 ? day : Math.floor(day / 7) * 7);
const Pic = ({ d, id, day }: { d: Drawings | null; id: string; day: number }) => <Drawn deps={[d, id, week(day)]} draw={(v) => d?.drawThing(v, id, week(day))} />;

function Hers({ d, g, day, on, onPick }: { d: Drawings | null; g: Got; day: number; on: boolean; onPick: () => void }) {
  const a = g.albumId ? album(g.albumId) : null;
  return (
    <button type="button" className="flat her-sq tone" style={toneVars(a?.cover.bg ?? '#26262a')} aria-pressed={on} onClick={onPick}>
      <Pic d={d} id={g.id} day={day} />
      <b>{thingBy(g.id)!.name}</b>
      {a && <Cover album={a} px={34} slot="hers" />}
    </button>
  );
}
function NotYet({ d, a, day }: { d: Drawings | null; a: Ahead; day: number }) {
  const t = thingBy(a.id)!;
  return (
    <div className="her-sq no">
      <Pic d={d} id={a.id} day={day} />
      <b>{t.name}</b>
      <span>{t.how}</span>
      {a.n > 0 && a.of > 1 && <i>{`${a.n} of ${a.of}`}</i>}
    </div>
  );
}

/** One of the nearest, with the albums that count towards it. */
function Next({ d, a, day, fits }: { d: Drawings | null; a: Ahead; day: number; fits: number }) {
  const t = thingBy(a.id)!;
  const covers = a.albums.length > 0;
  // As many as there's room for: the latest, and what's still missing.
  const missing = a.of - a.n;
  const empty = Math.min(missing, Math.max(1, Math.min(fits - 1, Math.max(Math.round((fits * missing) / a.of), fits - a.n))));
  const shown = a.albums.slice(-Math.max(1, fits - empty));
  return (
    <div className="her-next">
      <div className="her-sq no"><Pic d={d} id={a.id} day={day} /></div>
      <div>
        <p><b>{t.name}</b><span>{`${a.n} of ${a.of}`}</span></p>
        <p>{t.how}</p>
        {covers
          ? <div className="her-have" aria-hidden="true">{shown.map((id) => <Cover key={id} album={album(id)} size={30} slot="next" />)}{Array.from({ length: empty }, (_, i) => <i key={i} />)}</div>
          : <div className="her-far" aria-hidden="true"><i style={{ width: `${(a.n / a.of) * 100}%` }} /></div>}
      </div>
    </div>
  );
}
