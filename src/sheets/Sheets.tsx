import { useEffect, useRef, useState } from 'react';
import { album } from '../data/catalog';
import { fmtAgo, fmtShort } from '../data/dates';
import {
  closeSheet, friendOf, markSeen, notifications, now, openSheet, recommend, todayKey, toast, useStore, userName, type Sheet as SheetSpec
} from '../data/store';
import type { Notification } from '../data/types';
import { go } from '../router';
import { Cover } from '../components/Cover';
import { Icon, type IconName } from '../components/Icon';
import { DayGrid } from '../components/DayGrid';
import { Sheet, SheetLeaving, Sk } from '../components/ui';
import { AlbumSheet } from './AlbumSheet';
import { LogSheet } from './LogSheet';

export function SheetHost() {
  const { ui } = useStore();
  // Keep the last sheet on screen for its closing animation.
  const last = useRef<SheetSpec | null>(null);
  const [, rerender] = useState(0);
  if (ui.sheet) last.current = ui.sheet;
  useEffect(() => {
    if (ui.sheet || !last.current) return;
    const t = window.setTimeout(() => {
      last.current = null;
      rerender((n) => n + 1);
    }, 220);
    return () => window.clearTimeout(t);
  }, [ui.sheet]);

  const s = ui.sheet ?? last.current;
  if (!s) return null;
  let body;
  switch (s.kind) {
    case 'album':
      body = <AlbumSheet key={`a-${s.albumId}`} albumId={s.albumId} />;
      break;
    case 'notifications':
      body = <NotificationsSheet key="n" since={s.since} />;
      break;
    case 'date':
      body = <DateSheet key={`d-${s.title}`} spec={s} />;
      break;
    case 'recommend':
      body = <RecommendSheet key={`r-${s.albumId}`} albumId={s.albumId} />;
      break;
    case 'log':
      body = <LogSheet key={`l-${s.albumId ?? ''}-${s.editId ?? ''}`} spec={s} />;
      break;
  }
  return <SheetLeaving.Provider value={!ui.sheet}>{body}</SheetLeaving.Provider>;
}

// ---------------------------------------------------------------------------

const KIND: Record<Notification['kind'], { icon: IconName; bg: string; fg: string; filled?: boolean }> = {
  rec: { icon: 'send', bg: '#7DA6FF', fg: '#0B1020' },
  log: { icon: 'check', bg: '#F5F3EF', fg: '#0E0E10' },
  like: { icon: 'heart', bg: '#FFB547', fg: '#2A1A00', filled: true },
  comment: { icon: 'comment', bg: '#3A3A42', fg: '#F5F3EF' }
};

function NotificationsSheet({ since }: { since: string }) {
  const { state, ui } = useStore();
  const me = state.me;
  const friend = userName(friendOf(me));
  const all = notifications(state, me);
  const fresh = all.filter((n) => n.at > since);
  const earlier = all.filter((n) => n.at <= since).slice(0, 30);

  const open = (n: Notification) => {
    markSeen();
    if (n.kind === 'rec') {
      openSheet({ kind: 'album', albumId: n.albumId });
      return;
    }
    closeSheet();
    go(`/post/${n.logId}`);
  };

  const text = (n: Notification) => {
    const t = album(n.albumId).title;
    const log = n.logId ? state.logs.find((l) => l.id === n.logId) : undefined;
    switch (n.kind) {
      case 'rec': return <><b>{friend}</b> picked <b>{t}</b> for you</>;
      case 'log': return log && log.createdAt.slice(0, 10) > log.date
        ? <><b>{friend}</b> logged <b>{t}</b> for {fmtShort(log.date)}</>
        : <><b>{friend}</b> logged <b>{t}</b></>;
      case 'like': return <><b>{friend}</b> liked your log of <b>{t}</b></>;
      case 'comment': return <><b>{friend}</b> commented on <b>{t}</b></>;
    }
  };

  const Row = ({ n, unread }: { n: Notification; unread: boolean }) => {
    const a = album(n.albumId);
    const k = KIND[n.kind];
    return (
      <button type="button" className="row" onClick={() => open(n)}
        style={{ alignItems: 'flex-start', padding: 12, borderRadius: 16, background: unread ? 'rgba(125,166,255,0.08)' : undefined }}>
        <span style={{ position: 'relative', flex: 'none' }}>
          <Cover album={a} size={48} />
          <span aria-hidden="true" style={{ position: 'absolute', right: -6, bottom: -6, width: 22, height: 22, borderRadius: 11, background: k.bg, color: k.fg, border: '2px solid #1C1C21', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={k.icon} size={12} stroke={2.4} filled={k.filled} />
          </span>
        </span>
        <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="soft notif-text">{text(n)}</span>
          {n.text && <span className="ellipsis">“{n.text}”</span>}
          <span className="meta ellipsis" style={{ marginTop: 2 }}>{n.kind === 'rec' || n.kind === 'log' ? `${a.artist} · ` : ''}{fmtAgo(n.at, now(), todayKey())}</span>
        </span>
        <span aria-hidden="true" style={{ width: 8, height: 8, flex: 'none', marginTop: 7, borderRadius: 4, background: unread ? '#7DA6FF' : 'transparent' }} />
        {unread && <span className="sr-only">, new</span>}
      </button>
    );
  };

  return (
    <Sheet label="Notifications" size="tall">
      <div className="top-row" style={{ paddingRight: 52 }}>
        <h2 className="h">Notifications</h2>
      </div>
      {!ui.ready ? (
        <div style={{ marginTop: 16 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="row" aria-hidden="true"><Sk w={48} h={48} r={8} /><div className="grow stack-8"><Sk w="75%" /><Sk w="40%" h={10} /></div></div>)}</div>
      ) : all.length === 0 ? (
        <div className="empty" style={{ marginTop: 64 }}>
          <span className="empty-icon"><Icon name="bell" size={26} stroke={1.6} /></span>
          <div className="stack-4">
            <h3 className="h">No notifications yet</h3>
            <p className="soft">{friend}’s picks, logs and likes show up here.</p>
          </div>
        </div>
      ) : (
        <>
          {fresh.length > 0 && (
            <section className="stack-8" style={{ marginTop: 16 }} aria-label="New">
              <h3 className="caps">New</h3>
              <div className="stack-4">{fresh.map((n) => <Row key={n.id} n={n} unread />)}</div>
            </section>
          )}
          {earlier.length > 0 && (
            <section className="stack-8" style={{ marginTop: fresh.length ? 24 : 16 }} aria-label="Earlier">
              <h3 className="caps">Earlier</h3>
              <div className="stack-4">{earlier.map((n) => <Row key={n.id} n={n} unread={false} />)}</div>
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function DateSheet({ spec }: { spec: Extract<SheetSpec, { kind: 'date' }> }) {
  const choose = (key: string) => {
    closeSheet();
    spec.onPick(key);
  };
  return (
    <Sheet label={spec.title}>
      <h2 className="h" style={{ paddingRight: 52, marginBottom: 16 }}>{spec.title}</h2>
      <DayGrid mode={spec.mode} selected={spec.selected} onPick={choose} />
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function RecommendSheet({ albumId }: { albumId: string }) {
  const { state } = useStore();
  const friend = userName(friendOf(state.me));
  const a = album(albumId);
  const [note, setNote] = useState('');
  const send = () => {
    recommend(albumId, note.trim());
    closeSheet();
    toast(`Sent to ${friend}`);
  };
  return (
    <Sheet label={`Recommend to ${friend}`} tint={a.cover.bg}>
      <h2 className="h" style={{ paddingRight: 52 }}>Recommend to {friend}</h2>
      <div className="row-12" style={{ marginTop: 16 }}>
        <Cover album={a} size={48} />
        <div className="grow stack-4" style={{ gap: 0 }}>
          <span className="ellipsis" style={{ fontWeight: 600 }}>{a.title}</span>
          <span className="meta">{a.artist}</span>
        </div>
      </div>
      <label htmlFor="rec-note" className="caps" style={{ marginTop: 24 }}>Note <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>· optional</span></label>
      <textarea id="rec-note" className="field" rows={3} style={{ marginTop: 8, minHeight: 96 }} placeholder={`Why ${friend} should hear it`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
      <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={send}>
        <Icon name="send" size={18} stroke={2} />Send to {friend}
      </button>
    </Sheet>
  );
}
