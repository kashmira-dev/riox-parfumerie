import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// ─── Paste your Firebase keys here (or set VITE_FIREBASE_* in .env) ─────────
const firebaseConfig = {
  apiKey: 'AIzaSyCxASJ6YqMbzfGIdmrBj5b5UfN5kBLMQ78',
  authDomain: 'riox-parfumerie.firebaseapp.com',
  projectId: 'riox-parfumerie',
  storageBucket: 'riox-parfumerie.firebasestorage.app',
  messagingSenderId: '272802714696',
  appId: '1:272802714696:web:964f64a30c7dd70315747d',
  measurementId: 'G-Z42511SGKQ',
};

export const isFirebaseConfigured =
  !firebaseConfig.apiKey.startsWith('PASTE_') &&
  !firebaseConfig.projectId.startsWith('PASTE_');

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    try {
      authInstance = initializeAuth(app, {
        persistence: [browserLocalPersistence, indexedDBLocalPersistence],
      });
    } catch {
      authInstance = getAuth(app);
    }
    dbInstance = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
    storageInstance = getStorage(app);
  } catch (e) {
    console.error('Firebase init failed', e);
  }
}

export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;

export const authPersistenceReady: Promise<void> = auth
  ? setPersistence(auth, browserLocalPersistence).catch((error) => {
      console.warn('Firebase local persistence setup failed', error);
    })
  : Promise.resolve();
