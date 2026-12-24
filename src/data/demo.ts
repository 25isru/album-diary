// The demo: Rotation as it could look on 30 June 2027, with half a year of albums from both of you. Settings turns
// it on. It's made up on this device each time the app opens. Nothing is read from Firestore or written to it, so
// your real logs are untouched, and anything you change in it is gone the next time.

const KEY = 'rotation-demo';
function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Is the demo on? Set for as long as the page is open: switching starts the app again, so the two never mix. */
export const demo = read();

export function forgetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: it was never on */
  }
}

export function setDemo(on: boolean, open = '#/today') {
  forgetDemo();
  try {
    if (on) localStorage.setItem(KEY, '1');
  } catch {
    return; // storage blocked: there's no way to remember it
  }
  history.replaceState(history.state, '', `${location.pathname}${location.search}${open}`);
  location.reload();
}

/** The time it is in the app: now, or this time of day on the demo's day. */
export function clock(): Date {
  const d = new Date();
  if (demo) d.setFullYear(2027, 5, 30);
  return d;
}
