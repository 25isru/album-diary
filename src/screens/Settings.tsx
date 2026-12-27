import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { signOutOfGoogle, useAuth } from '../data/auth';
import { setCat, useCat } from '../data/cat';
import { YEAR_START } from '../data/dates';
import { demo, setDemo } from '../data/demo';
import { fitTitle } from '../data/fit';
import { deviceName, useSize } from '../data/media';
import { usePush } from '../data/push';
import { defaultSettings, friendName, openSheet, setName, setSetting, todayKey, useData, userName } from '../data/store';
import { AMBER, toneVars } from '../data/tone';
import { back, go } from '../router';
import { useSplit } from '../components/Edge';
import { Icon } from '../components/Icon';
import { BackBar, Page } from '../components/Page';
import { Switch } from '../components/ui';

export function SettingsScreen() {
  const { state } = useData();
  const { email } = useAuth();
  const { bp, w } = useSize();
  const [left, line] = useSplit('settings', w, 'How wide your name is', [340, 420], 440);
  const me = state.me;
  const s = state.settings[me] ?? defaultSettings();
  const push = usePush(me);
  const cat = useCat();
  const [typing, setTyping] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const name = typing ?? userName(me);

  const edit = () => {
    flushSync(() => setTyping(userName(me)));
    input.current!.focus();
    input.current!.select();
  };
  const done = () => {
    if (typing?.trim()) setName(typing.trim());
    setTyping(null);
  };
  const signOut = () => openSheet({ kind: 'ask', title: 'Sign out?', yes: 'Sign out', no: 'Stay', danger: true, onYes: () => void signOutOfGoogle() });

  // Plain functions, not components: one made in here would be new on every render, and its field would lose focus.
  const row = (label: string, end: ReactNode, sub?: ReactNode) => (
    <div className="set-row"><span>{label}{sub && <span className="sub">{sub}</span>}</span><span className="set-end">{end}</span></div>
  );
  const toggle = (k: 'notifyLogs' | 'notifyTalk' | 'notifySocial' | 'notifySigns', label: string, can = true) => row(label, <Switch label={label} on={can && s[k]} disabled={!can} onChange={() => setSetting(k, !s[k])} />);
  const reminder = (time: 'morning' | 'evening', on: 'morningOn' | 'eveningOn', label: string, fallback: string, sub?: string) => row(label, (
    <>
      <input type="time" className="time" aria-label={`${label}, time`} value={s[time]} disabled={!s[on]} onChange={(e) => setSetting(time, e.target.value || fallback)} />
      <Switch label={label} on={s[on]} onChange={() => setSetting(on, !s[on])} />
    </>
  ), sub);
  const why = { install: 'Add Rotation to your Home Screen first', unsupported: 'Not available in this browser', blocked: 'Turned off in your settings', loading: '' }[push.status as 'install' | 'unsupported' | 'blocked' | 'loading'];
  const friend = friendName();
  const rows = (
    <div className="set-rows">
      {row(`On this ${deviceName()}`, (push.status === 'on' || push.status === 'off') && <Switch label={`Notifications on this ${deviceName()}`} on={push.status === 'on'} busy={push.busy} onChange={push.toggle} />, why)}
      {toggle('notifyLogs', `When ${friend} logs`)}
      {toggle('notifyTalk', 'Messages')}
      {toggle('notifySocial', 'Likes')}
      {/* Nobody hears about signs before the year. And without Fiona there's no one to bring them. */}
      {todayKey() >= YEAR_START && toggle('notifySigns', `Signs from ${friend}`, cat)}
      {reminder('morning', 'morningOn', 'Morning reminder', '09:00')}
      {reminder('evening', 'eveningOn', 'Evening reminder', '21:00', 'Unless you’ve logged')}
      <button type="button" className="set-row" onClick={() => openSheet({ kind: 'play' })}><span>Play in</span><span className="set-end soft">{s.playIn || 'Choose'}<Icon name="down" size={15} stroke={2.4} /></span></button>
      {row('Fiona', <Switch label="Fiona" on={cat} onChange={() => { setCat(!cat); setSetting('cat', !cat); }} />)}
      {!demo && row('Share usage', <Switch label="Share usage" on={!!s.usage} onChange={() => setSetting('usage', !s.usage)} />, 'Taps, searches, speed and errors')}
      <button type="button" className="set-row" onClick={() => go('/mic')}><span>Microphone<span className="sub">Try it, nothing is kept</span></span><Icon name="right" size={18} /></button>
      {row('Demo', <Switch label="Demo" on={demo} onChange={() => setDemo(!demo)} />, 'A whole year of made-up logs')}
      {bp !== 'desktop' && <button type="button" className="set-row danger" onClick={signOut}>Sign out</button>}
    </div>
  );

  // The name fits on one line, also while it's being typed.
  const big = (width: number, max: number) => {
    const { size, line } = fitTitle(name || ' ', width, Math.round(max * 1.04), max, { min: 20, lh: 1.04, track: -0.04 });
    const style = { fontSize: size, lineHeight: `${line}px`, height: Math.round(max * 1.04) };
    return typing === null ? <h1 className="title set-name" style={style}>{name}</h1>
      : <input ref={input} className="title set-name" style={style} aria-label="Your name" value={typing} maxLength={40} autoComplete="given-name" enterKeyHint="done" onChange={(e) => setTyping(e.target.value)} onBlur={done} onKeyDown={(e) => (e.key === 'Enter' ? e.currentTarget.blur() : e.key === 'Escape' && setTyping(null))} />;
  };
  // Tapping Done takes the focus from the field first, which saves it.
  const change = <button type="button" className="text-btn" onPointerDown={(e) => typing !== null && e.preventDefault()} onClick={() => (typing === null ? edit() : done())}>{typing === null ? 'Edit' : 'Done'}</button>;

  if (bp === 'desktop') {
    return (
      <Page noTabs className="set-wide" left={left}>
        <section className="set-me tone" style={toneVars(AMBER)}>{big(left - 56, 92)}<p>{email}</p><div className="set-acts">{change}<button type="button" className="text-btn" onClick={signOut}>Sign out</button></div></section>
        {rows}
        {line}
      </Page>
    );
  }
  if (bp === 'tablet') {
    return (
      <Page noTabs barColor={AMBER}>
        <section className="set-me tone" style={toneVars(AMBER)}>{big(w - 52, 92)}<div className="set-acts"><p>{email}</p>{change}</div></section>
        {rows}
      </Page>
    );
  }
  return (
    <Page noTabs barColor={AMBER} past={70} bar={<BackBar title={userName(me)} late onBack={() => back()}>{change}</BackBar>}>
      <section className="set-me tone" style={toneVars(AMBER)}>{big(w - 32, 60)}<p>{email}</p></section>
      {rows}
    </Page>
  );
}
