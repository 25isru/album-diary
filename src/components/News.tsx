import { useEffect, useRef, useState } from 'react';
import { album } from '../data/albums';
import { parseStamp } from '../data/dates';
import { openTalk } from '../data/draft';
import { inFront } from '../data/front';
import { useBreakpoint } from '../data/media';
import { newTalk, useData, userName } from '../data/store';
import { albumOf, gist, timeline, type Line } from '../data/talk';
import { currentPath, useRoute } from '../router';
import { Cover } from './Cover';
import { colour } from './Log';
import { calm } from './moves';
import { Sticker } from './Sticker';
import { talkOpen } from './Talk';
import { useAway } from './ui';

const STAYS = 6000;
const LEAVES = 260;

/** You can see it where you are: in Messages, on the log it's under, or among the picks. */
const inSight = (l: Line) => talkOpen() || (l.about && currentPath() === `/post/${l.about}`) || (l.send?.kind === 'album' && currentPath() === '/later');

/**
 * What they say while you're somewhere else in the app comes by, once. It isn't about what you did, so it doesn't look like
 * that or stand there: it comes from the top on a phone, and on a computer from the side where Messages opens. If it's about
 * an album it has its cover and colour, like in the conversation. Press it, and you're there.
 */
export function News({ on }: { on: boolean }) {
  const { state } = useData();
  useRoute(); // where you go can be where it is
  const phone = useBreakpoint() === 'phone';
  const told = useRef<string | null>(null);
  const timer = useRef(0);
  const [line, setLine] = useState<Line | null>(null);
  const [leaving, setLeaving] = useState(false);

  const away = () => {
    window.clearTimeout(timer.current);
    setLeaving(true);
    timer.current = window.setTimeout(() => setLine(null), calm() ? 0 : LEAVES);
  };
  const hold = (yes = true) => {
    window.clearTimeout(timer.current);
    if (!yes) timer.current = window.setTimeout(away, 2500);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!on) return;
    const now = timeline(state, false).filter((l) => l.by !== state.me).at(-1);
    const was = told.current;
    told.current = now?.id ?? '';
    if (!now || was === null || was === now.id || inSight(now) || !inFront()) return;
    if (Math.abs(Date.now() - parseStamp(now.at).getTime()) > 90_000 || !newTalk(state, state.me).some((x) => x.id === `n-${now.id}`)) return;
    window.clearTimeout(timer.current);
    setLine(now);
    setLeaving(false);
    timer.current = window.setTimeout(away, STAYS);
  }, [on, state]);
  // You went there yourself.
  useEffect(() => {
    if (line && !leaving && inSight(line)) away();
  });

  const swipe = useAway(away, hold, phone);
  if (!line) return null;
  const { send } = line;
  const id = albumOf(state, line);
  const a = id && send?.kind !== 'sticker' ? album(id) : null;
  return (
    <div key={line.id} className={`news${a ? ' tone' : ''}${leaving ? ' leaving' : ''}`} style={a ? colour(a) : undefined} role="status" {...swipe} onPointerEnter={() => !leaving && hold()} onPointerLeave={() => !leaving && hold(false)}>
      <button type="button" className="flat" onClick={() => { away(); openTalk(); }}>
        {a ? <Cover album={a} size={72} /> : send?.kind === 'sticker' ? <Sticker name={send.name} albumId={send.albumId} w={104} /> : null}
        <span><b className="ellipsis">{userName(line.by)}</b><span className="news-text">{gist(state, line)}</span></span>
      </button>
    </div>
  );
}
