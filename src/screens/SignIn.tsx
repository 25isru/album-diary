import { useState } from 'react';
import { continueWithGoogle, signInAsTestAccount, TEST_ACCOUNTS, useAuth } from '../data/auth';
import { usingEmulator } from '../firebase';
import { Avatar } from '../components/ui';

export function SignIn() {
  const { status, error } = useAuth();
  const busy = status === 'busy';
  // Test mode: pick one of the emulator's Google accounts here instead of in Google's popup.
  const [choosing, setChoosing] = useState(false);
  return (
    <main className="page" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 32, paddingBottom: 'calc(var(--safe-bottom) + 32px)' }}>
      <div className="glow-wrap" style={{ width: 120, height: 120 }}>
        <div className="glow" style={{ left: 0, right: 0, top: 10, bottom: -10, background: 'linear-gradient(135deg, #FFB547, #7DA6FF)', opacity: 0.45, filter: 'blur(32px)' }} />
        <img src="./icon.svg" alt="" width={120} height={120} style={{ position: 'relative', borderRadius: 28 }} />
      </div>
      <div className="stack-8">
        <h1 className="h" style={{ fontSize: 40, lineHeight: '44px' }}>Rotation</h1>
        <p className="soft">One album a day, together.</p>
      </div>
      <div className="stack-12" style={{ alignSelf: 'stretch' }}>
        {choosing ? (
          <div className="stack-8 rise">
            <span className="caps" style={{ textAlign: 'left' }}>Choose an account</span>
            <div className="list">
              {TEST_ACCOUNTS.map((a) => (
                <button key={a.id} type="button" className="row" disabled={busy} onClick={() => void signInAsTestAccount(a)}>
                  <Avatar user={a.id} me={a.id} size={36} />
                  <span className="grow" style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                    <span style={{ fontWeight: 600 }}>{a.name}</span>
                    <span className="meta">{a.email}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
        <button type="button" className="btn btn-primary btn-block" disabled={busy} aria-busy={busy}
          onClick={() => (usingEmulator ? setChoosing(true) : void continueWithGoogle())}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
          Continue with Google
        </button>
        )}
        <p className="meta signin-error" role="alert">{error ?? ''}</p>
      </div>
    </main>
  );
}
