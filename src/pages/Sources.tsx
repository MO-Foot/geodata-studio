import { IconExternal } from '../components/Icons';
import { RsfImporter } from '../components/RsfImporter';
import { PageHeader } from '../components/Layout';
import { sourceCatalog, type SourceInfo } from '../providers/registry';
import { EXPERT_LINKS, THEME_LABELS } from '../sources/expertLinks';

const STATUS_LABEL: Record<SourceInfo['status'], string> = {
  attiva: 'Collegata',
  prevista: 'Prevista',
  'da valutare': 'Da valutare',
};

export function Sources() {
  const groups: SourceInfo['status'][] = ['attiva', 'prevista', 'da valutare'];
  return (
    <div className="page">
      <PageHeader
        title="Fonti"
        intro="Banche dati istituzionali previste per GeoData Studio. Solo le fonti «collegate» alimentano oggi la ricerca: nessun dato viene mostrato senza provenire da una di esse."
      />
      <section className="source-group">
        <h2>Pubblicazioni consigliate dal gruppo di materia</h2>
        <p className="muted small expert-intro">
          Siti istituzionali con pubblicazioni regolari, segnalati dagli esperti di geografia. Servono per approfondire e
          contestualizzare: non forniscono dati alle carte e ai grafici.
        </p>
        <div className="source-grid">
          {EXPERT_LINKS.map((l) => (
            <article key={l.id} className="source-card expert-card">
              <div className="source-head">
                <strong>{l.title}</strong>
                <span className="status status-esperti">{l.scope}</span>
              </div>
              <div className="muted small">{l.organization}</div>
              <p>{l.description}</p>
              <div className="theme-tags">{l.themes.map((t) => <span key={t} className="tag">{THEME_LABELS[t]}</span>)}</div>
              <div className="source-links">
                <a href={l.url} target="_blank" rel="noreferrer" className="ext-link">Apri il sito <IconExternal /></a>
              </div>
            </article>
          ))}
        </div>
      </section>
      {groups.map((g) => (
        <section key={g} className="source-group">
          <h2>{STATUS_LABEL[g]}</h2>
          <div className="source-grid">
            {sourceCatalog.filter((s) => s.status === g).map((s) => (
              <article key={s.id} className={'source-card' + (s.importer ? ' wide' : '')}>
                <div className="source-head">
                  <strong>{s.name}</strong>
                  <span className={`status status-${g.replace(' ', '-')}`}>{STATUS_LABEL[g]}</span>
                </div>
                <div className="muted small">{s.organization}</div>
                <p>{s.scope}</p>
                {s.notes && <p className="small muted">{s.notes}</p>}
                {s.importer === 'rsf' && <RsfImporter />}
                <div className="source-links">
                  <a href={s.url} target="_blank" rel="noreferrer" className="ext-link">Sito ufficiale <IconExternal /></a>
                  {s.apiUrl && <a href={s.apiUrl} target="_blank" rel="noreferrer" className="ext-link">Documentazione API <IconExternal /></a>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
