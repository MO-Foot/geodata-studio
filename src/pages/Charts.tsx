import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chart, type ChartHandle } from '../charts/Chart';
import { barOption, lineOption } from '../charts/options';
import { Empty, ErrorBox, Loading } from '../components/Feedback';
import { IconDownload, IconSave } from '../components/Icons';
import { IndicatorPicker } from '../components/IndicatorPicker';
import { ProviderDims, hasDims } from '../components/ProviderDims';
import { WPP_LAST_ESTIMATE } from '../providers/wpp/provider';
import { InfoButton } from '../components/InfoButton';
import { trackProject, useTrackIndicator } from '../store/stats';
import { PageHeader } from '../components/Layout';
import { TerritoryPicker } from '../components/TerritoryPicker';
import { sourceLines } from '../lib/attribution';
import { dataUrlToBlob, download, exportCsv, slug } from '../lib/export';
import { useDetails, useSeries, useSeriesStats, useTerritories } from '../lib/hooks';
import { indParam, parseIndParam } from '../lib/indicatorRef';
import { isAggregateCode, territoryName } from '../lib/territories';
import { canEdit, projectStore, type ChartConfig, type IndicatorRef } from '../store/projects';
import { useSettings } from '../store/settings';

const DEFAULT_TERRITORIES = ['WLD', 'CHE', 'ITA', 'DEU', 'FRA'];
const DEFAULT_EUROPE = ['CH', 'IT', 'DE', 'FR', 'EU27_2020'];
const DEFAULT_SWISS = ['CH', 'ct:21', 'ct:1', 'ct:25', 'ct:3'];
const DEFAULT_TICINO = ['ct:21', 'mun:5192', 'mun:5002', 'mun:5113', 'mun:5250'];
const DEFAULT_TI_REGIONS = ['ct:21', 'ti-reg:tre-valli', 'ti-reg:locarnese-e-vallemaggia', 'ti-reg:bellinzonese', 'ti-reg:luganese', 'ti-reg:mendrisiotto'];
/** Livelli delle tabelle USTAT per regione (classifica a barre). */
const TI_RANK_LEVELS: [string, string][] = [['ti-reg:', 'Regioni'], ['ti-sub:', 'Sub-regioni'], ['ti-comp:', 'Comprensori'], ['ti-dist:', 'Distretti'], ['mun:', 'Comuni']];
const DEFAULT_PARTNERS = ['ITA', 'DEU', 'FRA', 'USA', 'CHN'];

const tiRankLevel = (cfg: ChartConfig) => cfg.rankLevel ?? 'ti-sub:';

function defaults(ind: IndicatorRef): ChartConfig {
  return { indicator: ind, kind: 'linea', territories: ind.provider === 'eurostat' ? DEFAULT_EUROPE : ind.provider === 'bfs' ? DEFAULT_SWISS : ind.provider === 'ustat' ? (ind.code.startsWith('UDSC') ? DEFAULT_PARTNERS : ind.code.startsWith('T_') ? DEFAULT_TI_REGIONS : DEFAULT_TICINO) : DEFAULT_TERRITORIES, fromYear: null, toYear: null, year: null, topN: 15, rankingMode: 'primi', title: '' };
}

export function Charts() {
  const [params, setParams] = useSearchParams();
  const { settings } = useSettings();
  const [cfg, setCfg] = useState<ChartConfig | null>(null);
  const [projectId, setProjectId] = useState<string | undefined>();
  const [projectOwner, setProjectOwner] = useState<string | undefined>();
  const readOnly = !!projectId && !canEdit({ ownerUid: projectOwner }, projectStore);
  const [notice, setNotice] = useState<string | null>(null);
  const chartRef = useRef<ChartHandle>(null);

  useEffect(() => {
    const pid = params.get('progetto');
    const ind = parseIndParam(params.get('ind'));
    if (pid) {
      projectStore.get(pid).then((p) => {
        if (p?.type === 'grafico') {
          trackProject(p);
          setProjectId(p.id);
          setProjectOwner(p.ownerUid);
          setCfg(p.config);
        }
      });
    } else if (ind && (cfg?.indicator.code !== ind.code || cfg?.indicator.provider !== ind.provider)) {
      setProjectId(undefined);
      const d = defaults({ ...ind, name: ind.code });
      setCfg(params.get('tipo') === 'barre' ? { ...d, kind: 'barre' } : d);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const terr = useTerritories();
  const details = useDetails(cfg?.indicator.provider, cfg?.indicator.code);
  useTrackIndicator(details.data);
  const series = useSeries(cfg?.indicator.provider, cfg?.indicator.code);
  const stats = useSeriesStats(series.data, terr.data);
  const set = (p: Partial<ChartConfig>) => cfg && setCfg({ ...cfg, ...p });

  useEffect(() => {
    const name = details.data?.name;
    if (name) setCfg((c) => (c && c.indicator.name !== name ? { ...c, indicator: { ...c.indicator, name } } : c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details.data]);

  const available = useMemo(() => {
    const s = new Set<string>();
    series.data?.observations.forEach((o) => o.value != null && s.add(o.geo));
    return s;
  }, [series.data]);

  useEffect(() => {
    if (!cfg || !stats?.firstYear) return;
    const p: Partial<ChartConfig> = {};
    if (cfg.fromYear == null) p.fromYear = stats.firstYear;
    if (cfg.toYear == null) p.toYear = stats.lastYear;
    // tabelle USTAT per regione: il numero di Comuni cambia con le aggregazioni, conta l'anno più recente
    if (cfg.year == null) p.year = cfg.indicator.code.startsWith('T_') ? stats.lastYear : stats.suggestedYear ?? stats.lastYear;
    if (cfg.indicator.provider === 'ustat' && available.size && !cfg.territories.some((t) => available.has(t))) p.territories = [...available].slice(0, 5);
    if (Object.keys(p).length) setCfg((c) => (c ? { ...c, ...p } : c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  const unit = details.data ? details.data.unit ?? details.data.unitFromName : undefined;
  const title = cfg?.title.trim() || details.data?.name || cfg?.indicator.name || '';
  const lines = cfg ? sourceLines(cfg.indicator, series.data, settings.author, false, details.data?.dataset) : [];
  const sourceNames = useMemo(() => new Map(series.data?.observations.map((o) => [o.geo, o.geoNameSource]) ?? []), [series.data]);
  const nameOf = (code: string) => (regional ? sourceNames.get(code) ?? code : territoryName(code, terr.data, sourceNames.get(code)));
  // Indicatori regionali: elenco dei territori costruito dai dati stessi (regioni NUTS, Cantoni, Comuni)
  const regional = !!details.data?.levels && !details.data.levels.includes('paesi');
  const pickerIndex = useMemo(() => {
    if (!regional || !series.data) return undefined;
    const seen = new Map<string, string>();
    series.data.observations.forEach((o) => o.value != null && !seen.has(o.geo) && seen.set(o.geo, o.geoNameSource));
    const list = [...seen.entries()].map(([code, name]) => ({ code, nameSource: name, nameIt: `${name} (${code})`, isAggregate: code.length <= 2 || code.startsWith('EU') || code.startsWith('EA') }));
    const sorter = (a: { code: string }, b: { code: string }) => a.code.localeCompare(b.code);
    return {
      list,
      byCode: new Map(list.map((t) => [t.code, t])),
      countries: list.filter((t) => !t.isAggregate).sort(sorter),
      aggregates: list.filter((t) => t.isAggregate).sort(sorter),
    };
  }, [regional, series.data]);

  const built = useMemo(() => {
    if (!cfg || !series.data || !terr.data || cfg.fromYear == null || cfg.toYear == null) return null;
    const obs = series.data.observations;
    if (cfg.kind === 'linea') {
      const years: number[] = [];
      for (let y = cfg.fromYear; y <= cfg.toYear; y++) years.push(y);
      const sel = cfg.territories.filter((t) => available.has(t));
      const ser = sel.map((g) => {
        const m = new Map(obs.filter((o) => o.geo === g).map((o) => [o.year, o.value]));
        return { code: g, name: nameOf(g), values: years.map((y) => m.get(y) ?? null) };
      });
      return {
        option: lineOption({ title, subtitle: [`${cfg.fromYear}–${cfg.toYear}`, unit].filter(Boolean).join(', '), sourceLines: lines, years, series: ser, unit, projectionFrom: cfg.indicator.provider === 'wpp' ? WPP_LAST_ESTIMATE + 1 : undefined, sparse: cfg.indicator.provider === 'undata' }),
        csv: [['anno', ...ser.map((s) => s.name)], ...years.map((y, i) => [y, ...ser.map((s) => s.values[i])])],
        empty: ser.length === 0,
      };
    }
    // barre
    const year = cfg.year;
    let rows = obs
      .filter((o) => o.year === year && o.value != null)
      .map((o) => ({ code: o.geo, name: nameOf(o.geo), value: o.value as number, agg: isAggregateCode(o.geo, terr.data!) }));
    if (cfg.rankingMode === 'selezione') rows = rows.filter((r) => cfg.territories.includes(r.code)).sort((a, b) => b.value - a.value);
    else {
      rows = rows.filter((r) => !r.agg);
      // regioni europee: la classifica confronta regioni dello stesso livello (NUTS 2 se disponibile)
      // Svizzera: Cantoni se presenti, altrimenti Comuni
      if (cfg.indicator.provider === 'bfs') {
        const pfx = rows.some((r) => r.code.startsWith('ct:')) ? 'ct:' : 'mun:';
        rows = rows.filter((r) => r.code.startsWith(pfx));
      } else if (cfg.indicator.provider === 'ustat' && rows.some((r) => r.code.startsWith('ti-'))) {
        const pfx = tiRankLevel(cfg);
        rows = rows.filter((r) => r.code.startsWith(pfx)).map((r) => ({ ...r, name: r.name.replace(/^(Regione|Sub-regione|Comprensorio|Distretto di) /, '') }));
      } else if (cfg.indicator.provider === 'ustat') {
        rows = rows.some((r) => r.code.startsWith('mun:')) ? rows.filter((r) => r.code.startsWith('mun:')) : rows.filter((r) => r.code !== 'ct:21' && r.code !== 'CH');
      } else if (regional && rows.some((r) => r.code.length === 4)) rows = rows.filter((r) => r.code.length === 4);
      rows.sort((a, b) => b.value - a.value);
      rows = cfg.rankingMode === 'primi' ? rows.slice(0, cfg.topN) : rows.slice(-cfg.topN).reverse();
    }
    const mode = cfg.rankingMode === 'primi' ? `primi ${cfg.topN} ${regional ? 'territori' : 'paesi'}` : cfg.rankingMode === 'ultimi' ? `ultimi ${cfg.topN} ${regional ? 'territori' : 'paesi'}` : 'territori selezionati';
    return {
      option: barOption({ title, subtitle: [year, mode, unit].filter(Boolean).join(', '), sourceLines: lines, items: rows.map((r) => ({ name: r.name, value: r.value, highlight: r.code === 'CHE' })), unit }),
      csv: [['codice', 'territorio', 'anno', 'valore'], ...rows.map((r) => [r.code, r.name, year, r.value])],
      empty: rows.length === 0,
      count: rows.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, series.data, terr.data, available, title, unit, settings.author]);

  const fileBase = slug(title) + (cfg?.kind === 'barre' ? `_${cfg.year}` : '');
  const save = async () => {
    if (!cfg) return;
    const p = await projectStore.save({ id: readOnly ? undefined : projectId, type: 'grafico', title: title || cfg.indicator.code, config: cfg });
    setProjectId(p.id);
    setProjectOwner(p.ownerUid);
    setParams({ progetto: p.id }, { replace: true });
    setNotice(readOnly ? 'Copia salvata nel tuo archivio.' : 'Grafico salvato nell\'archivio.');
    setTimeout(() => setNotice(null), 2500);
  };

  const chartHeight = cfg?.kind === 'barre' ? Math.max(420, 120 + (built?.count ?? 10) * 28) : 520;

  return (
    <div className="page">
      <PageHeader
        title="Grafici"
        intro="Serie storiche a confronto o classifiche per un anno. Fonte e date di consultazione sono incluse nell'immagine esportata."
        actions={
          <>
            {notice && <span className="notice">{notice}</span>}
            <Link className="btn" to="/grafici/confronto?raccolta=competitivita">Confronto: competitività</Link>
            {cfg && <button className="btn" onClick={save}><IconSave /> {readOnly ? 'Salva una copia' : projectId ? 'Aggiorna progetto' : 'Salva nell\'archivio'}</button>}
          </>
        }
      />
      <div className="lab-grid">
        <aside className="controls">
          <div className="field">
            <label>Indicatore</label>
            <IndicatorPicker
              value={cfg?.indicator}
              onChange={(ind) => {
                setProjectId(undefined);
                setParams({ ind: indParam(ind.provider, ind.code) });
                setCfg(cfg ? { ...cfg, indicator: ind, fromYear: null, toYear: null, year: null, title: '' } : defaults(ind));
              }}
            />
          </div>
          {cfg && hasDims(cfg.indicator.provider) && (
            <ProviderDims
              provider={cfg.indicator.provider}
              code={cfg.indicator.code}
              onChange={(code) => {
                const ind = { ...cfg.indicator, code };
                setProjectId(undefined);
                setParams({ ind: indParam(ind.provider, ind.code) });
                setCfg({ ...cfg, indicator: ind, fromYear: null, toYear: null, year: null, title: '' });
              }}
            />
          )}
          {cfg && (
            <>
              <div className="field">
                <label>Tipo di grafico</label>
                <div className="segmented">
                  <button className={cfg.kind === 'linea' ? 'on' : ''} onClick={() => set({ kind: 'linea' })}>Evoluzione (linee)</button>
                  <button className={cfg.kind === 'barre' ? 'on' : ''} onClick={() => set({ kind: 'barre' })}>Classifica (barre)</button>
                </div>
              </div>

              {cfg.kind === 'linea' && stats?.firstYear != null && (
                <div className="field-row">
                  <div className="field">
                    <label>Dal</label>
                    <input className="input" type="number" min={stats.firstYear} max={cfg.toYear ?? stats.lastYear} value={cfg.fromYear ?? ''} onChange={(e) => set({ fromYear: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label>Al</label>
                    <input className="input" type="number" min={cfg.fromYear ?? stats.firstYear} max={stats.lastYear} value={cfg.toYear ?? ''} onChange={(e) => set({ toYear: Number(e.target.value) })} />
                  </div>
                </div>
              )}

              {cfg.kind === 'barre' && stats && (
                <>
                  <div className="field-row">
                    <div className="field">
                      <label>Anno</label>
                      <select value={cfg.year ?? ''} onChange={(e) => set({ year: Number(e.target.value) })}>
                        {[...stats.years].reverse().map((y) => (
                          <option key={y} value={y}>{y} ({stats.countriesPerYear.get(y)} paesi)</option>
                        ))}
                      </select>
                    </div>
                    {cfg.rankingMode !== 'selezione' && (
                      <div className="field">
                        <label>Quanti</label>
                        <select value={cfg.topN} onChange={(e) => set({ topN: Number(e.target.value) })}>
                          {[5, 10, 15, 20, 30].map((n) => <option key={n}>{n}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                  {cfg.indicator.provider === 'ustat' && cfg.indicator.code.startsWith('T_') && cfg.rankingMode !== 'selezione' && (
                    <div className="field">
                      <label>Livello</label>
                      <select value={tiRankLevel(cfg)} onChange={(e) => set({ rankLevel: e.target.value })}>
                        {TI_RANK_LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="field">
                    <label>Paesi mostrati</label>
                    <select value={cfg.rankingMode} onChange={(e) => set({ rankingMode: e.target.value as ChartConfig['rankingMode'] })}>
                      <option value="primi">Valori più alti</option>
                      <option value="ultimi">Valori più bassi</option>
                      <option value="selezione">Solo i territori selezionati</option>
                    </select>
                  </div>
                </>
              )}

              {(cfg.kind === 'linea' || cfg.rankingMode === 'selezione') && terr.data && (
                <div className="field">
                  <label>Territori</label>
                  <TerritoryPicker territories={pickerIndex ?? terr.data} selected={cfg.territories} onChange={(t) => set({ territories: t })} available={series.data ? available : undefined} />
                </div>
              )}

              <div className="field">
                <label>Titolo</label>
                <input className="input" value={cfg.title} placeholder={details.data?.name ?? 'Titolo automatico'} onChange={(e) => set({ title: e.target.value })} />
              </div>

              <div className="export-box">
                <div className="panel-title">Esporta</div>
                <div className="btn-row">
                  <button className="btn" disabled={!built || built.empty} onClick={() => {
                    const url = chartRef.current?.toPng(settings.pngScale);
                    if (url) download(dataUrlToBlob(url), `${fileBase}.png`);
                  }}><IconDownload /> PNG</button>
                  <button className="btn" disabled={!built || built.empty} onClick={() => built && exportCsv(built.csv, `${fileBase}.csv`)}><IconDownload /> CSV</button>
                </div>
              </div>
            </>
          )}
        </aside>
        <section className="canvas">
          {!cfg && <Empty title="Scegli un indicatore per iniziare">Ad esempio «speranza di vita» o «popolazione urbana».</Empty>}
          {cfg && (series.loading || terr.loading) && <Loading label="Download dei dati…" />}
          {cfg && (series.error || terr.error) && <ErrorBox message={(series.error || terr.error)!} />}
          {built && built.empty && <Empty title="Nessun dato da mostrare">Seleziona almeno un territorio con dati disponibili o cambia anno.</Empty>}
          {built && !built.empty && (
            <div className="chart-frame">
              <InfoButton details={details.data} />
              <Chart ref={chartRef} option={built.option} height={chartHeight} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
