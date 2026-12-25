import { useEffect, useMemo } from 'react';
import { MONTHS } from '../data/dates';
import { useSize } from '../data/media';
import { endAll, pauseOrGo, playAll, useAll } from '../data/player';
import { setPrefs, usePref } from '../data/prefs';
import { counting } from '../data/stats';
import { friendJoined, friendOf, isHidden, openSheet, todayKey, useData, userName } from '../data/store';
import type { Log } from '../data/types';
import { back } from '../router';
import { FavRow } from '../components/FavRow';
import { PlayIcon } from '../components/Icon';
import { BackBar, Page } from '../components/Page';
import { Bone, Empty, Words } from '../components/ui';
import { useGrow } from '../components/useGrow';

/** Every favourite track, newest first: to hear one of them, or all in a row. */
export function Tracks() {
  const { state, ready } = useData();
  const { bp, w } = useSize();
  const [showFriend] = usePref('statsFriend');
  const all = useAll();
  const me = state.me;
  const friend = friendOf(me);
  const who = showFriend && friendJoined() ? friend : me;
  const today = todayKey();
  const phone = bp === 'phone';
  const pad = phone ? 16 : bp === 'desktop' ? 28 : 24;
  const cols = w >= 1160 ? 3 : w >= 700 ? 2 : 1;

  const { logs, some } = useMemo(() => {
    const theirs = counting(state, who, today);
    return { logs: theirs.filter((l) => l.favTrack && !isHidden(state, l, me)).reverse(), some: theirs.some((l) => isHidden(state, l, me)) };
  }, [state, who, me, today]);
  const { count, end } = useGrow(logs.length, 60, 40);
  const months: [string, Log[]][] = [];
  for (const l of logs.slice(0, count)) {
    const m = l.date.slice(0, 7);
    if (months.at(-1)?.[0] === m) months.at(-1)![1].push(l);
    else months.push([m, [l]]);
  }
  // It stops with the list it's from.
  useEffect(() => endAll, [who]);

  const bar = (
    <BackBar title={phone ? 'Tracks' : 'Favourite tracks'} onBack={() => back('/stats')}>
      {friendJoined() && <Words label="Whose tracks" value={who === me ? 'me' : 'friend'} onChange={(v) => { setPrefs({ statsFriend: v === 'friend', libraryWho: v, librarySort: '', libraryRating: null, libraryMood: null }); window.scrollTo(0, 0); }} options={[{ id: 'me', text: 'You' }, { id: 'friend', text: userName(friend) }]} />}
    </BackBar>
  );
  const size = phone ? Math.min(124, w * 0.318) : 150;
  if (!ready) {
    return (
      <Page noTabs bar={bar} busy label="Loading the tracks">
        <div style={{ padding: `4px ${pad}px 10px` }}><Bone w={size * 1.5} h={size * 0.84} /></div>
        <div style={{ padding: `22px ${pad}px 12px` }}><Bone w={96} h={22} /></div>
        {[150, 90, 190, 120, 160].map((n) => <div key={n} className="fav" style={{ paddingInline: pad }}><Bone w={56} h={56} /><span className="bone-lines"><Bone w={n} h={15} /><Bone w={90} h={12} /></span></div>)}
      </Page>
    );
  }
  if (!logs.length) {
    return <Page noTabs bar={bar}><Empty title={some ? 'Nothing shown yet' : 'No favourite tracks yet'} top={phone ? 210 : 260}>{who === me && <button type="button" className="btn" onClick={() => openSheet({ kind: 'log' })}>Log an album</button>}</Empty></Page>;
  }
  return (
    <Page noTabs bar={bar}>
      <div className="tracks-top" style={{ paddingInline: pad }}>
        <span className="count" style={{ fontSize: size }}>{logs.length}</span>
        <div className="count-by">
          <b>{phone && 'favourite '}track{logs.length === 1 ? '' : 's'}</b>
          {logs.length > 1 && (
            <button type="button" className="btn" onClick={() => (all === 'off' ? playAll(logs.map((l) => ({ albumId: l.albumId, track: l.favTrack }))) : pauseOrGo())}>
              <PlayIcon size={12} on={all === 'on'} />{all === 'on' ? 'Pause' : all === 'paused' ? 'Play' : 'Play all'}
            </button>
          )}
        </div>
      </div>
      {months.map(([m, list]) => (
        <section key={m} aria-label={MONTHS[Number(m.slice(5)) - 1]}>
          <h2 className="h-24 sec" style={{ paddingInline: pad }}>{MONTHS[Number(m.slice(5)) - 1]}</h2>
          <div className="fav-list" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, paddingInline: cols > 1 ? pad - 8 : 0 }}>{list.map((l) => <FavRow key={l.id} log={l} pad={cols > 1 ? 8 : pad} />)}</div>
        </section>
      ))}
      {end && <div ref={end} />}
    </Page>
  );
}
