import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chart } from '../charts/Chart';
import { lineOption } from '../charts/options';
import { Empty, ErrorBox, Loading } from '../components/Feedback';
import { IconDownload, IconSearch } from '../components/Icons';
import { PageHeader } from '../components/Layout';
import { MetaCard, unitLabel } from '../components/MetaCard';
import { ProviderDims, hasDims } from '../components/ProviderDims';
import { exportCsv, slug } from '../lib/export';
import { useCatalog, useDetails, useSeries, useSeriesStats, useTerritories } from '../lib/hooks';
import { indParam, parseIndParam } from '../lib/indicatorRef';
import { isAggregateCode, territoryName } from '../lib/territories';
import { getProvider } from '../providers/registry';
import type { ProviderId } from '../providers/types';
import { search } from '../search/searchEngine';
import { useTrackIndicator } from '../store/stats';
import { AGENDA_TILES, ALL_TILES, PROVIDER_ORDER, SCALE_TILES, SDG_COLORS, THEME_TILES, tileContent, type Tile } from '../explore/themes';
import type { IndicatorMeta } from '../providers/types';

const EXAMPLES = ['Popolazione mondiale', 'PIL pro capite', 'Speranza di vita', 'Emissioni di CO2', 'Energia rinnovabile', 'Alfabetizzazione', 'Popolazione urbana', 'Superficie forestale'];
const PAGE = 30;

export function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const selectedRef = parseIndParam(params.get('ind'));
  const selected = selectedRef ? indParam(selectedRef.provider, selectedRef.code) : undefined;
  const [input, setInput] = useState(q);
  const [topic, setTopic] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [src, setSrc] = useState<ProviderId | null>(null);
  const cat = useCatalog();
  const tile = ALL_TILES.find((t) => t.id === params.get('tema'));
  const content = useMemo(() => (tile && cat.data ? tileContent(tile, cat.data.catalog, cat.data.index) : null), [tile, cat.data]);
  const counts = useMemo(() => {
    if (!cat.data) return new Map<string, number>();
    return new Map(ALL_TILES.map((t) => [t.id, tileContent(t, cat.data!.catalog, cat.data!.index).total]));
  }, [cat.data]);
  const openTile = (id: string | null) => {
    const next = new URLSearchParams();
    if (id) next.set('tema', id);
    setInput('');
    setSrc(null);
    setShown(PAGE);
    setParams(next);
  };

  const hits = useMemo(() => (cat.data && q ? search(cat.data.index, q) : []), [cat.data, q]);
  const topics = useMemo(() => {
    const m = new Map<string, number>();
    hits.forEach((h) => h.meta.topics.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [hits]);
  const filtered = topic ? hits.filter((h) => h.meta.topics.includes(topic)) : hits;

  const runSearch = (text: string) => {
    setInput(text);
    setTopic(null);
    setShown(PAGE);
    const next = new URLSearchParams(params);
    if (text.trim()) next.set('q', text.trim());
    else next.delete('q');
    next.delete('ind');
    next.delete('tema');
    setParams(next);
  };
  const select = (value: string) => {
    const next = new URLSearchParams(params);
    next.set('ind', value);
    setParams(next);
  };

  return (
    <div className="page">
      <PageHeader
        title="Esplora dati"
        intro="Cerca in italiano o in inglese, per tema o per codice. I risultati provengono esclusivamente dal catalogo ufficiale delle fonti collegate."
      />

      <form
        className="search-input large"
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(input);
        }}
      >
        <IconSearch />
        <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="Es. popolazione mondiale, PIL pro capite, SP.POP.TOTL…" />
        <button className="btn btn-primary" type="submit">Cerca</button>
      </form>

      {cat.loading && <Loading label="Caricamento del catalogo World Bank (la prima volta può richiedere qualche secondo)…" />}
      {cat.error && <ErrorBox message={cat.error} onRetry={() => location.reload()} />}

      {cat.data && !q && !tile && (
        <TileGrid counts={counts} onOpen={openTile} />
      )}

      {cat.data && !q && !tile && (
        <div className="examples">
          <span className="muted">Esempi:</span>
          {EXAMPLES.map((e) => (
            <button key={e} className="chip" onClick={() => runSearch(e)}>{e}</button>
          ))}
          <div className="muted small catalog-count">
            Cataloghi attivi: {[...new Set(cat.data.catalog.map((i) => i.provider))].map((p) => getProvider(p).shortName).join(', ')} — {cat.data.catalog.length.toLocaleString('it-CH')} indicatori.
          </div>
        </div>
      )}

      {cat.data && !q && tile && content && (
        <div className="explore-grid">
          <section className="results">
            <button className="link-btn back-link" onClick={() => openTile(null)}>← Tutti i temi</button>
            <h2 className="tile-title" style={tile.goal ? { borderColor: SDG_COLORS[tile.goal - 1] } : undefined}>{tile.label}</h2>
            {tile.id === 'ticino' && (
              <p className="muted small">In cima le tabelle dell'Ufficio di statistica del Cantone Ticino (USTAT), con le categorie da scegliere; seguono gli indicatori federali per Comune (UST). Sulla carta, le tabelle per Comune si aprono già inquadrate sul Ticino.</p>
            )}
            {content.featured.length > 0 && (
              <>
                <div className="results-head"><strong>Indicatori di base</strong> <span className="muted small">selezione di partenza, verificata sul catalogo</span></div>
                <ul className="result-list">{content.featured.map((m) => <ResultItem key={m.provider + m.code} meta={m} selected={selected} onSelect={select} />)}</ul>
              </>
            )}
            <div className="results-head">
              <strong>{content.others.length}</strong> {content.featured.length ? (content.others.length === 1 ? 'altro indicatore del tema' : 'altri indicatori del tema') : content.others.length === 1 ? 'indicatore' : 'indicatori'}
            </div>
            <ProviderChips list={content.others} value={src} onChange={(v) => { setSrc(v); setShown(PAGE); }} />
            {(() => {
              const list = src ? content.others.filter((m) => m.provider === src) : content.others;
              return (
                <>
                  <ul className="result-list">{list.slice(0, shown).map((m) => <ResultItem key={m.provider + m.code} meta={m} selected={selected} onSelect={select} />)}</ul>
                  {list.length > shown && <button className="btn" onClick={() => setShown((x) => x + PAGE)}>Mostra altri {Math.min(PAGE, list.length - shown)}</button>}
                </>
              );
            })()}
          </section>
          <section className="detail">
            {selectedRef ? <IndicatorDetailSel key={`${selectedRef.provider}/${selectedRef.code}`} provider={selectedRef.provider} code={selectedRef.code} /> : <Empty title="Seleziona un indicatore">La scheda mostrerà fonte, unità, copertura, anni disponibili e avvertenze metodologiche.</Empty>}
          </section>
        </div>
      )}

      {cat.data && q && (
        <div className="explore-grid">
          <section className="results">
            <div className="results-head">
              <strong>{filtered.length}</strong> {filtered.length === 1 ? 'indicatore' : 'indicatori'} per «{q}»
            </div>
            {topics.length > 1 && (
              <div className="chips topic-chips">
                <button className={'chip' + (topic === null ? ' on' : '')} onClick={() => setTopic(null)}>Tutti</button>
                {topics.map(([t, n]) => (
                  <button key={t} className={'chip' + (topic === t ? ' on' : '')} onClick={() => setTopic(t)}>
                    {t} <span className="muted">{n}</span>
                  </button>
                ))}
              </div>
            )}
            {filtered.length === 0 && (
              <Empty title="Nessun indicatore trovato">Prova con un sinonimo, un termine più generico o il nome in inglese.</Empty>
            )}
            <ul className="result-list">
              {filtered.slice(0, shown).map(({ meta }) => <ResultItem key={meta.provider + meta.code} meta={meta} selected={selected} onSelect={select} />)}
            </ul>
            {filtered.length > shown && (
              <button className="btn" onClick={() => setShown((s) => s + PAGE)}>Mostra altri {Math.min(PAGE, filtered.length - shown)}</button>
            )}
          </section>
          <section className="detail">
            {selectedRef ? <IndicatorDetail provider={selectedRef.provider} code={selectedRef.code} /> : <Empty title="Seleziona un indicatore">La scheda mostrerà fonte, unità, copertura, anni disponibili e avvertenze metodologiche.</Empty>}
          </section>
        </div>
      )}
    </div>
  );
}

const PREVIEW_WORLD = ['WLD', 'CHE', 'ITA', 'DEU', 'FRA'];
const PREVIEW_EUROPE = ['EU27_2020', 'CH', 'IT', 'DE', 'FR'];
const PREVIEW_SWISS = ['CH', 'ct:21', 'mun:5192', 'mun:5002', 'mun:5113'];

function IndicatorDetailSel({ provider, code }: { provider: ProviderId; code: string }) {
  const [cur, setCur] = useState(code);
  if (!hasDims(provider)) return <IndicatorDetail provider={provider} code={code} />;
  return (
    <>
      <div className="panel"><div className="panel-title">Categorie della tabella</div><ProviderDims provider={provider} code={cur} onChange={setCur} /></div>
      <IndicatorDetail provider={provider} code={cur} />
    </>
  );
}

const PREVIEW_TICINO = ['ct:21', 'mun:5192', 'mun:5002', 'mun:5113', 'mun:5250'];

function IndicatorDetail({ provider, code }: { provider: ProviderId; code: string }) {
  const details = useDetails(provider, code);
  useTrackIndicator(details.data);
  const series = useSeries(provider, code);
  const terr = useTerritories();
  const stats = useSeriesStats(series.data, terr.data);

  const aggregatesWithData = useMemo(() => {
    if (!series.data || !terr.data) return undefined;
    const s = new Set<string>();
    series.data.observations.forEach((o) => o.value != null && isAggregateCode(o.geo, terr.data!) && s.add(o.geo));
    return s.size;
  }, [series.data, terr.data]);

  const preview = useMemo(() => {
    if (!series.data || !terr.data || !stats?.firstYear) return null;
    const years: number[] = [];
    for (let y = stats.firstYear; y <= stats.lastYear!; y++) years.push(y);
    let preview = provider === 'eurostat' ? PREVIEW_EUROPE : provider === 'bfs' ? PREVIEW_SWISS : provider === 'ustat' ? PREVIEW_TICINO : PREVIEW_WORLD;
    if (provider === 'ustat' && !series.data.observations.some((o) => preview.includes(o.geo))) preview = [...new Set(series.data.observations.map((o) => o.geo))].slice(0, 5);
    const lines = preview.map((g) => {
      const byYear = new Map(series.data!.observations.filter((o) => o.geo === g).map((o) => [o.year, o.value]));
      return { name: provider === 'eurostat' || provider === 'bfs' || provider === 'ustat' ? series.data!.observations.find((o) => o.geo === g)?.geoNameSource ?? g : territoryName(g, terr.data), values: years.map((y) => byYear.get(y) ?? null) };
    }).filter((l) => l.values.some((v) => v != null));
    return { years, lines };
  }, [series.data, terr.data, stats]);

  if (details.loading) return <Loading label="Lettura dei metadati…" />;
  if (details.error || !details.data) return <ErrorBox message={details.error ?? 'Indicatore non disponibile.'} />;
  const d = details.data;

  const downloadCsv = () => {
    if (!series.data) return;
    const rows: (string | number | null)[][] = [['codice_territorio', 'territorio', 'nome_fonte', 'aggregato', 'anno', 'valore']];
    for (const o of series.data.observations) {
      if (o.value == null) continue;
      rows.push([o.geo, territoryName(o.geo, terr.data, o.geoNameSource), o.geoNameSource, terr.data && isAggregateCode(o.geo, terr.data) ? 'sì' : 'no', o.year, o.value]);
    }
    exportCsv(rows, `${slug(d.code)}_${slug(d.name)}.csv`);
  };

  return (
    <div className="detail-inner">
      <div className="detail-actions">
        <Link className="btn btn-primary" to={`/carte?ind=${encodeURIComponent(indParam(d.provider, d.code))}`}>Crea una carta</Link>
        <Link className="btn" to={`/grafici?ind=${encodeURIComponent(indParam(d.provider, d.code))}`}>Crea un grafico</Link>
        <button className="btn" onClick={downloadCsv} disabled={!series.data}><IconDownload /> CSV completo</button>
      </div>
      <MetaCard details={d} series={series.data} stats={stats} aggregatesWithData={aggregatesWithData} />
      <div className="panel">
        <div className="panel-title">Anteprima: Svizzera e paesi vicini</div>
        {series.loading && <Loading label="Download della serie storica…" />}
        {series.error && <ErrorBox message={series.error} />}
        {preview && preview.lines.length > 0 && (
          <Chart
            height={320}
            option={lineOption({ title: '', sourceLines: [], years: preview.years, series: preview.lines, unit: d.unit ?? d.unitFromName })}
          />
        )}
        {preview && preview.lines.length === 0 && <p className="muted">Nessun valore per questi territori.</p>}
      </div>
    </div>
  );
}

function ResultItem({ meta, selected, onSelect }: { meta: IndicatorMeta; selected?: string; onSelect: (v: string) => void }) {
  const v = indParam(meta.provider, meta.code);
  return (
    <li>
      <button className={'result' + (selected === v ? ' selected' : '')} onClick={() => onSelect(v)}>
        <div className="result-top">
          <span className="badge">{getProvider(meta.provider).shortName}</span>
          <span className="code">{meta.code}</span>
          {meta.datasetId !== '2' && meta.provider === 'worldbank' && <span className="muted small">{meta.dataset}</span>}
        </div>
        <div className="result-name">{meta.name}</div>
        {meta.description && <div className="result-desc">{meta.description}</div>}
        <div className="result-foot">
          {unitLabel(meta) && <span>Unità: {unitLabel(meta)}</span>}
          {meta.topics.length > 0 && <span>{meta.topics.slice(0, 3).join(', ')}</span>}
        </div>
      </button>
    </li>
  );
}

function ProviderChips({ list, value, onChange }: { list: IndicatorMeta[]; value: ProviderId | null; onChange: (v: ProviderId | null) => void }) {
  const counts = new Map<ProviderId, number>();
  list.forEach((m) => counts.set(m.provider, (counts.get(m.provider) ?? 0) + 1));
  const ids = PROVIDER_ORDER.filter((p) => counts.has(p));
  if (ids.length < 2) return null;
  return (
    <div className="chips topic-chips">
      <button className={'chip' + (value === null ? ' on' : '')} onClick={() => onChange(null)}>Tutte le fonti</button>
      {ids.map((p) => (
        <button key={p} className={'chip' + (value === p ? ' on' : '')} onClick={() => onChange(p)}>
          {getProvider(p).shortName} <span className="muted">{counts.get(p)}</span>
        </button>
      ))}
    </div>
  );
}

function TileGrid({ counts, onOpen }: { counts: Map<string, number>; onOpen: (id: string) => void }) {
  const group = (title: string, intro: string, tiles: Tile[], kind: string) => (
    <section className={`tile-group tile-group-${kind}`}>
      <h2>{title}</h2>
      <p className="muted small">{intro}</p>
      <div className={`tile-grid tile-grid-${kind}`}>
        {tiles.map((t) => {
          const n = counts.get(t.id) ?? 0;
          return (
            <button key={t.id} className="tile" disabled={n === 0} onClick={() => onOpen(t.id)}
              style={t.goal ? { borderTopColor: SDG_COLORS[t.goal - 1] } : undefined}>
              <span className="tile-label">{t.label}</span>
              {t.hint && <span className="tile-hint">{t.hint}</span>}
              <span className="tile-count">{n === 0 ? 'nessun indicatore' : n === 1 ? '1 indicatore' : `${n.toLocaleString('it-CH')} indicatori`}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
  return (
    <div className="tiles">
      {group('Temi geografici', 'Per ogni tema: una selezione di indicatori di base e tutti gli altri disponibili, per fonte.', THEME_TILES, 'temi')}
      {group('Agenda 2030', 'I 17 obiettivi di sviluppo sostenibile, con le serie della banca dati ONU.', AGENDA_TILES, 'agenda')}
      {group('Scala territoriale', 'Cosa è disponibile per ogni livello geografico.', SCALE_TILES, 'scala')}
    </div>
  );
}
