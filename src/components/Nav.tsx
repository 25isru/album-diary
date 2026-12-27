import type { MouseEvent } from 'react';
import { toggleTalk } from '../data/draft';
import { useDocked } from '../data/media';
import { closeSheet, inboxOpen, newTalk, openInbox, openSheet, unreadCount, useData, userName } from '../data/store';
import { forYou } from '../data/signs';
import { useCat } from '../data/cat';
import { useRoute } from '../router';
import { Icon } from './Icon';
import { Avatar, BellButton, FionaButton, fills, onTabClick, TABS, TalkButton, useTab } from './ui';

/** Whatever you go for in the menu, the notifications beside it close. Their own button only does that. */
const elsewhere = (e: MouseEvent) => {
  const on = (e.target as Element).closest('a, button');
  if (!on || !inboxOpen()) return;
  closeSheet();
  if (on.matches('[data-bell]')) e.stopPropagation();
};

/** Beside the page on computers (with words) and tablets (narrow). Phones use the tab bar instead. */
export function SideNav({ compact }: { compact: boolean }) {
  const { path } = useRoute();
  const { state, ready } = useData();
  const tab = useTab();
  const n = ready ? unreadCount(state, state.me) : 0;
  const said = ready ? newTalk(state, state.me).length : 0;
  const docked = useDocked();
  const cat = useCat();
  const sign = ready && forYou(state).length > 0;
  const openLog = () => openSheet({ kind: 'log' });
  const tabs = TABS.map((t) => {
    const on = tab.is(t.path);
    return (
      <a key={t.path} href={`#${tab.to(t.path)}`} className={compact ? 'rail-item' : 'side-item'} aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on && path === tab.to(t.path))}>
        <Icon name={t.icon} size={compact ? 25 : 23} filled={fills(t.icon, on)} stroke={on && t.icon === 'library' ? 0.7 : 2} />{t.label}
      </a>
    );
  });

  if (compact) {
    return (
      <nav className="rail" aria-label="Main" onClickCapture={elsewhere}>
        <button type="button" className="rail-log" aria-label="Log an album" title="Log an album (L)" onClick={openLog}><Icon name="plus" size={27} stroke={2.5} /></button>
        {tabs}
        <span className="grow" />
        {cat && <FionaButton />}
        <TalkButton />
        <BellButton />
        <a href="#/settings" className="ib" aria-label="Settings" aria-current={path === '/settings' ? 'page' : undefined}><Avatar /></a>
      </nav>
    );
  }

  return (
    <nav className="side" aria-label="Main" onClickCapture={elsewhere}>
      <a href="#/today" className="brand">Rotation</a>
      {tabs}
      <button type="button" className="btn side-log" title="Log an album (L)" onClick={openLog}><Icon name="plus" size={20} stroke={2.6} />Log an album</button>
      <span className="grow" />
      {cat && <a href="#/fiona" className="side-item" aria-current={path.startsWith('/fiona') ? 'page' : undefined}><Icon name="cat" size={23} />Fiona{sign && <i className="new" aria-hidden="true" />}</a>}
      <button type="button" className="side-item" aria-label={said ? `Messages, ${said} new` : 'Messages'} aria-expanded={docked} title="Messages (M)" onClick={toggleTalk}>
        <Icon name="chat" size={23} />Messages{said > 0 && <i className="new" aria-hidden="true" />}
      </button>
      <button type="button" className="side-item" data-bell="" aria-label={n ? `Notifications, ${n} new` : 'Notifications'} onClick={openInbox}>
        <Icon name="bell" size={23} />Notifications{n > 0 && <i className="new" aria-hidden="true" />}
      </button>
      <a href="#/settings" className="side-item" aria-current={path === '/settings' ? 'page' : undefined}>
        <Avatar size={26} /><span className="ellipsis">{userName(state.me)}</span>
      </a>
    </nav>
  );
}
