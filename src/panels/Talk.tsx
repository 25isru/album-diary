import { useEffect, useState } from 'react';
import { relDay } from '../data/dates';
import { focusSay, getDraft, setDraft, useDraft } from '../data/draft';
import { fitText } from '../data/fit';
import { usePanel } from '../data/inPanel';
import { openUp } from '../data/panels';
import { usePane } from '../data/shape';
import { friendOf, newTalk, todayKey, useData, useOlder, userName } from '../data/store';
import { albumOf, gist, timeline } from '../data/talk';
import { album } from '../data/albums';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { carries } from '../components/moves';
import { Shut } from '../components/Pane';
import { Say } from '../components/Say';
import { useTakes } from '../components/takes';
import { Title } from '../components/Title';
import { Messages } from '../screens/Messages';

/** Pulled shut, Messages is the last thing that was said and where you answer it. */
export function TalkPane() {
  const { w, h, shape } = usePane();
  return shape === 'strip' || shape === 'rail' ? <Last shape={shape} w={w} h={h} /> : <Messages />;
}

function Last({ shape, w, h }: { shape: 'strip' | 'rail'; w: number; h: number }) {
  const { state } = useData();
  const panel = usePanel()!;
  const lines = timeline(state, useOlder());
  const last = lines.at(-1);
  const news = newTalk(state, state.me).length;
  const [dropping, setDropping] = useState<'near' | undefined>();
  const open = () => openUp(panel.id);
  useTakes({
    over: () => { setDropping('near'); return true; },
    out: () => setDropping(undefined),
    take: (albumId, ghost) => {
      setDropping(undefined);
      carries(ghost);
      setDraft({ attach: { kind: 'album', albumId }, pick: undefined, of: undefined, ...(getDraft().edit && { edit: undefined, text: '' }) });
      open();
      focusSay();
    }
  });
  // What comes up from the bar needs the room, and so does what you're sending.
  const d = useDraft();
  const needs = !!d.pick || !!d.attach || !!d.re || !!d.edit;
  useEffect(() => { if (needs) open(); }, [needs]);

  const name = userName(friendOf(state.me));
  const who = last && (last.by === state.me ? 'You' : name);
  const day = last && relDay(last.at.slice(0, 10), todayKey());
  const when = last && (day === 'today' ? last.at.slice(11, 16) : day);
  const text = last ? gist(state, last) : 'No messages yet';
  const about = last && albumOf(state, last);
  const dot = news > 0 && <span className="tk-new" aria-label={`${news} new`}>{news}</span>;
  if (shape === 'rail') {
    const W = w - 20;
    // The end of the conversation, as narrow as it gets: what doesn't fit goes on above it.
    const few = lines.slice(-12).reverse();
    return (
      <Shut label="Messages" shape="rail" className="tk">
        <div className="tk-head"><Title text={name} w={W - (news ? 28 : 0)} h={24} max={18} min={12} />{dot}</div>
        <div className="tk-end">
          {few.map((l) => {
            const sent = l.send && albumOf(state, l);
            return <div key={l.id} className={l.by === state.me ? 'mine' : undefined}>{sent && <Cover album={album(sent)} size={W - 16} slot="talk" />}{(l.text || !sent) && <p>{gist(state, l)}</p>}</div>;
          })}
          {!last && <p className="soft">{text}</p>}
        </div>
        <button type="button" className="tk-write" onClick={() => { open(); window.setTimeout(focusSay, 240); }}><Icon name="chat" size={22} stroke={2.2} />Write</button>
        {dropping && <div className="dm-drop on tone tk-drop">Drop to send</div>}
      </Shut>
    );
  }
  const first = Math.round(Math.max(190, Math.min(460, w * 0.44)));
  const W = first - 20 - (about ? h : 0) - (about ? 16 : 0) - 16;
  const t = fitText(text, W, 46, 18, 15);
  return (
    <Shut label="Messages" shape="strip" className="tk">
      {about && <Cover album={album(about)} size={h} slot="talk" />}
      <div className="tk-last" style={{ width: first - (about ? h : 0) }}>
        <span className="tk-who"><b>{who ?? name}</b> {when}{dot}</span>
        <p className="tk-text clamp" style={{ fontSize: t.size, lineHeight: `${t.line}px`, WebkitLineClamp: t.lines }}>{text}</p>
      </div>
      <div className="tk-say"><Say dropping={dropping} onSaid={() => {}} /></div>
    </Shut>
  );
}
