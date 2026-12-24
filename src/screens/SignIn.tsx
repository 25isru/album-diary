import { useState } from 'react';
import { continueWithGoogle, signInAsTestAccount, TEST_ACCOUNTS, useAuth } from '../data/auth';
import { usingEmulator } from '../firebase';
import { AMBER, toneVars } from '../data/tone';
import { WALL } from '../data/wall';
import { GoogleIcon } from '../components/Icon';

export function SignIn() {
  const { status, error, other } = useAuth();
  const busy = status === 'busy';
  // Test mode: pick one of the emulator's Google accounts here instead of in Google's popup.
  const [choosing, setChoosing] = useState(false);
  const px = window.devicePixelRatio > 1.5 ? 300 : 160;
  return (
    <main className="sign-in">
      <section className="tone" style={toneVars(AMBER)}>
        <h1 className="title">Rotation</h1>
        <p>One album a day, together.</p>
        {choosing ? <div className="sign-btns">{TEST_ACCOUNTS.map((a) => <button key={a.id} type="button" className="btn ink" disabled={busy} onClick={() => void signInAsTestAccount(a)}>{a.name}</button>)}</div>
          : <button type="button" className="btn ink" disabled={busy} aria-busy={busy} onClick={() => (usingEmulator ? setChoosing(true) : void continueWithGoogle())}>{busy ? 'Signing in' : <><GoogleIcon />{other ? 'Use another account' : 'Continue with Google'}</>}</button>}
        {error && <p role="alert">{error}</p>}
      </section>
      <div className="sign-wall" aria-hidden="true">{WALL.map((p) => <img key={p} src={`${p}${px}x${px}bb.jpg`} alt="" draggable={false} />)}</div>
    </main>
  );
}
