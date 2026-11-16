import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty } from '../components/Feedback';
import { IconChart, IconDownload, IconMap } from '../components/Icons';
import { PageHeader } from '../components/Layout';
import { download } from '../lib/export';
import { fmtDateTime } from '../lib/format';
import { canEdit, localProjects, projectStore, type Project } from '../store/projects';
import { projectHref, useProjects } from './Dashboard';

type Filter = 'tutti' | 'miei' | 'gruppo' | 'carta' | 'grafico';

export function Archive() {
  const projects = useProjects();
  const [filter, setFilter] = useState<Filter>('tutti');
  const [msg, setMsg] = useState<string | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const shared = projectStore.shared;

  // Progetti rimasti nel browser da prima dell'accesso: proposta di trasferimento nell'archivio online
  useEffect(() => {
    if (shared) localProjects.list().then((l) => setLocalCount(l.length));
  }, [shared]);

  const list = projects.filter((p) => {
    if (filter === 'miei') return canEdit(p, projectStore);
    if (filter === 'gruppo') return p.visibility === 'gruppo';
    if (filter === 'carta' || filter === 'grafico') return p.type === filter;
    return true;
  });

  const transferLocal = async () => {
    const n = await projectStore.importAll(localProjects.exportAll());
    for (const p of await localProjects.list()) await localProjects.remove(p.id);
    setLocalCount(0);
    setMsg(`${n} progetti trasferiti nel tuo archivio online (privati).`);
  };

  const share = async (p: Project, visibility: 'privato' | 'gruppo') => {
    const { createdAt: _c, updatedAt: _u, ownerUid: _o, ownerName: _n, ...rest } = p;
    await projectStore.save({ ...rest, visibility });
    setMsg(visibility === 'gruppo' ? `«${p.title}» è ora visibile al gruppo.` : `«${p.title}» è di nuovo privato.`);
  };

  const duplicate = async (p: Project) => {
    const { id: _id, createdAt: _c, updatedAt: _u, ownerUid: _o, ownerName: _n, ...rest } = p;
    const copy = await projectStore.save({ ...rest, title: `${p.title} (copia)`, visibility: 'privato' });
    setMsg(`Copia creata: «${copy.title}».`);
  };

  const filters: [Filter, string][] = shared
    ? [['tutti', 'Tutti'], ['miei', 'I miei'], ['gruppo', 'Condivisi con il gruppo'], ['carta', 'Carte'], ['grafico', 'Grafici']]
    : [['tutti', 'Tutti'], ['carta', 'Carte'], ['grafico', 'Grafici']];

  return (
    <div className="page">
      <PageHeader
        title="Archivio"
        intro={
          shared
            ? 'I tuoi progetti e quelli che i colleghi hanno condiviso con il gruppo. I progetti dei colleghi si aprono in lettura: per modificarli ne salvi una copia tua.'
            : `Progetti salvati in: ${projectStore.label}.`
        }
        actions={
          <>
            <button className="btn" onClick={async () => download(new Blob([await projectStore.exportAll()], { type: 'application/json' }), `geodata-studio-archivio-${new Date().toISOString().slice(0, 10)}.json`)}>
              <IconDownload /> Backup JSON
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>Importa backup</button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const n = await projectStore.importAll(await f.text());
                  setMsg(`${n} progetti importati.`);
                } catch (err) {
                  setMsg(err instanceof Error ? err.message : 'Importazione non riuscita.');
                }
                e.target.value = '';
              }}
            />
          </>
        }
      />
      {msg && <p className="notice">{msg}</p>}
      {shared && localCount > 0 && (
        <div className="caveat">
          <div>
            <strong>{localCount} progetti salvati solo in questo browser</strong>
            <p>Sono stati creati prima dell'accesso. Trasferiscili nel tuo archivio online per ritrovarli su tutti i dispositivi.</p>
            <button className="btn btn-small btn-primary" onClick={transferLocal} style={{ marginTop: 8 }}>Trasferisci nell'archivio online</button>
          </div>
        </div>
      )}
      <div className="segmented" style={{ margin: '16px 0' }}>
        {filters.map(([f, label]) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{label}</button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty title="Nessun progetto">Salva una carta dal Laboratorio cartografico o un grafico dalla sezione Grafici.</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Tipo</th><th>Titolo</th>{shared && <th>Autore</th>}<th>Indicatore</th><th>Modificato</th><th /></tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const mine = canEdit(p, projectStore);
              return (
                <tr key={p.id}>
                  <td>{p.type === 'carta' ? <><IconMap /> Carta</> : <><IconChart /> Grafico</>}</td>
                  <td>
                    <Link to={projectHref(p)}>{p.title}</Link>
                    {shared && p.visibility === 'gruppo' && <span className="tag" style={{ marginLeft: 6 }}>gruppo</span>}
                  </td>
                  {shared && <td className="small">{mine ? 'Tu' : p.ownerName}</td>}
                  <td><span className="code">{p.config.indicator.code}</span></td>
                  <td className="muted small">{fmtDateTime(p.updatedAt)}</td>
                  <td className="right">
                    <Link className="btn btn-small" to={projectHref(p)}>Apri</Link>{' '}
                    {shared && mine && (
                      <button className="btn btn-small" onClick={() => share(p, p.visibility === 'gruppo' ? 'privato' : 'gruppo')}>
                        {p.visibility === 'gruppo' ? 'Rendi privato' : 'Condividi con il gruppo'}
                      </button>
                    )}{' '}
                    {shared && !mine && <button className="btn btn-small" onClick={() => duplicate(p)}>Salva una copia</button>}{' '}
                    {mine && (
                      <button className="btn btn-small btn-danger" onClick={() => { if (confirm(`Eliminare «${p.title}»?`)) projectStore.remove(p.id); }}>
                        Elimina
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
