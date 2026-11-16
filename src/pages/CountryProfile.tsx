import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, ErrorBox, Loading } from '../components/Feedback';
import { PageHeader } from '../components/Layout';
import { unitLabel } from '../components/MetaCard';
import { THEME_TILES, AGENDA_TILES, tileContent } from '../explore/themes';
import { explanationFor } from '../explore/explanations';
import { exportCsv } from '../lib/export';
import { fmtNumber } from '../lib/format';
import { useCatalog, useTerritories } from '../lib/hooks';
import { indParam } from '../lib/indicatorRef';
import { rankOf, type RankResult } from '../lib/ranking';
import { getProvider } from '../providers/registry';
import type { IndicatorMeta } from '../providers/types';

const MAX = 40;
const WORLD_PROVIDERS = new Set(['worldbank', 'sdg', 'epi', 'rsf']);

interface Row { meta: IndicatorMeta; result: RankResult | null; error?: string }

export function CountryProfile() {
  const [params, setParams] = useSearchParams();
  const themeId = params.get('tema') ?? 'economia';
  const geo = params.get('paese') ?? 'CHE';
  const [top, setTop] = useState<10 | 20 | 0>(20);
  const cat = useCatalog();
  const terr = useTerritories();
  const tiles = [...THEME_TILES, ...AGENDA_TILES];
  const tile = tiles.find((t) => t.id === themeId) ?? THEME_TILES[0];

  const list = useMemo(() => {
    if (!cat.data) return [];
    const c = tileContent(tile, cat.data.catalog, cat.data.index);
    return [...c.featured, ...c.others].filter((m) => WORLD_PROVIDERS.has(m.provider) && (m.levels ?? ['paesi']).includes('paesi')).slice(0, MAX);
  }, [cat.data, tile]);

  const [rows, setRows] = useState<Row[]>([]);
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!terr.data || list.length === 0) return;
    let cancelled = false;
    const countries = new Set(terr.data.countries.map((c) => c.code));
    const isCountry = (g: string) => countries.has(g);
    setRows([]);
    setDone(0);
    const queue = [...list];
    const out: Row[] = [];
    const worker = async () => {
      for (let m = queue.shift(); m; m = queue.shift()) {
        try {
          const s = await getProvider(m.provider).getData(m.code);
          out.push({ meta: m, result: rankOf(s.observations, geo, isCountry) });
        } catch (e) {
          out.push({ meta: m, result: null, error: (e as Error).message });
        }
        if (cancelled) return;
        setDone(out.length);
        setRows([...out]);
      }
    };
    void Promise.all([worker(), worker(), worker(), worker()]);
    return () => { cancelled = true; };
  }, [list, geo, terr.data]);

  const countryName = terr.data?.byCode.get(geo)?.nameIt ?? geo;
  const ranked = rows.filter((r) => r.result).sort((a, b) => a.result!.rank / a.result!.n - b.result!.rank / b.result!.n);
  const shown = top ? ranked.filter((r) => r.result!.rank <= top) : ranked;
  const inTop = (k: number) => ranked.filter((r) => r.result!.rank <= k).length;
  const bottom = (k: number) => ranked.filter((r) => r.result!.n - r.result!.rank < k).length;
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n); };

  return (
    <div className="page">
      <PageHeader
        title="Profilo paese"
        intro="In quali indicatori di un tema un paese è ai primi posti? Per ogni indicatore si usa l'ultimo anno in cui il paese ha un dato e lo si confronta con tutti i paesi che hanno un valore nello stesso anno."
      />
      <div className="profile-controls">
        <label>Paese
          <select className="input" value={geo} onChange={(e) => set('paese', e.target.value)} disabled={!terr.data}>
            {terr.data?.countries.slice().sort((a, b) => a.nameIt.localeCompare(b.nameIt, 'it')).map((c) => <option key={c.code} value={c.code}>{c.nameIt}</option>)}
          </select>
        </label>
        <label>Tema
          <select className="input" value={tile.id} onChange={(e) => set('tema', e.target.value)}>
            <optgroup label="Temi geografici">{THEME_TILES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>
            <optgroup label="Agenda 2030">{AGENDA_TILES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>
          </select>
        </label>
        <label>Mostra
          <select className="input" value={top} onChange={(e) => setTop(Number(e.target.value) as 10 | 20 | 0)}>
            <option value={10}>Solo i primi 10 posti</option>
            <option value={20}>Solo i primi 20 posti</option>
            <option value={0}>Tutti gli indicatori</option>
          </select>
        </label>
      </div>

      {(cat.loading || terr.loading) && <Loading label="Caricamento del catalogo…" />}
      {(cat.error || terr.error) && <ErrorBox message={(cat.error || terr.error)!} />}
      {cat.data && list.length === 0 && <Empty title="Nessun indicatore mondiale in questo tema">Prova un altro tema.</Empty>}

      {list.length > 0 && (
        <>
          <div className="profile-summary">
            <p className="profile-lead">
              <strong>{countryName}</strong> — {tile.label}: tra i primi 10 in <strong>{inTop(10)}</strong> e tra i primi 20 in <strong>{inTop(20)}</strong> indicatori
              su {ranked.length} con dati{done < list.length ? ` (calcolo in corso: ${done} di ${list.length})` : ''}.
              {ranked.length > 0 && <> Agli ultimi 10 posti in {bottom(10)}.</>}
            </p>
            <p className="muted small">
              La posizione è contata dal valore più alto: 1° posto non significa sempre «meglio» (per esempio disoccupazione o mortalità).
              Sono considerati al massimo {MAX} indicatori del tema (prima quelli di base) e solo i paesi, non gli aggregati.
            </p>
          </div>
          {done < list.length && <Loading label={`Download dei dati: ${done} di ${list.length} indicatori…`} />}
          <table className="data-table profile-table">
            <thead><tr><th>Posizione</th><th>Indicatore</th><th>Anno</th><th className="num">Valore</th><th></th></tr></thead>
            <tbody>
              {shown.map(({ meta, result }) => (
                <tr key={meta.provider + meta.code}>
                  <td className="rank"><strong>{result!.rank}°</strong> <span className="muted">su {result!.n}</span>{result!.n < 50 && <span className="few" title="Pochi paesi con dati in quell'anno"> pochi dati</span>}</td>
                  <td>
                    <div>{meta.name}</div>
                    {explanationFor(meta.provider, meta.code) && <div className="muted small">{explanationFor(meta.provider, meta.code)!.what}</div>}
                    <div className="muted small">{getProvider(meta.provider).shortName} · {meta.code}{unitLabel(meta) ? ` · ${unitLabel(meta)}` : ''}</div>
                  </td>
                  <td>{result!.year}</td>
                  <td className="num">{fmtNumber(result!.value)}</td>
                  <td className="actions">
                    <Link className="btn btn-small" to={`/grafici?tipo=barre&ind=${encodeURIComponent(indParam(meta.provider, meta.code))}`}>Classifica</Link>
                    <Link className="btn btn-small" to={`/carte?ind=${encodeURIComponent(indParam(meta.provider, meta.code))}`}>Carta</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {done === list.length && shown.length === 0 && <Empty title="Nessun indicatore in questa fascia">Scegli «Tutti gli indicatori» per vedere tutte le posizioni.</Empty>}
          {done === list.length && ranked.length > 0 && (
            <button className="btn" onClick={() => exportCsv([['Posizione', 'Paesi con dati', 'Indicatore', 'Codice', 'Fonte', 'Anno', 'Valore'],
              ...ranked.map(({ meta, result }) => [result!.rank, result!.n, meta.name, meta.code, getProvider(meta.provider).shortName, result!.year, result!.value])], `profilo_${geo}_${tile.id}.csv`)}>
              Esporta la tabella (CSV)
            </button>
          )}
          {rows.some((r) => !r.result) && done === list.length && (
            <p className="muted small">{rows.filter((r) => !r.result).length} indicatori senza dati per {countryName} o non scaricabili non sono conteggiati.</p>
          )}
        </>
      )}
    </div>
  );
}
