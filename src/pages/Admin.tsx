import { useEffect, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { collection, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Empty } from '../components/Feedback';
import { PageHeader } from '../components/Layout';
import { fb, fbError } from '../firebase/app';
import { useAuth } from '../firebase/auth';
import { FIREBASE_CONFIG } from '../firebase/config';
import { fmtDateTime } from '../lib/format';
import { api, serverMode } from '../server/api';

interface UserRow {
  uid: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  createdAt?: string;
}

/** Password iniziale leggibile, da comunicare al collega (che poi la cambia). */
function suggestPassword() {
  const words = ['lago', 'monte', 'valle', 'fiume', 'bosco', 'carta', 'mappa', 'passo', 'colle', 'riva'];
  const w = () => words[Math.floor(Math.random() * words.length)];
  return `${w()}-${w()}-${Math.floor(100 + Math.random() * 900)}`;
}

export function Admin() {
  const auth = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(suggestPassword);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    if (serverMode) {
      setUsers(await api<UserRow[]>('GET', '/users'));
      return;
    }
    const snap = await getDocs(collection(fb().db, 'users'));
    setUsers(
      snap.docs
        .map((d) => {
          const x = d.data();
          const ts = x.createdAt?.toDate?.() as Date | undefined;
          return { uid: d.id, email: x.email, name: x.name, role: x.role, active: x.active === true, createdAt: ts?.toISOString() };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'it')),
    );
  };
  useEffect(() => {
    load().catch((e) => setMsg({ ok: false, text: serverMode ? (e as Error).message : fbError(e) }));
  }, []);

  if (auth.status !== 'ready' || !auth.member.isAdmin) return <div className="page"><Empty title="Pagina riservata all'amministratore" /></div>;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const mail = email.trim().toLowerCase();
    if (users.some((u) => u.email === mail)) return setMsg({ ok: false, text: 'Esiste già un utente con questo indirizzo.' });
    setBusy(true);
    if (serverMode) {
      try {
        await api('POST', '/users', { name: name.trim(), email: mail, password });
        setMsg({ ok: true, text: `Utente creato. Comunica a ${name.trim() || mail} l'indirizzo dell'app, la sua email e la password iniziale «${password}». Potrà cambiarla in «Il mio account».` });
        setName(''); setEmail(''); setPassword(suggestPassword());
        await load();
      } catch (err) {
        setMsg({ ok: false, text: (err as Error).message });
      }
      setBusy(false);
      return;
    }
    // Un'istanza separata di Firebase crea l'utente senza far uscire l'amministratore
    const secondary = initializeApp(FIREBASE_CONFIG!, `crea-utente-${Date.now()}`);
    try {
      const sAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
      const cred = await createUserWithEmailAndPassword(sAuth, mail, password);
      await setDoc(doc(fb().db, 'users', cred.user.uid), {
        email: mail, name: name.trim() || mail, role: 'membro', active: true, createdAt: serverTimestamp(),
      });
      await signOut(sAuth);
      setMsg({ ok: true, text: `Utente creato. Comunica a ${name.trim() || mail} l'indirizzo dell'app, la sua email e la password iniziale «${password}». Potrà cambiarla in «Il mio account».` });
      setName(''); setEmail(''); setPassword(suggestPassword());
      await load();
    } catch (err) {
      setMsg({ ok: false, text: fbError(err) });
    } finally {
      await deleteApp(secondary).catch(() => undefined);
      setBusy(false);
    }
  };

  const toggle = async (u: UserRow) => {
    try {
      if (serverMode) await api('PATCH', `/users/${u.uid}`, { active: !u.active });
      else await updateDoc(doc(fb().db, 'users', u.uid), { active: !u.active });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: serverMode ? (err as Error).message : fbError(err) });
    }
  };

  const reset = async (u: UserRow) => {
    if (serverMode) {
      const pw = suggestPassword();
      if (!confirm(`Impostare una nuova password per ${u.name}? Verrà disconnesso da tutti i dispositivi.`)) return;
      try {
        await api('POST', `/users/${u.uid}/password`, { password: pw });
        setMsg({ ok: true, text: `Nuova password per ${u.name}: «${pw}». Comunicagliela: potrà cambiarla in «Il mio account».` });
      } catch (err) {
        setMsg({ ok: false, text: (err as Error).message });
      }
      return;
    }
    try {
      await sendPasswordResetEmail(fb().auth, u.email);
      setMsg({ ok: true, text: `Inviata a ${u.email} un'email per scegliere una nuova password.` });
    } catch (err) {
      setMsg({ ok: false, text: fbError(err) });
    }
  };

  return (
    <div className="page">
      <PageHeader title="Amministrazione" intro="Crea gli account dei colleghi, disattivali o reimposta la loro password. Solo le persone attive vedono i dati del gruppo." />
      {msg && <p className={msg.ok ? 'notice' : 'error-text'}>{msg.text}</p>}
      <div className="admin-grid">
        <section className="panel">
          <div className="panel-title">Nuovo utente</div>
          <form onSubmit={create}>
            <div className="field"><label htmlFor="n">Nome e cognome</label><input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div className="field"><label htmlFor="e">Email</label><input id="e" className="input" type="email" placeholder="nome.cognome@edu.ti.ch" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="field">
              <label htmlFor="p">Password iniziale</label>
              <div className="field-row">
                <input id="p" className="input" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
                <button type="button" className="btn" onClick={() => setPassword(suggestPassword())}>Nuova</button>
              </div>
              <div className="hint">Almeno 8 caratteri. Usa un indirizzo reale: serve per reimpostare la password in caso di oblio.</div>
            </div>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creazione…' : 'Crea utente'}</button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-title">Utenti ({users.length})</div>
          <table className="table compact">
            <thead><tr><th>Nome</th><th>Email</th><th>Stato</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.uid}>
                  <td>{u.name}{u.role === 'admin' && <span className="tag" style={{ marginLeft: 6 }}>amministratore</span>}<div className="muted small">{u.createdAt ? `creato il ${fmtDateTime(u.createdAt)}` : ''}</div></td>
                  <td className="small">{u.email}</td>
                  <td>{u.active ? <span className="status status-attiva">Attivo</span> : <span className="status status-da-valutare">Disattivato</span>}</td>
                  <td className="right">
                    {u.role !== 'admin' && (
                      <>
                        <button className="btn btn-small" onClick={() => reset(u)}>Reimposta password</button>{' '}
                        <button className={'btn btn-small' + (u.active ? ' btn-danger' : '')} onClick={() => toggle(u)}>{u.active ? 'Disattiva' : 'Riattiva'}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
