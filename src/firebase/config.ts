import type { FirebaseOptions } from 'firebase/app';

/**
 * Configurazione del progetto Firebase (console Firebase → Impostazioni progetto → App web).
 * Non è un segreto: per le app web questi valori sono pubblici per natura.
 * La protezione dei dati è garantita dalle regole di sicurezza (firestore.rules).
 * Se FIREBASE_CONFIG è null l'app funziona in modalità locale, senza accesso.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = null;

/** Unico indirizzo con diritti di amministrazione (deve coincidere con firestore.rules). */
export const ADMIN_EMAIL: string = '';
