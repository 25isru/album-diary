import { useMemo } from 'react';
import { logWhen } from '../data/dates';
import { usePref } from '../data/prefs';
import { usePane } from '../data/shape';
import { todayKey, useData } from '../data/store';
import { viewOf } from '../components/Log';
import { Pane, Shut } from '../components/Pane';
import { Empty } from '../components/ui';
import { useGrow } from '../components/useGrow';
import { Feed, feedOf } from '../screens/Feed';
import { Sideways, Tile } from './Tile';

/** In a low panel the logs are next to each other. Pulled shut too, and along a side under each other, only smaller. */
export function FeedPane() {
  const { w, h, shape } = usePane();
  return shape === 'low' || shape === 'strip' || shape === 'rail' ? <Row shape={shape} w={w} h={h} /> : <Feed />;
}

function Row({ shape, w, h }: { shape: 'low' | 'strip' | 'rail'; w: number; h: number }) {
  const { state } = useData();
  const [filter] = usePref('feedFilter');
  const logs = useMemo(() => feedOf(state, filter), [state.logs, state.me, filter]);
  const { count, end } = useGrow(logs.length, 12);
  const today = todayKey();
  const rail = shape === 'rail';
  const wide = rail ? w : h + (shape === 'strip' ? 196 : Math.round(Math.max(190, Math.min(330, h * 1.02, w - h))));
  const all = (
    <>
      {logs.slice(0, count).map((l) => <Tile key={l.id} v={viewOf(state, l)} a={viewOf(state, l).a} top={logWhen(l.createdAt, l.date, today)} w={wide} h={rail ? w + 104 : h} slot="feed" />)}
      {end && <div ref={end} className="grow-end" />}
      {!logs.length && <Empty title="Nothing here yet" top={rail || shape === 'strip' ? 20 : h * 0.36} />}
    </>
  );
  if (shape === 'low') return <Pane label="Feed" shape="low" x="cover"><Sideways label="Logs">{all}</Sideways></Pane>;
  return <Shut label="Feed" shape={shape}>{rail ? <div className="downward" data-scroll="">{all}</div> : <Sideways label="Logs">{all}</Sideways>}</Shut>;
}
