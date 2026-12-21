import { openSheet, unreadCount, useStore, userName } from '../data/store';
import { useRoute } from '../router';
import { Icon } from './Icon';
import { Avatar, onTabClick, TABS } from './ui';

const MARK = `${import.meta.env.BASE_URL}icon.svg`;

/** Desktop sidebar (full) or tablet rail (compact). Phones use the tab bar instead. */
export function SideNav({ compact }: { compact: boolean }) {
  const { path } = useRoute();
  const { state } = useStore();
  const me = state.me;
  const n = unreadCount(state, me);
  const openLog = () => openSheet({ kind: 'log' });
  const openInbox = () => openSheet({ kind: 'notifications', since: state.lastSeen[me] });
  const inboxLabel = n ? `Notifications, ${n} new` : 'Notifications';

  if (compact) {
    return (
      <nav className="rail" aria-label="Main">
        <img className="mark" src={MARK} alt="Rotation" width={32} height={32} />
        <button type="button" className="rail-log" aria-label="Log an album" title="Log an album (L)" onClick={openLog}>
          <Icon name="plus" size={26} stroke={2.2} />
        </button>
        {TABS.map((t) => {
          const on = path === t.path;
          return (
            <a key={t.path} href={`#${t.path}`} className="rail-item" aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on)}>
              <span className="ind"><Icon name={t.icon} size={22} filled={on && t.icon === 'later'} /></span>
              {t.short}
            </a>
          );
        })}
        <span className="grow" />
        <button type="button" className="rail-item" aria-label={inboxLabel} title="Notifications" onClick={openInbox}>
          <span className="ind"><Icon name="bell" size={22} />{n > 0 && <span className="badge" aria-hidden="true">{n}</span>}</span>
        </button>
        <a href="#/settings" className="rail-me" aria-label="Settings" aria-current={path === '/settings' ? 'page' : undefined}>
          <Avatar user={me} me={me} size={32} />
        </a>
      </nav>
    );
  }

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand"><img src={MARK} alt="" width={32} height={32} />Rotation</div>
      <button type="button" className="btn btn-primary side-log" onClick={openLog}>
        <Icon name="plus" size={20} stroke={2.2} />Log an album<kbd aria-hidden="true">L</kbd>
      </button>
      {TABS.map((t) => {
        const on = path === t.path;
        return (
          <a key={t.path} href={`#${t.path}`} className="side-item" aria-current={on ? 'page' : undefined} onClick={(e) => onTabClick(e, on)}>
            <Icon name={t.icon} size={22} filled={on && t.icon === 'later'} />{t.label}
          </a>
        );
      })}
      <button type="button" className="side-item" aria-label={inboxLabel} onClick={openInbox}>
        <Icon name="bell" size={22} />Notifications{n > 0 && <span className="count" aria-hidden="true">{n}</span>}
      </button>
      <a href="#/settings" className="side-me" aria-current={path === '/settings' ? 'page' : undefined}>
        <Avatar user={me} me={me} size={32} />
        <span className="grow ellipsis" style={{ fontWeight: 600 }}>{userName(me)}</span>
        <Icon name="gear" size={20} />
      </a>
    </nav>
  );
}
