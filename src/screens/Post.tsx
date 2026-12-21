import { useEffect, useRef, useState } from 'react';
import { fmtMedium, parseStamp } from '../data/dates';
import type { Comment } from '../data/types';
import { addComment, isHidden, openSheet, todayKey, useStore, userName } from '../data/store';
import { addDays } from '../data/dates';
import { back } from '../router';
import { PostCard } from '../components/PostCard';
import { Icon } from '../components/Icon';
import { Avatar, Empty } from '../components/ui';

export function Post({ logId }: { logId: string }) {
  const { state } = useStore();
  const me = state.me;
  const log = state.logs.find((l) => l.id === logId);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const comments = state.comments.filter((c) => c.logId === logId).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const count = useRef(comments.length);
  const count0 = useRef(comments.length);

  useEffect(() => {
    // New message: scroll so it sits just above the comment bar.
    if (comments.length > count.current) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    count.current = comments.length;
  }, [comments.length]);

  const header = (
    <header className="frost-header" style={{ paddingBottom: 8 }}>
      <div className="top-row">
        <div className="row-8">
          <button type="button" className="icon-btn quiet" aria-label="Back" onClick={() => back('/feed')} style={{ marginLeft: -4 }}>
            <Icon name="chevronLeft" size={20} stroke={2} />
          </button>
          <h1 className="h">{log ? (log.userId === me ? 'Your log' : `${userName(log.userId)}’s log`) : 'Post'}</h1>
        </div>
        {log?.userId === me && (
          <button type="button" className="btn btn-glass btn-sm" onClick={() => openSheet({ kind: 'log', editId: log.id })}>
            <Icon name="edit" size={16} stroke={2} />Edit
          </button>
        )}
      </div>
    </header>
  );

  if (!log) {
    return (
      <>
        <main className="page no-tabs" style={{ paddingTop: 'calc(var(--safe-top) + 72px)' }}>
          <Empty icon="feed" title="This log is gone">
            <a href="#/feed" className="btn btn-primary">Back to feed</a>
          </Empty>
        </main>
        {header}
      </>
    );
  }

  const hidden = isHidden(state, log, me);
  const send = () => {
    const t = text.trim();
    if (!t) return;
    addComment(log.id, t);
    setText('');
  };

  return (
    <>
      <main className="page no-tabs" style={{ paddingTop: 'calc(var(--safe-top) + 72px)', gap: 16 }}>
        <PostCard log={log} inThread />
        <section aria-label="Comments" style={{ marginTop: 8 }}>
          {comments.length === 0 ? (
            <p className="meta" style={{ textAlign: 'center', padding: '8px 0' }}>No comments yet</p>
          ) : hidden ? (
            <p className="meta" style={{ textAlign: 'center', padding: '8px 0' }}>{comments.length} comment{comments.length > 1 ? 's' : ''} hidden</p>
          ) : (
            <Messages comments={comments} fresh={count0.current} />
          )}
          <div ref={end} />
        </section>
      </main>
      {header}
      {!hidden && <form className="action-bar" style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '7px 7px 7px 20px' }}
        onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="grow" aria-label="Add a comment" placeholder="Add a comment" value={text} onChange={(e) => setText(e.target.value)}
          maxLength={300} style={{ minWidth: 0, height: 48, border: 'none', background: 'transparent', outline: 'none' }} />
        <button type="submit" className="btn btn-primary" aria-label="Send" disabled={!text.trim()} style={{ width: 48, padding: 0, flex: 'none' }}>
          <Icon name="send" size={18} stroke={2} />
        </button>
      </form>}
    </>
  );
}

// Chat-style thread: consecutive messages from the same person within a few minutes
// stack under one name, like a chat app. Hover shows the time of each line.
const GROUP_MS = 7 * 60 * 1000;

function dayLabel(day: string, today: string) {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return fmtMedium(day);
}

function Messages({ comments, fresh }: { comments: Comment[]; fresh: number }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  return (
    <div className="msgs">
      {comments.map((c, i) => {
        const prev = comments[i - 1];
        const day = c.createdAt.slice(0, 10);
        const newDay = !prev || prev.createdAt.slice(0, 10) !== day;
        const grouped = !newDay && prev.userId === c.userId && parseStamp(c.createdAt).getTime() - parseStamp(prev.createdAt).getTime() < GROUP_MS;
        const time = c.createdAt.slice(11, 16);
        const anim = i >= fresh ? ' msg-in' : '';
        return (
          <div key={c.id} style={{ display: 'contents' }}>
            {newDay && <div className="day-div" role="separator">{dayLabel(day, today)}</div>}
            {grouped ? (
              <div className={`msg${anim}`}>
                <span className="msg-time" aria-hidden="true">{time}</span>
                <p className="msg-text">{c.text}</p>
              </div>
            ) : (
              <div className={`msg first${anim}`}>
                <span style={{ gridRow: 'span 2', paddingTop: 2 }}><Avatar user={c.userId} me={me} size={32} /></span>
                <div className="msg-head">
                  <span style={{ fontWeight: 600 }}>{c.userId === me ? 'You' : userName(c.userId)}</span>
                  <span className="meta">{time}</span>
                </div>
                <p className="msg-text">{c.text}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
