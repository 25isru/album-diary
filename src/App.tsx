import { Activity, memo, useEffect, useLayoutEffect, useState, type ComponentType, type ReactNode } from 'react';
import { demo, setDemo } from './data/demo';
import { account, dismissToast, isFresh, newTalk, openInbox, openLogsIn, openSheet, setSetting, sheetOpen, undoable, undoToast, unreadCount, useData } from './data/store';
import { countFor, onPage, onReady } from './data/usage';
import { usingEmulator } from './firebase';
import { showUnread, stayQuiet } from './data/push';
import { toggleTalk } from './data/draft';
import { allowDock, setDock, useBreakpoint, useCanDock, useDocked } from './data/media';
import { canPanel, openLog, runPanels } from './data/panels';
import { lastStep, step } from './data/sizes';
import { currentPath, replace, TAB_PATHS, useRoute } from './router';
import { Strip, TabBar, Toast, useStrip } from './components/ui';
import { Cat } from './components/Cat';
import { News } from './components/News';
import { Dock } from './components/Dock';
import type { IconName } from './components/Icon';
import { called, Panels } from './components/Panels';
import { SideNav } from './components/Nav';
import { SheetHost } from './sheets/Sheets';
import { AlbumScreen } from './screens/Album';
import { Artist } from './screens/Artist';
import { Feed } from './screens/Feed';
import { Fiona } from './screens/Fiona';
import { Signs } from './screens/Signs';
import { Later } from './screens/Later';
import { Library } from './screens/Library';
import { Messages } from './screens/Messages';
import { Mic } from './screens/Mic';
import { MonthScreen } from './screens/Month';
import { Pick } from './screens/Pick';
import { Post } from './screens/Post';
import { Search } from './screens/Search';
import { SettingsScreen } from './screens/Settings';
import { SignIn } from './screens/SignIn';
import { Stats } from './screens/Stats';
import { Today } from './screens/Today';
import { Tracks } from './screens/Tracks';
import { Year } from './screens/Year';
import { AlbumPane } from './panels/Album';
import { FeedPane } from './panels/Feed';
import { AlbumsPane, StatsPane } from './panels/Library';
import { LogPane } from './panels/Log';
import { PostPane } from './panels/Post';
import { Rest } from './panels/Rest';
import { TalkPane } from './panels/Talk';
import { TodayPane } from './panels/Today';
import { openedFromSaved, useAuth } from './data/auth';

// Memoised: they redraw for their own data, not for every page change.
const TABS: { path: string; Screen: ComponentType }[] = [
  { path: '/today', Screen: memo(Today) },
  { path: '/feed', Screen: memo(Feed) },
  { path: '/library', Screen: memo(Library) },
  { path: '/stats', Screen: memo(Stats) },
  { path: '/later', Screen: memo(Later) }
];

/** The page a path opens on top of the tabs, if it's one of those. */
function pageFor(path: string): ReactNode {
  const [, page, ...rest] = path.split('/');
  let id = rest.join('/');
  try {
    id = decodeURIComponent(id);
  } catch { /* as it is */ }
  switch (page) {
    case 'post': return id && <Post key={id} logId={id} />;
    case 'album': return id && <AlbumScreen key={id} id={id} />;
    case 'artist': return id && <Artist key={id} name={id} />;
    case 'year': return <Year />;
    case 'tracks': return <Tracks />;
    case 'month': return <MonthScreen id={id} />;
    case 'settings': return <SettingsScreen />;
    case 'search': return <Search />;
    case 'pick': return <Pick />;
    case 'messages': return <Messages />;
    case 'mic': return <Mic />;
    case 'fiona': return id === 'signs' ? <Signs /> : <Fiona />;
    default: return null;
  }
}
const ICONS: Record<string, IconName> = { artist: 'mic', year: 'today', month: 'today', tracks: 'heart', search: 'search', mic: 'mic', fiona: 'cat' };
/** In a panel, the tabs are pages like any other. Some pages are drawn for a panel of any shape (src/panels). */
function inPanel(path: string): ReactNode {
  const [, page, ...rest] = path.split('/');
  const id = decodeURIComponent(rest.join('/'));
  if (page === 'post' && id) return <PostPane key={id} logId={id} />;
  if (page === 'log') return <LogPane />;
  switch (page) {
    case 'album': if (id) return <AlbumPane key={id} id={id} />; break;
    case 'feed': return <FeedPane />;
    case 'library': return <AlbumsPane />;
    case 'stats': return <StatsPane />;
    case 'messages': return <TalkPane />;
    case 'later': return <Later />;
    case 'pick': return <Pick />;
  }
  const any = pageFor(path);
  return any ? <Rest name={called(path)} icon={ICONS[page]}>{any}</Rest> : <TodayPane />;
}
/** These send you on to another page as soon as they open. */
const passing = (path: string, id: string | null) => path === '/notifications' || path === '/log' || (path === '/album' && !!id);

/** Moving to another page draws it at once, which React can't do in the middle of an effect. */
function soon(run: () => void): () => void {
  let on = true;
  queueMicrotask(() => on && run());
  return () => {
    on = false;
  };
}

export function App() {
  const { state, ready } = useData();
  const { path, params } = useRoute();
  const bp = useBreakpoint();
  const { status } = useAuth();
  const strip = useStrip();
  const beside = useCanDock();
  const docked = useDocked();
  const signedIn = status === 'in' && !!state.me;

  // #/notifications (the app was opened from a push) opens what's under the bell, over Today.
  useEffect(() => {
    if (path !== '/notifications' || !signedIn || !ready) return;
    if (demo) return setDemo(false, '#/notifications'); // it's about something real
    return soon(() => {
      replace('/today');
      openInbox();
    });
  }, [path, signedIn, ready]);

  // In the demo, on a computer: any page next to any other.
  const panels = signedIn && beside && canPanel();
  useLayoutEffect(() => {
    runPanels(panels);
    openLogsIn(panels ? (log) => { dismissToast(); openLog(log); } : null);
    return () => {
      runPanels(false);
      openLogsIn(null);
    };
  }, [panels]);

  // Where there's room for it, Messages is beside the page you're on.
  useEffect(() => allowDock(signedIn), [signedIn]);
  useEffect(() => {
    if (path !== '/messages' || !beside || !signedIn || panels) return;
    return soon(() => {
      setDock(true);
      replace('/today');
    });
  }, [path, beside, signedIn, panels]);

  // The number on the app's icon is what's new under the bell and in Messages.
  const unread = signedIn && ready && !demo ? unreadCount(state, state.me) + newTalk(state, state.me).length : null;
  useEffect(() => {
    if (unread !== null) void showUnread(unread);
  }, [unread]);
  // In the demo you can't see what your friend really does, so pushes come as if the app were closed.
  useEffect(() => (signedIn && !demo ? stayQuiet(state.me) : undefined), [signedIn, state.me]);

  // How the app gets used is only kept once you've said yes, and it asks once. Not in the tests, unless they're about this.
  const share = state.settings[account()]?.usage;
  useEffect(() => {
    if (status === 'loading' || (signedIn && !ready)) return;
    countFor(signedIn && share ? account() : null);
    if (signedIn) onReady(!isFresh());
  }, [status, signedIn, ready, share, state.me]);
  useEffect(() => onPage(path), [path]);
  useEffect(() => {
    if (!signedIn || !ready || demo || share !== undefined || (usingEmulator && !localStorage.getItem('rotation-ask'))) return;
    const t = window.setInterval(() => {
      // What this device has from last time may not know you've answered.
      if (!isFresh() || sheetOpen() || document.hidden || currentPath() !== '/today') return;
      window.clearInterval(t);
      openSheet({ kind: 'ask', title: 'Share your usage?', text: 'Taps, searches, speed and errors.\nNever what you write.', yes: 'Share', no: 'No thanks', onYes: () => setSetting('usage', true), onNo: () => setSetting('usage', false) });
    }, 1500);
    return () => window.clearInterval(t);
  }, [signedIn, ready, share]);

  // Links from before albums had a page of their own.
  useEffect(() => {
    const id = params.get('id');
    if (path === '/album' && id && signedIn) return soon(() => replace(`/album/${encodeURIComponent(id)}`));
  }, [path, params, signedIn]);

  // #/log links (reminders, bookmarks) open the log popup over Today.
  useEffect(() => {
    if (path !== '/log' || !signedIn || panels) return;
    const spec = {
      kind: 'log' as const,
      albumId: params.get('album') ?? undefined,
      date: params.get('date') ?? undefined,
      editId: params.get('edit') ?? undefined
    };
    return soon(() => {
      replace('/today');
      openSheet(spec);
    });
  }, [path, params, signedIn, panels]);

  // L opens the log popup from anywhere, and M opens Messages, unless you're typing.
  useEffect(() => {
    if (!signedIn) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k !== 'l' && k !== 'm') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]') || sheetOpen()) return;
      e.preventDefault();
      if (k === 'm') toggleTalk();
      else openSheet({ kind: 'log' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [signedIn]);

  // Ctrl+Z takes back what you pulled to another size, or what the message at the bottom can still undo: whichever was last.
  // Ctrl+Y and Ctrl+Shift+Z do a size again. What you typed since is for the field you're in.
  useEffect(() => {
    let typed = 0;
    const onInput = () => { typed = Date.now(); };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
      const again = k === 'y' || e.shiftKey;
      const [size, said] = [lastStep(), undoable()];
      if ((e.target as HTMLElement | null)?.closest('input:not([type=range]), textarea') && typed > Math.max(size, said)) return;
      if (!again && said > size) undoToast();
      else if (!step(!again)) return;
      e.preventDefault();
    };
    window.addEventListener('input', onInput, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('input', onInput, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Until Firebase says who this is (a moment on load), show nothing rather than flash the sign-in screen.
  if (status === 'loading') return <div className="app" />;
  if (!signedIn) return <div className="app"><SignIn /></div>;

  if (panels) {
    return (
      <div key={state.me}>
        <div className={`app ${bp}${strip ? ' has-strip' : ''} around`}>
          <SideNav />
          <Strip />
          <SheetHost />
          <Toast dark={false} />
        </div>
        <Panels pageFor={inPanel} />
      </div>
    );
  }

  const page = path === '/messages' && beside ? null : pageFor(path);
  const tab = page || passing(path, params.get('id')) || path === '/messages' ? null : TAB_PATHS.includes(path) ? path : '/today';
  const phone = bp === 'phone';

  return (
    <div className={`app ${bp}${strip ? ' has-strip' : ''}${phone && tab ? ' has-tabs' : ''}`} key={state.me}>
      {!phone && <SideNav />}
      <Tabs show={tab} />
      {page && <div className="screen">{page}</div>}
      {docked && <Dock />}
      <Strip />
      {phone && tab && <TabBar />}
      <SheetHost />
      <Toast dark={/^\/((album|post)\/|pick)/.test(path)} />
      <News on={ready && !demo} />
      <Cat />
    </div>
  );
}

/**
 * The tabs stay loaded once built, covers included, and only the one you're on is shown. The others are
 * built in the background shortly after the app opens, so the first visit is quick too. While hidden
 * they're idle: no effects, no redraws until you come back.
 */
function Tabs({ show }: { show: string | null }) {
  const { ready } = useData();
  const [built, setBuilt] = useState<string[]>([]);
  // Opening onto what was here last time: it's simply there, without an entrance.
  const [still] = useState(openedFromSaved ? show : null);
  if (show && !built.includes(show)) setBuilt([...built, show]);
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setBuilt(TAB_PATHS), 700);
    return () => window.clearTimeout(t);
  }, [ready]);

  return TABS.map(({ path, Screen }) => (path === show || built.includes(path)) && (
    <Activity key={path} mode={path === show ? 'visible' : 'hidden'}>
      <div className={path === still ? 'screen still' : 'screen'}><Screen /></div>
    </Activity>
  ));
}

// Kept tabs are hidden with display: none, which would replay their entrance animations on every visit.
// Each one plays once: when it ends, or is cut short by leaving, its element is marked as done.
const ONCE = new Set(['rv', 'pop']);
const played = (e: AnimationEvent) => {
  const el = e.target as HTMLElement;
  if (ONCE.has(e.animationName) && el.closest('.screen')) el.dataset.played = '';
};
document.addEventListener('animationend', played);
document.addEventListener('animationcancel', played);
