import { useState } from 'react';
import { fmtDate, fmtDateTime } from '../lib/format';
import type { SeriesStats } from '../lib/hooks';
import { LEVEL_LABELS } from '../geo/levels';
import { getProvider } from '../providers/registry';
import type { IndicatorDetails, SeriesData } from '../providers/types';
import { IconExternal, IconWarning } from './Icons';
import { linksForIndicator } from '../sources/expertLinks';
import { explanationFor } from '../explore/explanations';

const PERIODICITY_IT: Record<string, string> = {
  annual: 'Annuale',
  quarterly: 'Trimestrale',
  monthly: 'Mensile',
};

export function periodicityIt(p?: string) {
  if (!p) return undefined;
  return PERIODICITY_IT[p.trim().toLowerCase()] ?? p;
}

export function unitLabel(d: { unit?: string; unitFromName?: string }) {
  if (d.unit) return d.unit;
  if (d.unitFromName) return d.unitFromName;
  return undefined;
}

/** Scheda completa di un indicatore: tutte le informazioni richieste per valutarne l'affidabilità. */
export function MetaCard({
  details,
  series,
  stats,
  aggregatesWithData,
}: {
  details: IndicatorDetails;
  series?: SeriesData;
  stats?: SeriesStats;
  aggregatesWithData?: number;
}) {
  const provider = getProvider(details.provider);
  const [showMethod, setShowMethod] = useState(false);

  return (
    <div className="meta-card">
      <div className="meta-head">
        <span className="badge">{provider.shortName}</span>
        <span className="code">{details.code}</span>
      </div>
      <h2 className="meta-title">{details.name}</h2>
      {details.nameEn && <p className="muted small meta-en">Titolo originale: {details.nameEn}</p>}
      <Brief details={details} />
      <p className="meta-desc">{details.longDefinition || details.description || 'Nessuna descrizione fornita dalla fonte.'}</p>

      <dl className="meta-grid">
        <dt>Fonte</dt>
        <dd>
          {provider.name} — {details.dataset}
          {details.organization && <div className="muted small">Produttore del dato: {details.organization}</div>}
        </dd>

        <dt>Codice</dt>
        <dd className="code">{details.code}</dd>

        <dt>Unità di misura</dt>
        <dd>
          {details.unit ?? details.unitFromName ?? <span className="muted">Non dichiarata dalla fonte</span>}
          {!details.unit && details.unitFromName && <span className="muted small"> (indicata nel nome ufficiale)</span>}
        </dd>

        {details.levels && !details.levels.includes('paesi') && (
          <>
            <dt>Livelli geografici</dt>
            <dd>{details.levels.map((l) => LEVEL_LABELS[l]).join('; ')}</dd>
          </>
        )}
        <dt>Copertura geografica</dt>
        <dd>
          {stats
            ? `${stats.countriesWithData} ${details.levels && !details.levels.includes('paesi') ? 'territori' : 'paesi'} con almeno un valore` +
              (aggregatesWithData ? `; ${aggregatesWithData} aggregati (Mondo, regioni, gruppi di reddito)` : '')
            : 'Mondiale (paesi e aggregati) — dettaglio in caricamento'}
        </dd>

        <dt>Anni disponibili</dt>
        <dd>
          {stats?.firstYear != null ? (
            <>
              {stats.firstYear} – {stats.lastYear}
              {stats.suggestedYear && stats.suggestedYear !== stats.lastYear && (
                <div className="muted small">Ultimo anno con buona copertura: {stats.suggestedYear}</div>
              )}
            </>
          ) : stats ? (
            <span className="muted">Nessun valore disponibile</span>
          ) : (
            '…'
          )}
        </dd>

        <dt>Frequenza</dt>
        <dd>{periodicityIt(details.periodicity) ?? <span className="muted">Non indicata</span>}</dd>

        <dt>Aggiornamento della fonte</dt>
        <dd>{series?.lastUpdated ? fmtDate(series.lastUpdated) : <span className="muted">Non indicato</span>}</dd>

        <dt>Consultazione</dt>
        <dd>{series ? fmtDateTime(series.retrievedAt) : '…'}</dd>

        <dt>Argomenti</dt>
        <dd>{details.topics.length ? details.topics.join(', ') : <span className="muted">—</span>}</dd>

        {details.license && (
          <>
            <dt>Licenza</dt>
            <dd>
              {details.licenseUrl ? <a href={details.licenseUrl} target="_blank" rel="noreferrer">{details.license}</a> : details.license}
            </dd>
          </>
        )}

        <dt>Pagina ufficiale</dt>
        <dd>
          <a href={details.url} target="_blank" rel="noreferrer" className="ext-link">
            {details.url.replace(/^https?:\/\//, '')} <IconExternal />
          </a>
        </dd>
      </dl>

      {details.limitations && (
        <div className="caveat">
          <IconWarning />
          <div>
            <strong>Limitazioni e avvertenze</strong>
            <p>{details.limitations}</p>
          </div>
        </div>
      )}
      {details.methodology && (
        <div className="method">
          <button className="link-btn" onClick={() => setShowMethod((s) => !s)}>
            {showMethod ? 'Nascondi' : 'Mostra'} concetto statistico e metodologia
          </button>
          {showMethod && <p>{details.methodology}</p>}
        </div>
      )}
      <ExpertLinks details={details} />
      <p className="muted small note-lang">Nomi e note metodologiche sono riportati nella lingua originale della fonte.</p>
    </div>
  );
}

function ExpertLinks({ details }: { details: IndicatorDetails }) {
  const links = linksForIndicator(details);
  if (!links.length) return null;
  return (
    <div className="expert-links">
      <strong>Per approfondire (siti consigliati dal gruppo di materia)</strong>
      <ul>
        {links.map((l) => (
          <li key={l.id}>
            <a href={l.url} target="_blank" rel="noreferrer" className="ext-link">{l.title} <IconExternal /></a>
            <span className="muted small"> — {l.organization}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Brief({ details }: { details: IndicatorDetails }) {
  const ex = explanationFor(details.provider, details.code);
  if (!ex) return null;
  return (
    <div className="meta-brief">
      <p><strong>In breve:</strong> {ex.what}</p>
      {ex.read && <p><strong>Come leggerlo:</strong> {ex.read}</p>}
    </div>
  );
}
