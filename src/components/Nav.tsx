import type { CSSProperties, MouseEvent } from 'react';
import { knownAlbum } from '../data/albums';
import { toggleTalk } from '../data/draft';
import { NAV_ICONS, NAV_WORDS, navRange, setNavWidth, useCanDock, useDocked, useNavWidth } from '../data/media';
import { closeSheet, inboxOpen, newTalk, openInbox, openSheet, unreadCount, useData, userName } from '../data/store';
import { useWriting } from '../data/panels';
import { forYou } from '../data/signs';
import { useCat } from '../data/cat';
import { useRoute } from '../router';
import { Cover } from './Cover';
import { Edge } from './Edge';
import { Icon } from './Icon';
import { Avatar, fills, onTabClick, TABS, useTab } from './ui';

/** Whatever you go for in the menu, the notifications beside it close. Their own button only does that. */
const elsewhere = (e: MouseEvent) => {
  const on = (e.target as Element).closest('a, button');
  if (!on || !inboxOpen()) return;
  closeSheet();
  if (on.matches('[data-bell]')) e.stopPropagation();
};

/** Beside the page on tablets and computers. Pull its edge: the words go from under the icons to beside them. Phones use the tab bar instead. */
export function SideNav() {
  const { path } = useRoute();
  const { state, ready } = useData();
  const tab = useTab();
  const w = useNavWidth();
  const n = ready ? unreadCount(state, state.me) : 0;
  const said = ready ? newTalk(state, state.me).length : 0;
  const docked = useDocked();
  const beside = useCanDock();
  const cat = useCat();
  // The album you're writing about in a panel has the place of the plus.
  const writing = useWriting();
  const about = knownAlbum(writing.albumId ?? state.logs.find((l) => l.id === writing.editId)?.albumId ?? '');
  const sign = ready && forYou(state).length > 0;
  // From only icons (0) to room for all the words (1).
  const k = Math.min(1, Math.max(0, (w - NAV_ICONS) / (NAV_WORDS - NAV_ICONS)));
  const icons = k < 0.5;
  const item = icons ? 'nav-item rail-item' : 'nav-item side-item';
  const low = `${item} low`;
  const hint = (t: string) => (icons ? t : undefined);
  const dot = <i className="new" aria-hidden="true" />;

  return (
    <>
      <nav className={`main-nav ${icons ? 'rail' : 'side'}`} aria-label="Main" onClickCapture={elsewhere} style={{ '--k': k } as CSSProperties}>
        {k > 0 && <a href="#/today" className="brand" tabIndex={icons ? -1 : undefined}>Rotation</a>}
        {TABS.map((t) => {
          const on = tab.is(t.path);
          return (
            <a key={t.path} href={`#${tab.to(t.path)}`} className={item} data-word={t.label} aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on && path === tab.to(t.path))}>
              <Icon name={t.icon} size={24} filled={fills(t.icon, on)} stroke={on && t.icon === 'library' ? 0.7 : 2} /><span>{t.label}</span>
            </a>
          );
        })}
        <button type="button" className={`btn side-log${about ? ' about' : ''}`} title={about ? about.title : 'Log an album (L)'} onClick={() => openSheet({ kind: 'log' })}>{about ? <Cover album={about} size={icons ? 52 : 46} /> : <Icon name="plus" size={20} stroke={2.6} />}<span className={about ? 'ellipsis' : undefined}>{about ? about.title : 'Log an album'}</span></button>
        <span className="grow" />
        {cat && <a href="#/fiona" className={low} title={hint('Fiona')} aria-label={sign ? 'Fiona, a new sign' : 'Fiona'} aria-current={path.startsWith('/fiona') ? 'page' : undefined}><Icon name="cat" size={24} /><span>Fiona</span>{sign && dot}</a>}
        <button type="button" className={low} aria-label={said ? `Messages, ${said} new` : 'Messages'} aria-expanded={docked || undefined} data-goes="/messages" title={beside ? 'Messages (M)' : hint('Messages')} onClick={toggleTalk}>
          <Icon name="chat" size={24} /><span>Messages</span>{said > 0 && dot}
        </button>
        <button type="button" className={low} data-bell="" title={hint('Notifications')} aria-label={n ? `Notifications, ${n} new` : 'Notifications'} onClick={openInbox}>
          <Icon name="bell" size={24} /><span>Notifications</span>{n > 0 && dot}
        </button>
        <a href="#/settings" className={low} title={hint('Settings')} aria-label="Settings" aria-current={path === '/settings' ? 'page' : undefined}><Avatar size={26} /><span className="ellipsis">{userName(state.me)}</span></a>
      </nav>
      <NavEdge w={w} />
    </>
  );
}

function NavEdge({ w }: { w: number }) {
  const [least, most] = navRange();
  return most > least ? <Edge className="nav-edge" size={w} range={[least, most]} label="How wide the menu is" onPull={setNavWidth} onReset={() => setNavWidth(undefined)} /> : null;
}
