import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { fillScreen, followKeyboard, typesOnScreen } from './data/keyboard';
import { startServiceWorker } from './data/push';
import './fonts.css';
import './styles.css';

// One address for the app: Google sign-in from the Home Screen only works on the sign-in domain, and push
// is set up per address. Hosting also answers on <project>.web.app, which goes to <project>.firebaseapp.com.
// Test links (<project>--<name>.web.app) stay where they are.
const home = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
if (import.meta.env.PROD && home && location.hostname.endsWith('.web.app') && !location.hostname.includes('--') && location.hostname !== home) {
  location.replace(`https://${home}${location.pathname}${location.search}${location.hash}`);
}

startServiceWorker();
followKeyboard();
fillScreen();
// A computer checks what you write against its own language: every word in another one gets a red line.
if (!typesOnScreen) document.documentElement.spellcheck = false;

// Titles are measured to fill their place (fit.ts), so the title font comes first. It's kept on the device after the first
// visit. On a slow connection the app doesn't wait for it, and measures again once it's here.
const root = createRoot(document.getElementById('root')!);
const show = (key: string) => root.render(<StrictMode><App key={key} /></StrictMode>);
const font = document.fonts.load("700 40px 'Bricolage Grotesque'").then(() => true, () => true);
void Promise.race([font, new Promise<false>((r) => { setTimeout(() => r(false), 900); })]).then((ready) => {
  show(ready ? 'ready' : 'early');
  if (!ready) void font.then(() => show('ready'));
});
