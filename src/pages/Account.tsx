import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { PageHeader } from '../components/Layout';
import { fb, fbError } from '../firebase/app';
import { logout, useAuth } from '../firebase/auth';
import { api, serverMode } from '../server/api';

export function Account() {
  const auth = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [name, setName] = useState(auth.status === 'ready' ? auth.member.name : '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (auth.status !== 'ready') return null;
  const m = auth.member;

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (next !== repeat) return setMsg({ ok: false, text: 'Le due nuove password non coincidono.' });
    if (next.length < 8) return setMsg({ ok: false, text: 'Usa almeno 8 caratteri.' });
    if (serverMode) {
      try {
        await api('POST', '/me/password', { current, next });
        setCurrent(''); setNext(''); setRepeat('');
        setMsg({ ok: true, text: 'Password cambiata.' });
      } catch (err) {
        setMsg({ ok: false, text: (err as Error).message });
      }
      return;
    }
    try {
      const user = fb().auth.currentUser!;
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(m.email, current));
      await updatePassword(user, next);
      setCurrent(''); setNext(''); setRepeat('');
      setMsg({ ok: true, text: 'Password cambiata.' });
    } catch (err) {
      setMsg({ ok: false, text: fbError(err) });
    }
  };

  const saveName = async () => {
    try {
      if (serverMode) await api('PUT', '/me', { name: name.trim() });
      else await updateDoc(doc(fb().db, 'users', m.uid), { name: name.trim() });
      setMsg({ ok: true, text: 'Nome aggiornato. Comparirà nei nuovi salvataggi.' });
    } catch (err) {
      setMsg({ ok: false, text: serverMode ? (err as Error).message : fbError(err) });
    }
  };

  return (
    <div className="page narrow">
      <PageHeader title="Il mio account" intro={`${m.email}${m.isAdmin ? ', amministratore' : ''}.`} actions={<button className="btn" onClick={() => logout()}>Esci</button>} />
      {msg && <p className={msg.ok ? 'notice' : 'error-text'}>{msg.text}</p>}
      <section className="panel settings">
        <div className="panel-title">Nome visibile ai colleghi</div>
        <div className="field-row">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn" onClick={saveName} disabled={!name.trim()}>Salva nome</button>
        </div>
      </section>
      <section className="panel settings">
        <div className="panel-title">Cambia password</div>
        <form onSubmit={changePassword}>
          <div className="field"><label htmlFor="cur">Password attuale</label><input id="cur" className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></div>
          <div className="field-row">
            <div className="field"><label htmlFor="new">Nuova password</label><input id="new" className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></div>
            <div className="field"><label htmlFor="rep">Ripeti</label><input id="rep" className="input" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required /></div>
          </div>
          <button className="btn btn-primary" type="submit">Cambia password</button>
        </form>
      </section>
    </div>
  );
}
