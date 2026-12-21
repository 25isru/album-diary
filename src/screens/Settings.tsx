import { resetDemo, setSetting, toast, useStore, userName } from '../data/store';
import { signOutOfGoogle, useAuth } from '../data/auth';
import type { Settings } from '../data/types';
import { back, replace } from '../router';
import { resetPrefs } from '../data/prefs';
import { Icon } from '../components/Icon';
import { Avatar } from '../components/ui';

export function SettingsScreen() {
  const { state } = useStore();
  const { email } = useAuth();
  const me = state.me;
  const s = state.settings[me];

  const Toggle = ({ k, label }: { k: 'notifyLogs' | 'notifyPicks' | 'notifySocial'; label: string }) => (
    <div className="row compact" style={{ cursor: 'default' }}>
      <span className="grow" id={`t-${k}`}>{label}</span>
      <button type="button" role="switch" className="toggle" aria-labelledby={`t-${k}`} aria-checked={s[k]} onClick={() => setSetting(k, !s[k] as Settings[typeof k])} />
    </div>
  );

  return (
    <>
      <main className="page no-tabs" style={{ paddingTop: 'calc(var(--safe-top) + 60px)' }}>
        <div className="row-12" style={{ marginTop: 8 }}>
          <Avatar user={me} me={me} size={56} />
          <div className="stack-4" style={{ gap: 0 }}>
            <span className="h">{userName(me)}</span>
            <span className="meta">{email}</span>
          </div>
        </div>

        <section className="section" aria-label="Notifications">
          <span className="caps">Notifications</span>
          <div className="list">
            <label className="row compact" style={{ cursor: 'default' }}>
              <span className="grow">Daily reminder</span>
              <input type="time" className="field" value={s.reminder} onChange={(e) => setSetting('reminder', e.target.value || '19:00')}
                style={{ width: 'auto', height: 36, padding: '0 12px', borderRadius: 12 }} />
            </label>
            <Toggle k="notifyLogs" label={`When ${userName(me === 'deandra' ? 'alex' : 'deandra')} logs`} />
            <Toggle k="notifyPicks" label="Picks for you" />
            <Toggle k="notifySocial" label="Likes and comments" />
          </div>
        </section>

        <section className="section" aria-label="Demo">
          <span className="caps">Demo</span>
          <div className="list">
            <button type="button" className="row compact" onClick={() => { resetDemo('full'); resetPrefs(); toast('Demo reset to 12 January'); replace('/today'); }}>
              <Icon name="undo" size={20} /><span className="grow">Reset demo data</span>
            </button>
            <button type="button" className="row compact" onClick={() => { resetDemo('empty'); resetPrefs(); toast('Starting fresh on 1 January'); replace('/today'); }}>
              <Icon name="calendar" size={20} /><span className="grow">Start from day one</span>
            </button>
          </div>
        </section>

        <section className="section">
          <div className="list">
            <button type="button" className="row compact" onClick={() => void signOutOfGoogle()} style={{ color: '#FF8A80' }}>
              <span className="grow">Sign out</span>
            </button>
          </div>
        </section>
      </main>
      <header className="frost-header" style={{ paddingBottom: 8 }}>
        <div className="top-row" style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="icon-btn quiet" aria-label="Back" onClick={() => back()} style={{ marginLeft: -4 }}>
            <Icon name="chevronLeft" size={20} stroke={2} />
          </button>
          <h1 className="h">Settings</h1>
        </div>
      </header>
    </>
  );
}
