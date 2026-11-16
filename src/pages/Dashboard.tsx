import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconChart, IconMap, IconSearch } from '../components/Icons';
import { PageHeader } from '../components/Layout';
import { fmtDateTime } from '../lib/format';
import { useCatalog } from '../lib/hooks';
import { sourceCatalog } from '../providers/registry';
import { CORE_CODES } from '../search/searchEngine';
import { projectStore, type Project } from '../store/projects';
import { COLLECTIONS } from '../collections';

export function useProjects() {
  const [list, setList] = useState<Project[]>([]);
  useEffect(() => {
    const load = () => projectStore.list().then(setList);
    load();
    window.addEventListener('geodata:projects', load);
    return () => window.removeEventListener('geodata:projects', load);
  }, []);
  return list;
}

export function projectHref(p: Project) {
  return `${p.type === 'carta' ? '/carte' : '/grafici'}?progetto=${encodeURIComponent(p.id)}`;
}

const QUICK = ['SP.POP.TOTL', 'EN.POP.DNST', 'SP.URB.TOTL.IN.ZS', 'SP.DYN.LE00.IN', 'SP.DYN.TFRT.IN', 'NY.GDP.PCAP.CD', 'EG.FEC.RNEW.ZS', 'AG.LND.FRST.ZS'];

export function Dashboard() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const projects = useProjects();
  const cat = useCatalog();
  const quick = cat.data ? QUICK.filter((c) => CORE_CODES.includes(c)).map((c) => cat.data!.catalog.find((i) => i.code === c)).filter((x) => !!x) : [];
  const active = sourceCatalog.filter((s) => s.status === 'attiva');
  const planned = sourceCatalog.filter((s) => s.status === 'prevista');

  return (
    <div className="page">
      <PageHeader title="Dashboard" intro="Cerca un indicatore, costruisci una carta o un grafico, riprendi un progetto salvato." />

      <form className="search-input large" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/esplora?q=${encodeURIComponent(q.trim())}`); }}>
        <IconSearch />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Che cosa stai cercando? Es. popolazione urbana, emissioni di CO2…" />
        <button className="btn btn-primary" type="submit">Cerca</button>
      </form>

      <div className="dash-grid">
        <section className="panel">
          <div className="panel-title">Progetti recenti</div>
          {projects.length === 0 ? (
            <p className="muted">Ancora nessun progetto. Le carte e i grafici che salvi nel laboratorio compaiono qui.</p>
          ) : (
            <ul className="project-list">
              {projects.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <Link to={projectHref(p)}>
                    {p.type === 'carta' ? <IconMap /> : <IconChart />}
                    <span className="grow">{p.title}{projectStore.shared && p.ownerUid && p.ownerUid !== projectStore.currentUid && <span className="muted small">, di {p.ownerName}</span>}</span>
                    <span className="muted small">{fmtDateTime(p.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {projects.length > 8 && <Link to="/archivio" className="small">Apri l'archivio completo</Link>}
        </section>

        <div className="dash-side">
          <section className="panel">
            <div className="panel-title">Indicatori di partenza</div>
            {cat.loading && <p className="muted">Caricamento del catalogo…</p>}
            {cat.error && <p className="error-text">{cat.error}</p>}
            <ul className="quick-list">
              {quick.map((i) => (
                <li key={i.code}>
                  <span className="grow">{i.name}</span>
                  <Link className="btn btn-small" to={`/esplora?q=${encodeURIComponent(i.code)}&ind=${encodeURIComponent(i.code)}`}>Scheda</Link>
                  <Link className="btn btn-small" to={`/carte?ind=${encodeURIComponent(i.code)}`}>Carta</Link>
                </li>
              ))}
            </ul>
          </section>

          {COLLECTIONS.map((c) => (
            <section className="panel" key={c.id}>
              <div className="panel-title">Raccolta: {c.name.toLowerCase()}</div>
              <p className="small muted">{c.description}</p>
              <ul className="quick-list">
                {c.indicators.map((i) => (
                  <li key={i.code}>
                    <span className="grow">{i.label}<span className="muted small">, {i.unit}</span></span>
                    <Link className="btn btn-small" to={`/grafici?ind=${encodeURIComponent(i.code)}`}>Grafico</Link>
                    <Link className="btn btn-small" to={`/carte?ind=${encodeURIComponent(i.code)}`}>Carta</Link>
                  </li>
                ))}
              </ul>
              <Link className="btn btn-primary btn-small" to={`/grafici/confronto?raccolta=${c.id}`}>Confronta i paesi su tutti gli indicatori</Link>
            </section>
          ))}

          <section className="panel">
            <div className="panel-title">Fonti</div>
            <p className="small">Collegate: {active.map((s) => s.name).join(', ')}.</p>
            <p className="small muted">In preparazione: {planned.map((s) => s.name.split(' (')[0].split(' —')[0]).join(', ')}.</p>
            <Link to="/fonti" className="small">Vedi tutte le fonti</Link>
          </section>
        </div>
      </div>
    </div>
  );
}
