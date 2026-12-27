import { album } from '../data/albums';
import { YEAR, YEAR_END } from '../data/dates';
import { useSize } from '../data/media';
import { usePref } from '../data/prefs';
import { friendJoined, friendOf, isHidden, logsOf, missedDays, startDay, todayKey, useData, userName } from '../data/store';
import { back, go, replace } from '../router';
import { coverGrid, Covers } from '../components/Covers';
import { useSplit } from '../components/Edge';
import { openLog } from '../components/Log';
import { MonthArrows, monthName, monthOf, useMonthDays } from '../components/Month';
import { BackBar, Page } from '../components/Page';
import { Stars, Words } from '../components/ui';

const pathOf = (m: number) => `/month/${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
export const openMonth = (m: number) => go(pathOf(m));

/** One month, opened from the year: how it went, and the same calendar as on Today. `id` is "2027-05". */
export function MonthScreen({ id }: { id: string }) {
  const { state } = useData();
  const { bp, w, h } = useSize();
  const [showFriend, setShowFriend] = usePref('todayFriend');
  const friend = friendOf(state.me);
  const who = showFriend && friendJoined() ? friend : state.me;
  const today = todayKey();
  const current = monthOf(today);
  const min = Math.min(current, YEAR * 12, monthOf(startDay(state, who)));
  const max = Math.max(current, monthOf(YEAR_END));
  const month = Math.min(max, Math.max(min, /^\d{4}-\d{2}$/.test(id) ? monthOf(id) : current));
  const phone = bp === 'phone';
  const pad = phone ? 16 : bp === 'desktop' ? 28 : 24;

  // Beside each other when there's room: the figures, then days as large as fit.
  const wide = w >= 860;
  const [left, line] = useSplit('month', w, 'How wide the days are', [300, 420], w - 7 * Math.floor(Math.min((w - 300) / 7, (h - 96) / 6)));
  const cell = wide ? Math.floor((w - left) / 7) : w / 7;
  const side = wide ? w - cell * 7 : w;
  const { days, dragging } = useMonthDays({ month, who, px: Math.ceil(cell), slot: 'month' });

  const inMonth = (d: string) => monthOf(d) === month;
  const logs = logsOf(state, who).filter((l) => inMonth(l.date));
  const seen = logs.filter((l) => !isHidden(state, l, state.me));
  const planned = state.later.filter((i) => i.userId === who && i.scheduledFor && i.scheduledFor >= today && inMonth(i.scheduledFor)).length;
  const missed = missedDays(state, who, today).filter(inMonth).length;
  const average = seen.length ? (seen.reduce((n, l) => n + l.rating, 0) / seen.length).toFixed(1) : '';
  const ahead = month > current && !logs.length;
  const n = ahead ? planned : logs.length;
  const lines = ahead ? [] : [
    missed && `${missed} day${missed === 1 ? '' : 's'} missed`,
    average && `${average} average${seen.length < logs.length ? ` of ${seen.length} shown` : ''}`,
    planned && `${planned} coming up`
  ].filter(Boolean);

  // The best of it, in whole rows.
  const grid = wide ? { ...coverGrid(bp, side), n: Math.max(3, Math.round((side - 56) / 100)) } : coverGrid(bp, w);
  if (wide) grid.cell = (side - pad * 2 - grid.gap * (grid.n - 1)) / grid.n;
  const best = [...seen].sort((a, b) => b.rating - a.rating || (a.date < b.date ? 1 : -1));
  const rows = Math.max(1, Math.min(wide ? 3 : 2, Math.floor(best.length / grid.n)));
  const name = userName(friend);
  const long = monthName(month);
  const short = phone && (w < 360 || (w < 400 && long.length + name.length > 12) || Math.floor(month / 12) !== YEAR);

  const bar = (
    <BackBar title={dragging ?? monthName(month, short)} onBack={() => back('/year')} beside={!dragging && <MonthArrows month={month} min={min} max={max} onChange={(m) => replace(pathOf(m))} />}>
      {friendJoined() && !dragging && <Words label="Whose month" value={who === state.me ? 'me' : 'friend'} onChange={(v) => setShowFriend(v === 'friend')} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: name }]} />}
    </BackBar>
  );
  const figures = (
    <div className={`count-row${wide ? ' stacked' : ''}`} style={{ padding: `8px ${pad}px 14px` }}>
      <span className="count" style={{ fontSize: phone ? Math.min(124, w * 0.318) : 150 }}>{n}</span>
      <div className="count-by"><b>{ahead ? 'coming up' : `album${n === 1 ? '' : 's'}`}</b>{lines.map((x) => <span key={String(x)}>{x}</span>)}</div>
    </div>
  );
  const top = best.length > 0 && (
    <section aria-label="Highest rated">
      <h2 className="h-24 head">Highest rated</h2>
      <Covers grid={grid} slot="best" items={best.slice(0, rows * grid.n).map((l) => ({ key: l.id, a: album(l.albumId), under: <Stars rating={l.rating} size={Math.min(phone ? 14 : 16, Math.floor((grid.cell - 8) / 5))} /> }))} onOpen={(x) => openLog(x.key)} />
    </section>
  );
  const calendar = <section className={`month${wide ? ' wide' : ''}`} aria-label={`${long}, ${who === state.me ? 'your' : `${name}’s`} albums`} style={wide ? { width: cell * 7 } : undefined}>{days}</section>;

  return (
    <Page noTabs bar={bar}>
      {wide ? <div className="month-cols"><div className="grow">{figures}{top}</div>{calendar}{line}</div> : <>{figures}{calendar}{top}</>}
    </Page>
  );
}
