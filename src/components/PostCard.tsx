import { useState } from 'react';
import { album } from '../data/catalog';
import { fmtShort, fmtWhen } from '../data/dates';
import { addToLater, isHidden, isLate, laterItem, openSheet, removeFromLater, reveal, undoPoint, todayKey, toggleLike, toast, useStore, userName } from '../data/store';
import type { Log } from '../data/types';
import { go } from '../router';
import { morphFrom } from '../vt';
import type { CSSProperties } from 'react';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { TrackChip } from './Tracks';
import { Avatar, Stars } from './ui';

/** One log, as shown in the feed and at the top of its comment thread. */
export function PostCard({ log, inThread = false, index }: { log: Log; inThread?: boolean; index?: number }) {
  const { state } = useStore();
  const me = state.me;
  const a = album(log.albumId);
  const mine = log.userId === me;
  const hidden = isHidden(state, log, me);
  const [justRevealed, setJustRevealed] = useState(false);
  const [likeBump, setLikeBump] = useState(0);
  const comments = state.comments.filter((c) => c.logId === log.id).length;
  const iLiked = log.likes.some((l) => l.userId === me);
  const theyLiked = mine && log.likes.length > 0;
  const saved = !!laterItem(state, me, log.albumId);
  const iLoggedIt = state.logs.some((l) => l.userId === me && l.albumId === log.albumId);
  const iSentIt = state.recs.some((r) => r.from === me && r.albumId === log.albumId);
  const who = mine ? 'You' : userName(log.userId);

  const doReveal = () => {
    reveal(log.id);
    setJustRevealed(true);
  };
  const toggleSave = () => {
    if (saved) {
      const undo = undoPoint();
      removeFromLater(log.albumId);
      toast('Removed from Listen later', undo);
    } else {
      addToLater(log.albumId, 'feed');
      toast('Added to Listen later');
    }
  };

  return (
    <div className={`glow-wrap${index !== undefined ? ' rise' : ''}`} style={{ '--i': index ?? 0 } as CSSProperties}>
      <div className="glow" style={{ background: `linear-gradient(135deg, ${a.cover.bg} 10%, ${a.cover.fg} 90%)` }} />
      <article className="card" aria-label={`${who}: ${a.title}`}>
        <div className="card-tint" style={{ background: `radial-gradient(110% 70% at 0% 0%, ${a.cover.bg}, rgba(0,0,0,0) 70%)` }} />
        <div className="card-in">
          <div className="row-8">
            <Avatar user={log.userId} me={me} />
            <span style={{ fontWeight: 600 }}>{who}</span>
            <span className="meta">{fmtWhen(log.createdAt, todayKey())}</span>
            {isLate(log) && <span className="chip dashed" style={{ marginLeft: 'auto' }}>For {fmtShort(log.date)}</span>}
          </div>

          <button type="button" className="album-link" onClick={() => openSheet({ kind: 'album', albumId: a.id })}>
            <Cover album={a} size={88} glow morph={log.id} slot={inThread ? 'post' : 'feed'} />
            <span className="stack-4" style={{ minWidth: 0 }}>
              <span className="h">{a.title}</span>
              <span className="soft">{a.artist}</span>
              <span className="meta">{a.year} · {a.genre}{log.relisten ? ' · Relisten' : ''}</span>
            </span>
          </button>

          {hidden ? (
            <button type="button" className="reveal" onClick={doReveal} aria-label={`Reveal ${who}’s rating and review`}>
              <span aria-hidden="true" className="row-8" style={{ gap: 4 }}>
                <Icon name="star" size={20} style={{ color: '#FFB547' }} />
                <span className="h">?.?</span>
              </span>
              <span className="grow" />
              <span className="go" aria-hidden="true"><Icon name="eye" size={16} stroke={2} />Reveal</span>
            </button>
          ) : (
            <div className={justRevealed ? 'rv' : undefined} style={{ padding: '12px 16px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(8,8,10,0.3)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="row-8">
                <Stars rating={log.rating} />
                <span className="h">{log.rating.toFixed(1)}</span>
              </div>
              {log.review && <p>{inThread ? log.review : `“${log.review}”`}</p>}
              {log.favTrack && <TrackChip albumId={log.albumId} name={log.favTrack} />}
            </div>
          )}

          <div className="row-8" style={{ gap: 4 }}>
            {!mine && !iLoggedIt && !iSentIt && (
              <button type="button" className="btn btn-glass btn-sm" aria-pressed={saved} onClick={toggleSave}
                style={saved ? { background: 'rgba(255,255,255,0.2)' } : undefined}>
                <Icon name={saved ? 'check' : 'plus'} size={16} stroke={2} />{saved ? 'Saved' : 'Listen later'}
              </button>
            )}
            {theyLiked && <span className="meta row-8" style={{ gap: 4 }}><Icon name="heart" size={14} filled style={{ color: '#FFB547' }} />{userName(log.likes[0].userId)} liked this</span>}
            <span className="grow" />
            {!mine && (
              <button type="button" className="ghost" aria-pressed={iLiked} aria-label={iLiked ? 'Unlike' : 'Like'} onClick={() => { toggleLike(log.id); setLikeBump((n) => n + 1); }}>
                <span key={likeBump} className={likeBump && iLiked ? 'pop' : undefined} style={{ display: 'inline-flex' }}>
                  <Icon name="heart" size={20} filled={iLiked} style={{ color: iLiked ? '#FFB547' : undefined }} />
                </span>
              </button>
            )}
            {!inThread && (
              <button type="button" className="ghost" aria-label={`Comments${comments ? `, ${comments}` : ''}`} onClick={() => { morphFrom(log.id, 'feed'); go(`/post/${log.id}`); }}>
                <Icon name="comment" size={20} />{comments > 0 && comments}
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
