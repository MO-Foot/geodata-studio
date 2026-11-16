import { doc, getDoc, setDoc } from 'firebase/firestore';
import { fb, firebaseEnabled } from '../firebase/app';
import { projectStore } from './projects';
import { api, serverMode } from '../server/api';

/**
 * Preferenze personali salvate online (prefs/{uid}) quando l'utente è collegato,
 * altrimenti nel browser.
 */
const LOCAL = 'geodata-studio:prefs:v1';

export async function loadPref<T>(key: string): Promise<T | undefined> {
  if (serverMode && projectStore.currentUid) {
    const all = await api<Record<string, unknown>>('GET', '/prefs').catch(() => ({}) as Record<string, unknown>);
    if (all[key] !== undefined) return all[key] as T;
  }
  const uid = projectStore.currentUid;
  if (firebaseEnabled && uid) {
    const snap = await getDoc(doc(fb().db, 'prefs', uid)).catch(() => null);
    const v = snap?.exists() ? (snap.data()[key] as T | undefined) : undefined;
    if (v !== undefined) return v;
  }
  try {
    return (JSON.parse(localStorage.getItem(LOCAL) ?? '{}') as Record<string, T>)[key];
  } catch {
    return undefined;
  }
}

export async function savePref<T>(key: string, value: T): Promise<void> {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL) ?? '{}') as Record<string, unknown>;
    all[key] = value;
    localStorage.setItem(LOCAL, JSON.stringify(all));
  } catch {
    /* archivio del browser non disponibile */
  }
  const uid = projectStore.currentUid;
  if (serverMode && uid) await api('PUT', `/prefs/${key}`, { value });
  if (firebaseEnabled && uid) await setDoc(doc(fb().db, 'prefs', uid), { [key]: value }, { merge: true });
}
