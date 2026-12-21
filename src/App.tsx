import { useEffect, useRef, type CSSProperties } from 'react';
import { openSheet, useStore } from './data/store';
import { useBreakpoint } from './data/media';
import { replace, TAB_PATHS, useRoute } from './router';
import { TabBar, Toast } from './components/ui';
import { SideNav } from './components/Nav';
import { SheetHost } from './sheets/Sheets';
import { Today } from './screens/Today';
import { Feed } from './screens/Feed';
import { Later } from './screens/Later';
import { Stats } from './screens/Stats';
import { Search } from './screens/Search';
import { Post } from './screens/Post';
import { SettingsScreen } from './screens/Settings';
import { SignIn } from './screens/SignIn';
import { useAuth } from './data/auth';

// Content width per page on tablet and desktop.
const WIDE = ['/today', '/stats', '/later'];

export function App() {
  const { state, ui } = useStore();
  const { path, params } = useRoute();
  const bp = useBreakpoint();
  const { status } = useAuth();
  const sheetOpen = useRef(false);
  sheetOpen.current = !!ui.sheet;

  // Old #/log links (reminders, bookmarks) open the log popup over Today.
  useEffect(() => {
    if (path !== '/log' || !state.signedIn) return;
    const spec = {
      kind: 'log' as const,
      albumId: params.get('album') ?? undefined,
      date: params.get('date') ?? undefined,
      editId: params.get('edit') ?? undefined
    };
    replace('/today');
    openSheet(spec);
  }, [path, params, state.signedIn]);

  // L opens the log popup from anywhere, unless you're typing.
  useEffect(() => {
    if (!state.signedIn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'l' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]') || sheetOpen.current) return;
      e.preventDefault();
      openSheet({ kind: 'log' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.signedIn]);

  // Until Firebase says who this is (a moment on load), show nothing rather than flash the sign-in screen.
  if (status === 'loading') return <div className="app" />;
  if (status !== 'in' || !state.signedIn) return <div className="app"><SignIn /></div>;

  let screen;
  if (path === '/today') screen = <Today />;
  else if (path === '/feed') screen = <Feed />;
  else if (path === '/later') screen = <Later />;
  else if (path === '/stats') screen = <Stats />;
  else if (path === '/search') screen = <Search />;
  else if (path.startsWith('/post/')) screen = <Post key={path} logId={path.slice(6)} />;
  else if (path === '/settings') screen = <SettingsScreen />;
  else screen = <Today />;

  const pageMax = path === '/feed' ? 1020 : WIDE.includes(path) ? 1112 : 640;

  return (
    <div className={`app ${bp}`} key={state.me} style={{ '--page-max': `${pageMax}px` } as CSSProperties}>
      {bp !== 'phone' && <SideNav compact={bp === 'tablet'} />}
      {screen}
      {bp === 'phone' && TAB_PATHS.includes(path) && <TabBar />}
      <SheetHost />
      <Toast />
    </div>
  );
}
