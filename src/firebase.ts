import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, browserSessionPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth
} from 'firebase/auth';
import {
  connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager
} from 'firebase/firestore';
import { wasSignedIn } from './data/saved';

const env = import.meta.env;

/** No project configured (or asked for): everything runs against the local emulators. */
export const usingEmulator = !env.VITE_FIREBASE_API_KEY || env.VITE_USE_EMULATORS === 'true';

const app = initializeApp(
  env.VITE_FIREBASE_API_KEY && !usingEmulator
    ? {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: env.VITE_FIREBASE_APP_ID
      }
    : { apiKey: 'demo-key', authDomain: 'demo-rotation.firebaseapp.com', projectId: 'demo-rotation' }
);

// The resolver is what opens Google's sign-in. On phones Firebase loads it from Google before it will say
// who you are, so once you're signed in it's left out and the app doesn't wait for it on every launch.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  popupRedirectResolver: wasSignedIn ? undefined : browserPopupRedirectResolver
});

// Real project: keep a copy on the device, so the app opens instantly and works offline.
// Emulator: memory only, so a restarted emulator never shows stale data.
export const db = initializeFirestore(app, {
  localCache: usingEmulator ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true
});

if (usingEmulator) {
  const host = env.VITE_EMULATOR_HOST || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}

// In development, editing this file reloads the page rather than running two copies of the sync side by side.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
