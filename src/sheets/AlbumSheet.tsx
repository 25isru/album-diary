import { album, serviceLinks } from '../data/catalog';
import { fmtShort } from '../data/dates';
import {
  closeSheet, friendOf, isHidden, laterItem, openSheet, passRec, todayKey, toast, undoPoint, useStore, userName
} from '../data/store';
import { pickDay as pickDayFor, toggleLater as toggleLaterFor, unschedule as unscheduleFor } from '../data/actions';
import { useBreakpoint } from '../data/media';
import { go } from '../router';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Avatar, RatingTag, Sheet } from '../components/ui';


export function AlbumSheet({ albumId }: { albumId: string }) {
  const { state } = useStore();
  const me = state.me;
  const friend = friendOf(me);
  const a = album(albumId);
  const today = todayKey();
  const pick = state.recs.find((r) => r.to === me && r.albumId === albumId && r.status === 'pending');
  const sent = state.recs.find((r) => r.from === me && r.albumId === albumId);
  const theirLog = state.logs.filter((l) => l.userId === friend && l.albumId === albumId).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const myLog = state.logs.filter((l) => l.userId === me && l.albumId === albumId).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const item = laterItem(state, me, albumId);
  const scheduled = item?.scheduledFor && item.scheduledFor >= today ? item.scheduledFor : null;
  const fresh = !pick && !theirLog && !myLog;
  const desk = useBreakpoint() === 'desktop';

  const logIt = () => openSheet({ kind: 'log', albumId });
  const pickDay = () => pickDayFor(albumId);
  const toggleLater = () => toggleLaterFor(albumId);
  const unschedule = () => unscheduleFor(albumId);
  const pass = () => {
    const undo = undoPoint();
    passRec(albumId);
    closeSheet();
    toast(`Passed on ${a.title}`, undo);
  };
  const openPost = (id: string) => {
    closeSheet();
    go(`/post/${id}`);
  };

  const pickPanel = pick && (
    <div style={{ marginTop: 16, padding: '12px 16px', borderRadius: 16, background: 'rgba(125,166,255,0.1)', border: '1px solid rgba(125,166,255,0.24)' }} className="stack-8">
      <div className="top-row" style={{ minHeight: 24 }}>
        <span className="row-8 label blue"><Avatar user={friend} me={me} size={24} />{userName(friend)} picked this for you</span>
        <span className="meta">{fmtShort(pick.createdAt)}</span>
      </div>
      {pick.note && <p>“{pick.note}”</p>}
    </div>
  );
  const logRows = (theirLog || myLog) && (
    <div className="list" style={{ marginTop: 16 }}>
      {myLog && (
        <button type="button" className="row" onClick={() => openPost(myLog.id)} style={{ minHeight: 52 }}>
          <Avatar user={me} me={me} size={28} />
          <span className="grow">You logged it · <span className="muted">{fmtShort(myLog.date)}</span></span>
          <RatingTag rating={myLog.rating} />
        </button>
      )}
      {theirLog && (
        <button type="button" className="row" onClick={() => openPost(theirLog.id)} style={{ minHeight: 52 }}>
          <Avatar user={friend} me={me} size={28} />
          <span className="grow">{userName(friend)} logged it · <span className="muted">{fmtShort(theirLog.date)}</span></span>
          <RatingTag rating={theirLog.rating} color="#7DA6FF" hidden={isHidden(state, theirLog, me)} />
        </button>
      )}
    </div>
  );

  return (
    <Sheet label={a.title} tint={a.cover.bg}>
      <div className="row-12 album-head" style={{ gap: desk ? 20 : 16, alignItems: 'flex-end', paddingRight: 48 }}>
        <Cover album={a} size={desk ? 136 : 120} glow />
        <div className="stack-4" style={{ minWidth: 0 }}>
          <h2 className="h">{a.title}</h2>
          <span className="soft">{a.artist}</span>
          <span className="meta">{a.year} · {a.genre}</span>
        </div>
      </div>

      {pickPanel}

      {fresh && (
        <div style={{ marginTop: 16 }}>
          <span className="chip" style={{ height: 32, padding: '0 12px', borderRadius: 16, background: 'rgba(255,181,71,0.12)', border: '1px solid rgba(255,181,71,0.28)', color: '#FFD08A', fontWeight: 600 }}>
            <Icon name="star" size={14} stroke={2} />New to both of you
          </span>
        </div>
      )}

      {logRows}

      <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={logIt}>
        {myLog ? 'Log a relisten' : 'Log it'}
      </button>

      <div className="list" style={{ marginTop: 16 }}>
        <button type="button" className="row compact" onClick={toggleLater} aria-pressed={!!item}>
          <Icon name="later" size={20} filled={!!item} />
          <span className="grow">{item ? 'In Listen later' : 'Add to Listen later'}</span>
          {item && <span className="meta">Remove</span>}
        </button>
        <button type="button" className="row compact" onClick={pickDay}>
          <Icon name="calendar" size={20} />
          <span className="grow">{scheduled ? `Scheduled for ${fmtShort(scheduled)}` : 'Schedule for a day'}</span>
          {scheduled && <span className="meta">Change</span>}
          <Icon name="chevronRight" size={16} stroke={2} style={{ color: 'var(--muted)' }} />
        </button>
        {scheduled && (
          <button type="button" className="row compact" onClick={unschedule}>
            <Icon name="calendarX" size={20} />
            <span className="grow">Unschedule</span>
          </button>
        )}
        {!pick && !theirLog && (
          <button type="button" className="row compact" onClick={() => openSheet({ kind: 'recommend', albumId })} disabled={!!sent}>
            <Icon name="send" size={20} />
            <span className="grow">{sent ? `Sent to ${userName(friend)}` : `Recommend to ${userName(friend)}`}</span>
            {sent ? <span className="meta">{fmtShort(sent.createdAt)}</span> : <Icon name="chevronRight" size={16} stroke={2} style={{ color: 'var(--muted)' }} />}
          </button>
        )}
        {pick && (
          <button type="button" className="row compact soft" onClick={pass}>
            <Icon name="x" size={20} />
            <span className="grow">Pass on this pick</span>
          </button>
        )}
      </div>

      <div className="stack-8" style={{ marginTop: 24 }}>
        <span className="caps">Open in</span>
        <div className="svc-row">
          {serviceLinks(a).map((l) => (
            <a key={l.name} href={l.href} target="_blank" rel="noreferrer" className="btn btn-glass btn-sm">{l.name}</a>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
