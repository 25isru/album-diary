interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  /** "true" to use the local emulators even when a real project is configured. */
  readonly VITE_USE_EMULATORS?: string;
  readonly VITE_AUTH_EMULATOR_HOST?: string;
}
/** SHA-256 of each member's email (lowercase) → who they are. Built from ROTATION_MEMBERS. */
declare const __MEMBERS__: Record<string, 'alex' | 'deandra'>;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
