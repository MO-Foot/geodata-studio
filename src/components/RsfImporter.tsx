import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDateTime } from '../lib/format';
import { decodeCsv, parseRsfCsv, type RsfYear } from '../providers/rsf/parse';
import { listRsfYears, removeRsfYear, saveRsfYear } from '../providers/rsf/provider';
import { IconDownload } from './Icons';

const METHOD_LABEL = { v2022: 'metodologia 2022–', v2013: 'metodologia 2013–2021', v2002: 'metodologia 2002–2012' };

/** Importazione dei file annuali dell'Indice RSF (nessuna API disponibile). */
export function RsfImporter() {
  const [years, setYears] = useState<RsfYear[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const reload = () => listRsfYears().then(setYears).catch(() => setYears([]));
  useEffect(() => {
    reload();
  }, []);

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const done: string[] = [];
    const errors: string[] = [];
    for (const f of [...files]) {
      try {
        const parsed = parseRsfCsv(decodeCsv(await f.arrayBuffer()), f.name);
        await saveRsfYear(parsed);
        done.push(`${parsed.year} (${parsed.rows.length} paesi)`);
      } catch (e) {
        errors.push(`${f.name}: ${e instanceof Error ? e.message : 'errore'}`);
      }
    }
    await reload();
    setBusy(false);
    setMsg({
      ok: errors.length === 0,
      text: [done.length ? `Importato: ${done.join(', ')}.` : '', ...errors].filter(Boolean).join(' '),
    });
  };

  const nextYear = new Date().getFullYear();
  return (
    <div className="importer">
      <div className="importer-steps small">
        <span>1. Scarica il file dal sito RSF:</span>{' '}
        <a href={`https://rsf.org/sites/default/files/import_classement/${nextYear}.csv`} target="_blank" rel="noreferrer" className="ext-link">
          <IconDownload /> indice {nextYear}
        </a>{' '}
        <span className="muted">(per altri anni cambia il numero nell'indirizzo)</span>
        <br />
        <span>2. Importalo qui:</span>{' '}
        <button className="btn btn-small btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Importazione…' : 'Importa file CSV'}
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" multiple hidden onChange={(e) => { importFiles(e.target.files); e.target.value = ''; }} />
      </div>
      {msg && <p className={msg.ok ? 'notice' : 'error-text small'}>{msg.text}</p>}
      {years.length > 0 && (
        <table className="table compact">
          <thead><tr><th>Anno</th><th>Paesi</th><th>Metodologia</th><th>Importato</th><th /></tr></thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.year}>
                <td><strong>{y.year}</strong></td>
                <td>{y.rows.length}</td>
                <td className="small">{METHOD_LABEL[y.method]}</td>
                <td className="small muted">{fmtDateTime(y.importedAt)}</td>
                <td className="right">
                  <button className="btn btn-small btn-danger" onClick={async () => { if (confirm(`Rimuovere l'indice ${y.year}?`)) { await removeRsfYear(y.year); reload(); } }}>Rimuovi</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {years.length > 0 && (
        <p className="small">
          <Link to="/esplora?q=libert%C3%A0%20di%20stampa">Cerca gli indicatori RSF</Link> ·{' '}
          <Link to="/carte?ind=rsf%3ARSF.SCORE">Carta del punteggio</Link>
        </p>
      )}
      <p className="small muted">I file restano in questo browser. Gli anni con metodologie diverse vengono mostrati come serie separate.</p>
    </div>
  );
}
