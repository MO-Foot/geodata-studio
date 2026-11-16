import type { FirebaseOptions } from 'firebase/app';

/**
 * Configurazione del progetto Firebase (console Firebase → Impostazioni progetto → App web).
 * Non è un segreto: per le app web questi valori sono pubblici per natura.
 * La protezione dei dati è garantita dalle regole di sicurezza (firestore.rules).
 * Se FIREBASE_CONFIG è null l'app funziona in modalità locale, senza accesso.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyAofguNkOeKrkcKYqSjTFujDRgcTaPchJU',
  authDomain: 'geodata-studio.firebaseapp.com',
  projectId: 'geodata-studio',
  storageBucket: 'geodata-studio.firebasestorage.app',
  messagingSenderId: '344934950170',
  appId: '1:344934950170:web:c0215d68c0040b9dc3b8a3',
};

/**
 * Codice utente (UID) dell'unico amministratore: deve coincidere con firestore.rules.
 * Si usa l'UID e non l'email per non pubblicare indirizzi personali nel repository.
 */
export const ADMIN_UID: string = 'Y7xJLDwUIUQchxv2LsRd3SwaM1z1';
