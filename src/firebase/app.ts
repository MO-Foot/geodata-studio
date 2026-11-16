import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { initializeFirestore, type Firestore } from 'firebase/firestore';
import { FIREBASE_CONFIG } from './config';

export const firebaseEnabled = FIREBASE_CONFIG != null && import.meta.env.VITE_NO_FIREBASE !== '1' && import.meta.env.VITE_BACKEND !== 'server';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function fb() {
  if (!FIREBASE_CONFIG) throw new Error('Firebase non è configurato.');
  if (!app) {
    app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  return { app: app!, auth: auth!, db: db! };
}

/** Messaggi d'errore di Firebase in italiano. */
export function fbError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Email o password non corrette.',
    'auth/wrong-password': 'Email o password non corrette.',
    'auth/user-not-found': 'Email o password non corrette.',
    'auth/invalid-email': 'L\'indirizzo email non è valido.',
    'auth/email-already-in-use': 'Esiste già un utente con questo indirizzo email.',
    'auth/weak-password': 'La password deve avere almeno 6 caratteri.',
    'auth/too-many-requests': 'Troppi tentativi. Attendi qualche minuto e riprova.',
    'auth/network-request-failed': 'Connessione assente o instabile. Riprova.',
    'auth/requires-recent-login': 'Per sicurezza esci, rientra e ripeti l\'operazione.',
    'auth/user-disabled': 'Questo account è stato disattivato.',
    'permission-denied': 'Operazione non consentita per il tuo account.',
    'unavailable': 'Il servizio non è raggiungibile al momento. Riprova.',
  };
  return map[code] ?? (e instanceof Error ? e.message : 'Errore sconosciuto.');
}
