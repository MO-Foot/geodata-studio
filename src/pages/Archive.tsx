import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty } from '../components/Feedback';
import { IconChart, IconDownload, IconMap } from '../components/Icons';
import { PageHeader } from '../components/Layout';
import { download } from '../lib/export';
import { fmtDateTime } from '../lib/format';
import { projectStore } from '../store/projects';
import { projectHref, useProjects } from './Dashboard';

export function Archive() {
  const projects = useProjects();
  const [filter, setFilter] = useState<'tutti' | 'carta' | 'grafico'>('tutti');
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = projects.filter((p) => filter === 'tutti' || p.type === filter);

  return (
    <div className="page">
      <PageHeader
        title="Archivio"
        intro={`Progetti salvati in: ${projectStore.label}. Con il collegamento a Firebase saranno disponibili su tutti i tuoi dispositivi.`}
        actions={
          <>
            <button className="btn" onClick={() => download(new Blob([projectStore.exportAll()], { type: 'application/json' }), `geodata-studio-archivio-${new Date().toISOString().slice(0, 10)}.json`)}>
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
                  const n = projectStore.importAll(await f.text());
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
      <div className="segmented" style={{ marginBottom: 16 }}>
        {(['tutti', 'carta', 'grafico'] as const).map((f) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {f === 'tutti' ? 'Tutti' : f === 'carta' ? 'Carte' : 'Grafici'}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty title="Archivio vuoto">Salva una carta dal Laboratorio cartografico o un grafico dalla sezione Grafici.</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Tipo</th><th>Titolo</th><th>Indicatore</th><th>Modificato</th><th /></tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{p.type === 'carta' ? <><IconMap /> Carta</> : <><IconChart /> Grafico</>}</td>
                <td><Link to={projectHref(p)}>{p.title}</Link></td>
                <td><span className="code">{p.config.indicator.code}</span></td>
                <td className="muted">{fmtDateTime(p.updatedAt)}</td>
                <td className="right">
                  <Link className="btn btn-small" to={projectHref(p)}>Apri</Link>{' '}
                  <button
                    className="btn btn-small btn-danger"
                    onClick={() => {
                      if (confirm(`Eliminare «${p.title}»?`)) projectStore.remove(p.id);
                    }}
                  >Elimina</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
