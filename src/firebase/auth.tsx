import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { localProjects, projectStore } from '../store/projects';
import { fb, fbError, firebaseEnabled } from './app';
import { ADMIN_UID } from './config';
import { FirestoreProjectStore } from './projects';
import { api, serverMode } from '../server/api';
import { ServerProjectStore } from '../server/projects';

export interface Member {
  uid: string;
  email: string;
  name: string;
  isAdmin: boolean;
}

export type AuthState =
  | { status: 'local' } // Firebase non configurato: tutto resta nel browser
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'inactive'; email: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; member: Member };

const Ctx = createContext<AuthState>({ status: 'local' });

export function isAdminUid(uid: string | null | undefined) {
  return !!uid && !!ADMIN_UID && uid === ADMIN_UID;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(firebaseEnabled || serverMode ? { status: 'loading' } : { status: 'local' });

  // Modalità server proprio: la sessione è un cookie gestito dal server
  useEffect(() => {
    if (!serverMode) return;
    const check = async () => {
      try {
        const member = await api<Member>('GET', '/me');
        projectStore.setBackend(new ServerProjectStore(member.uid));
        setState({ status: 'ready', member });
      } catch (e) {
        projectStore.setBackend(localProjects);
        const status = (e as { status?: number }).status;
        setState(status === 401 ? { status: 'signedOut' } : { status: 'error', message: (e as Error).message });
      }
    };
    void check();
    window.addEventListener('geodata:auth', check);
    return () => window.removeEventListener('geodata:auth', check);
  }, []);

  useEffect(() => {
    if (!firebaseEnabled) return;
    const { auth, db } = fb();
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        projectStore.setBackend(localProjects);
        setState({ status: 'signedOut' });
        return;
      }
      try {
        const email = user.email ?? '';
        const admin = isAdminUid(user.uid);
        const ref = doc(db, 'users', user.uid);
        let snap = await getDoc(ref).catch(() => null);
        if (admin && !snap?.exists()) {
          await setDoc(ref, { email: email.toLowerCase(), name: 'Amministratore', role: 'admin', active: true, createdAt: serverTimestamp() });
          snap = await getDoc(ref);
        }
        const data = snap?.exists() ? snap.data() : null;
        if (!admin && (!data || data.active !== true)) {
          projectStore.setBackend(localProjects);
          setState({ status: 'inactive', email });
          return;
        }
        const member: Member = { uid: user.uid, email, name: (data?.name as string) || email, isAdmin: admin };
        projectStore.setBackend(new FirestoreProjectStore(db, user.uid, member.name));
        setState({ status: 'ready', member });
      } catch (e) {
        setState({ status: 'error', message: fbError(e) });
      }
    });
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(Ctx);
}

// eslint-disable-next-line react-refresh/only-export-components
export async function logout() {
  if (serverMode) {
    await api('POST', '/logout').catch(() => undefined);
    window.dispatchEvent(new Event('geodata:auth'));
    return;
  }
  if (firebaseEnabled) await signOut(fb().auth);
}

/** Accesso con email e password (Firebase o server proprio). */
// eslint-disable-next-line react-refresh/only-export-components
export async function login(email: string, password: string) {
  if (serverMode) {
    await api('POST', '/login', { email, password });
    window.dispatchEvent(new Event('geodata:auth'));
    return;
  }
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  await signInWithEmailAndPassword(fb().auth, email, password);
}
