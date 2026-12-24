import { friendJoined, friendOf, logsOf, missedDays, todayKey, useData, userName } from '../data/store';
import { MONTHS, YEAR, YEAR_START } from '../data/dates';
import { usePref } from '../data/prefs';
import { useSize } from '../data/media';
import { back } from '../router';
import { BackBar, Page } from '../components/Page';
import { TinyMonth } from '../components/Tiny';
import { Words } from '../components/ui';
import { openMonth } from './Month';

/** The whole year, a small calendar for each month. Tapping one opens it. */
export function Year() {
  const { state } = useData();
  const { bp, w } = useSize();
  const [showFriend, setShowFriend] = usePref('todayFriend');
  const friend = friendOf(state.me);
  const who = showFriend && friendJoined() ? friend : state.me;
  const today = todayKey();
  const logs = logsOf(state, who).filter((l) => l.date.startsWith(String(YEAR)));
  const missed = missedDays(state, who, today).filter((d) => d >= YEAR_START).length;
  const phone = bp === 'phone';
  const pad = phone ? 16 : bp === 'desktop' ? 28 : 24;
  const cols = w >= 900 ? 4 : 3;
  const cell = Math.floor(Math.min(36, (w - pad * 2 - (cols - 1) * (phone ? 11 : 32)) / cols / 7) * 2) / 2;
  const now = today.slice(0, 4) < String(YEAR) ? -1 : today.slice(0, 4) > String(YEAR) ? 12 : Number(today.slice(5, 7)) - 1;
  return (
    <Page noTabs bar={(
      <BackBar title={String(YEAR)} onBack={() => back('/today')}>
        {friendJoined() && <Words label="Whose year" value={who === state.me ? 'me' : 'friend'} onChange={(v) => setShowFriend(v === 'friend')} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friend) }]} />}
      </BackBar>
    )}>
      <div className="count-row" style={{ padding: `8px ${pad}px 14px` }}>
        <span className="count" style={{ fontSize: phone ? Math.min(124, w * 0.318) : 150 }}>{logs.length}</span>
        <div className="count-by"><b>album{logs.length === 1 ? '' : 's'}</b>{missed > 0 && <span>{missed} day{missed === 1 ? '' : 's'} missed</span>}</div>
      </div>
      <div className="year" style={{ padding: `0 ${pad}px`, gridTemplateColumns: `repeat(${cols}, ${cell * 7}px)` }}>
        {MONTHS.map((name, m) => (
          <button key={name} type="button" className={`flat year-month${m > now ? ' next' : ''}`} onClick={() => openMonth(YEAR * 12 + m)}>
            <span>{name}</span><TinyMonth who={who} month={m} w={cell * 7} />
          </button>
        ))}
      </div>
    </Page>
  );
}
