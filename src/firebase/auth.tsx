import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { localProjects, projectStore } from '../store/projects';
import { fb, fbError, firebaseEnabled } from './app';
import { ADMIN_EMAIL } from './config';
import { FirestoreProjectStore } from './projects';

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

export function isAdminEmail(email: string | null | undefined) {
  return !!email && !!ADMIN_EMAIL && email.trim().toLowerCase() === ADMIN_EMAIL.trim().toLowerCase();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(firebaseEnabled ? { status: 'loading' } : { status: 'local' });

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
        const admin = isAdminEmail(email);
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
  if (firebaseEnabled) await signOut(fb().auth);
}
