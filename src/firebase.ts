import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';

const env = import.meta.env;

/** No project configured yet (or asked for): everything runs against the local emulators. */
export const usingEmulator = !env.VITE_FIREBASE_API_KEY || env.VITE_USE_EMULATORS === 'true';

const app = initializeApp(
  env.VITE_FIREBASE_API_KEY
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

export const auth = getAuth(app);

if (usingEmulator) {
  connectAuthEmulator(auth, `http://${env.VITE_AUTH_EMULATOR_HOST || '127.0.0.1:9099'}`, { disableWarnings: true });
}
