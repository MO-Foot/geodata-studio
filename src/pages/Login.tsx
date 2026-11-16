import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { serverMode } from '../server/api';
import { fb, fbError } from '../firebase/app';
import { login, logout } from '../firebase/auth';

/** Accesso con email e password create dall'amministratore. */
export function Login({ inactiveEmail, error }: { inactiveEmail?: string; error?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(error ? { ok: false, text: error } : null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setMsg({ ok: false, text: serverMode ? (err as Error).message : fbError(err) });
    }
    setBusy(false);
  };

  const reset = async () => {
    if (serverMode) {
      setMsg({ ok: true, text: 'Chiedi all\'amministratore del gruppo di materia: può impostarti una nuova password dalla pagina Amministrazione.' });
      return;
    }
    if (!email.trim()) {
      setMsg({ ok: false, text: 'Scrivi prima il tuo indirizzo email, poi premi di nuovo «Password dimenticata».' });
      return;
    }
    try {
      await sendPasswordResetEmail(fb().auth, email.trim());
      setMsg({ ok: true, text: `Se l'indirizzo è registrato, riceverai un'email con il link per scegliere una nuova password. Controlla anche la posta indesiderata.` });
    } catch (err) {
      setMsg({ ok: false, text: fbError(err) });
    }
  };

  return (
    <div className="login-page">
      <div className="login-box">
        <div className="brand login-brand">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
            <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M3 16h26M5 9.5h22M5 22.5h22" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <div>
            <div className="brand-name">GeoData Studio</div>
            <div className="brand-sub">Laboratorio di dati geografici</div>
          </div>
        </div>
        {inactiveEmail ? (
          <>
            <h1>Account non attivo</h1>
            <p>L'account <strong>{inactiveEmail}</strong> non è abilitato. Chiedi all'amministratore di attivarlo.</p>
            <button className="btn" onClick={() => logout()}>Esci</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <h1>Accedi</h1>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="pw">Password</label>
              <input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div className="btn-row login-actions">
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Accesso…' : 'Accedi'}</button>
              <button className="link-btn" type="button" onClick={reset}>Password dimenticata</button>
            </div>
            {msg && <p className={msg.ok ? 'notice' : 'error-text small'}>{msg.text}</p>}
            <p className="hint">Gli account vengono creati dall'amministratore del gruppo di materia.</p>
          </form>
        )}
      </div>
    </div>
  );
}
