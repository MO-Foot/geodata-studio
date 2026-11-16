import { useMemo, useState } from 'react';
import { territoryName, type TerritoryIndex } from '../lib/territories';
import { normalize } from '../search/searchEngine';

/** Selezione multipla di paesi e aggregati, con ricerca per nome italiano, nome originale o codice. */
export function TerritoryPicker({
  territories,
  selected,
  onChange,
  available,
  max = 12,
}: {
  territories: TerritoryIndex;
  selected: string[];
  onChange: (codes: string[]) => void;
  /** Codici per cui esistono dati: gli altri vengono mostrati come non disponibili. */
  available?: Set<string>;
  max?: number;
}) {
  const [q, setQ] = useState('');
  const options = useMemo(() => {
    const n = normalize(q);
    const all = [...territories.aggregates.filter((a) => ['WLD', 'EUU', 'HIC', 'LIC', 'MIC', 'UMC', 'LMC'].includes(a.code)), ...territories.countries, ...territories.aggregates];
    const seen = new Set<string>();
    return all
      .filter((t) => (seen.has(t.code) ? false : (seen.add(t.code), true)))
      .filter((t) => !n || normalize(t.nameIt).includes(n) || normalize(t.nameSource).includes(n) || t.code.toLowerCase() === n)
      .slice(0, 60);
  }, [q, territories]);

  const toggle = (code: string) => {
    if (selected.includes(code)) onChange(selected.filter((c) => c !== code));
    else if (selected.length < max) onChange([...selected, code]);
  };

  return (
    <div className="territory-picker">
      <div className="chips">
        {selected.map((c) => (
          <button key={c} className="chip" onClick={() => toggle(c)} title="Rimuovi">
            {territoryName(c, territories)} <span aria-hidden>×</span>
          </button>
        ))}
        {!selected.length && <span className="muted small">Nessun territorio selezionato</span>}
      </div>
      <input className="input" placeholder="Aggiungi paese o aggregato…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="territory-list">
        {options.map((t) => {
          const has = !available || available.has(t.code);
          return (
            <li key={t.code}>
              <label className={has ? '' : 'disabled'}>
                <input type="checkbox" checked={selected.includes(t.code)} disabled={!has && !selected.includes(t.code)} onChange={() => toggle(t.code)} />
                <span>{t.nameIt}</span>
                {t.isAggregate && <span className="tag">aggregato</span>}
                {!has && <span className="muted small">senza dati</span>}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="muted small">Massimo {max} territori.</div>
    </div>
  );
}
