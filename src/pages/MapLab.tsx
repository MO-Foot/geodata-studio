import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, ErrorBox, Loading } from '../components/Feedback';
import { IconDownload, IconSave } from '../components/Icons';
import { IndicatorPicker } from '../components/IndicatorPicker';
import { ProviderDims, hasDims } from '../components/ProviderDims';
import { InfoButton } from '../components/InfoButton';
import { trackProject, useTrackIndicator } from '../store/stats';
import { PageHeader } from '../components/Layout';
import { sourceLines } from '../lib/attribution';
import { computeBreaks, METHOD_LABELS, PALETTES, paletteColors, type ClassMethod, type PaletteId } from '../lib/classify';
import { exportCsv, exportPng, exportSvg, slug } from '../lib/export';
import { fmtNumber } from '../lib/format';
import { computeStats, useAsync, useDetails, useSeries, useTerritories } from '../lib/hooks';
import { framesFor, LEVEL_LABELS, loadLevel, type GeoLevel } from '../geo/levels';
import { indParam, parseIndParam } from '../lib/indicatorRef';
import { isAggregateCode, territoryName } from '../lib/territories';
import { ChoroplethMap, type ChoroplethHandle } from '../map/ChoroplethMap';
import { REGIONS } from '../map/worldGeo';
import { canEdit, projectStore, type MapConfig, type MapRegion, type Projection } from '../store/projects';
import { useSettings } from '../store/settings';

const PROJECTIONS: Record<Projection, string> = {
  equalEarth: 'Equal Earth (equivalente)',
  naturalEarth: 'Natural Earth',
  mercator: 'Mercatore',
};

export function MapLab() {
  const [params, setParams] = useSearchParams();
  const { settings } = useSettings();
  const [projectId, setProjectId] = useState<string | undefined>();
  const [projectOwner, setProjectOwner] = useState<string | undefined>();
  const readOnly = !!projectId && !canEdit({ ownerUid: projectOwner }, projectStore);
  const [cfg, setCfg] = useState<MapConfig | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const mapRef = useRef<ChoroplethHandle>(null);

  const defaults = (ind: MapConfig['indicator']): MapConfig => ({
    indicator: ind,
    year: null,
    method: settings.method,
    classes: settings.classes,
    palette: settings.palette,
    reverse: false,
    projection: settings.projection,
    region: ind.provider === 'ustat' ? 'ticino' : 'mondo',
    title: '',
    subtitle: '',
  });

  // Inizializzazione da progetto salvato o da indicatore passato nell'URL
  useEffect(() => {
    const pid = params.get('progetto');
    const ind = parseIndParam(params.get('ind'));
    if (pid) {
      projectStore.get(pid).then((p) => {
        if (p?.type === 'carta') {
          trackProject(p);
          setProjectId(p.id);
          setProjectOwner(p.ownerUid);
          setCfg(p.config);
        }
      });
    } else if (ind && (cfg?.indicator.code !== ind.code || cfg?.indicator.provider !== ind.provider)) {
      setProjectId(undefined);
      setCfg(defaults({ ...ind, name: ind.code }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const terr = useTerritories();
  const details = useDetails(cfg?.indicator.provider, cfg?.indicator.code);
  useTrackIndicator(details.data);
  const series = useSeries(cfg?.indicator.provider, cfg?.indicator.code);

  // Livello geografico: quelli offerti dall'indicatore (paesi per le fonti mondiali)
  const noMap = !!details.data && details.data.provider === 'ustat' && !details.data.levels?.length;
  const levels: GeoLevel[] = details.data?.levels?.length ? details.data.levels : ['paesi'];
  const level: GeoLevel = cfg?.level && levels.includes(cfg.level) ? cfg.level : levels.includes('nuts2') ? 'nuts2' : levels[0];
  const isWorld = level === 'paesi';
  const geo = useAsync(() => loadLevel(level), [level]);
  const featureKeys = useMemo(() => new Set(geo.data?.features.map((f) => f.properties.key) ?? []), [geo.data]);

  // Osservazioni del livello scelto (per le regioni: solo i codici presenti nella geometria)
  const levelObs = useMemo(() => {
    // senza i metadati il livello non è ancora noto (eviterebbe un anno iniziale sbagliato)
    if (!series.data || !details.data) return undefined;
    if (isWorld) return series.data.observations;
    return series.data.observations.filter((o) => featureKeys.has(o.geo));
  }, [series.data, details.data, isWorld, featureKeys]);
  const stats = useMemo(
    () => (levelObs && (!isWorld || terr.data) ? computeStats(levelObs, isWorld ? terr.data : undefined, series.data?.projectionFrom) : undefined),
    [levelObs, isWorld, terr.data],
  );

  // Completa il nome dell'indicatore (se arrivato solo come codice) e sceglie l'anno iniziale
  useEffect(() => {
    const name = details.data?.name;
    if (name) setCfg((c) => (c && c.indicator.name !== name ? { ...c, indicator: { ...c.indicator, name } } : c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details.data]);
  useEffect(() => {
    const y = stats?.suggestedYear;
    if (y) setCfg((c) => (c && (c.year == null || !stats.countriesPerYear.has(c.year)) ? { ...c, year: y } : c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  const set = (p: Partial<MapConfig>) => cfg && setCfg({ ...cfg, ...p });

  const values = useMemo(() => {
    const m = new Map<string, number>();
    if (!levelObs || cfg?.year == null || (isWorld && !terr.data)) return m;
    for (const o of levelObs) {
      if (o.year !== cfg.year || o.value == null) continue;
      if (!isWorld || !isAggregateCode(o.geo, terr.data!)) m.set(o.geo, o.value);
    }
    return m;
  }, [levelObs, isWorld, terr.data, cfg?.year]);

  const names = useMemo(() => {
    if (!isWorld) {
      const m = new Map<string, string>();
      // per i Comuni il nome arriva dai dati; per NUTS e Cantoni dalla geometria
      geo.data?.features.forEach((f) => m.set(f.properties.key, f.properties.name));
      levelObs?.forEach((o) => (level === 'comuni' || !m.get(o.geo) || m.get(o.geo) === o.geo) && o.geoNameSource && m.set(o.geo, o.geoNameSource));
      return m;
    }
    const m = new Map(terr.data?.countries.map((t) => [t.code, t.nameIt]) ?? []);
    series.data?.observations.forEach((o) => !m.has(o.geo) && m.set(o.geo, territoryName(o.geo, terr.data, o.geoNameSource)));
    return m;
  }, [isWorld, level, geo.data, levelObs, terr.data, series.data]);

  // Inquadratura e proiezione adatte al livello
  const frames = framesFor(level);
  const frame = isWorld ? null : frames.find((f) => f.id === cfg?.region) ?? frames[0];
  const bbox = isWorld ? (cfg?.region === 'mondo' && cfg.projection !== 'mercator' ? null : REGIONS[(cfg?.region ?? 'mondo') as keyof typeof REGIONS]?.bbox ?? null) : frame!.bbox;
  const projection = isWorld ? cfg?.projection ?? 'equalEarth' : level.startsWith('nuts') && frame?.id === 'europa' ? 'laea' : 'swiss';
  const breaks = useMemo(() => (cfg ? computeBreaks([...values.values()], cfg.classes, cfg.method) : []), [values, cfg?.classes, cfg?.method]);
  const colors = useMemo(() => (cfg ? paletteColors(cfg.palette, Math.max(1, breaks.length - 1), cfg.reverse) : []), [cfg?.palette, cfg?.reverse, breaks.length]);

  const unit = details.data ? details.data.unit ?? details.data.unitFromName : undefined;
  const title = cfg?.title.trim() || details.data?.name || cfg?.indicator.name || '';
  const isProjection = cfg?.year != null && series.data?.projectionFrom != null && cfg.year >= series.data.projectionFrom;
  const subtitle = cfg?.subtitle.trim() || [cfg?.year ? (isProjection ? `${cfg.year} (proiezione ONU)` : cfg.year) : null, unit].filter(Boolean).join(', ');
  const lines = cfg ? [...sourceLines(cfg.indicator, series.data, settings.author, false, details.data?.dataset), ...(geo.data ? [geo.data.attribution] : [])] : [];

  // Paesi presenti nei dati ma senza geometria corrispondente (piccoli stati, territori)
  const missingShapes = useMemo(() => {
    if (!geo.data || !isWorld) return [];
    return [...values.keys()].filter((k) => !featureKeys.has(k));
  }, [geo.data, isWorld, featureKeys, values]);

  const ranking = useMemo(() => {
    const arr = [...values.entries()].map(([k, v]) => ({ code: k, name: names.get(k) ?? k, value: v })).sort((a, b) => b.value - a.value);
    return { top: arr.slice(0, 8), bottom: arr.slice(-8).reverse(), n: arr.length };
  }, [values, names]);

  const fileBase = cfg ? `${slug(title)}_${cfg.year ?? ''}` : 'carta';

  const save = async () => {
    if (!cfg) return;
    const p = await projectStore.save({ id: readOnly ? undefined : projectId, type: 'carta', title: title || cfg.indicator.code, config: cfg });
    setProjectId(p.id);
    setProjectOwner(p.ownerUid);
    setParams({ progetto: p.id }, { replace: true });
    setNotice(readOnly ? 'Copia salvata nel tuo archivio.' : 'Carta salvata nell\'archivio.');
    setTimeout(() => setNotice(null), 2500);
  };

  return (
    <div className="page">
      <PageHeader
        title="Laboratorio cartografico"
        intro="Carte coropletiche mondiali o continentali. Scegli indicatore, anno e classificazione; l'esportazione include titolo, legenda e fonte."
        actions={
          cfg && (
            <>
              {notice && <span className="notice">{notice}</span>}
              <button className="btn" onClick={save}><IconSave /> {readOnly ? 'Salva una copia' : projectId ? 'Aggiorna progetto' : 'Salva nell\'archivio'}</button>
            </>
          )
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
                setCfg(cfg ? { ...cfg, indicator: ind, year: null, title: '', subtitle: '' } : defaults(ind));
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
                setCfg({ ...cfg, indicator: ind, year: null, title: '', subtitle: '' });
              }}
            />
          )}

          {cfg && stats && stats.years.length === 1 && (
            <div className="field">
              <label>Anno: <strong>{stats.years[0]}</strong> <span className="muted small">({stats.countriesPerYear.get(stats.years[0]) ?? 0} territori con dati)</span></label>
            </div>
          )}
          {cfg && stats && stats.years.length > 1 && (
            <div className="field">
              <label>Anno: <strong>{cfg.year}</strong> <span className="muted small">({stats.countriesPerYear.get(cfg.year ?? 0) ?? 0} territori con dati)</span></label>
              <input
                type="range"
                min={stats.years[0]}
                max={stats.years[stats.years.length - 1]}
                value={cfg.year ?? stats.years[stats.years.length - 1]}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  // si salta all'anno disponibile più vicino
                  const near = stats.years.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
                  set({ year: near });
                }}
              />
              <div className="range-labels"><span>{stats.years[0]}</span><span>{stats.years[stats.years.length - 1]}</span></div>
            </div>
          )}

          {cfg && (
            <>
              {details.data?.categories ? (
                <p className="muted small">Dati per categoria: colori e legenda sono fissi ({details.data.categories.map((c) => c.label).join(', ')}).</p>
              ) : (<>
              <div className="field">
                <label>Classificazione</label>
                <select value={cfg.method} onChange={(e) => set({ method: e.target.value as ClassMethod })}>
                  {Object.entries(METHOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Classi</label>
                  <select value={cfg.classes} onChange={(e) => set({ classes: Number(e.target.value) })}>
                    {[3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Colori</label>
                  <select value={cfg.palette} onChange={(e) => set({ palette: e.target.value as PaletteId })}>
                    {Object.entries(PALETTES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="palette-preview">
                {paletteColors(cfg.palette, cfg.classes, cfg.reverse).map((c) => <span key={c} style={{ background: c }} />)}
                <label className="check"><input type="checkbox" checked={cfg.reverse} onChange={(e) => set({ reverse: e.target.checked })} /> inverti</label>
              </div>
              </>)}
              {levels.length > 1 && (
                <div className="field">
                  <label>Livello geografico</label>
                  <select value={level} onChange={(e) => set({ level: e.target.value as GeoLevel, year: null })}>
                    {levels.map((l) => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
                  </select>
                </div>
              )}
              <div className="field">
                <label>Inquadratura</label>
                {isWorld ? (
                  <select value={cfg.region} onChange={(e) => set({ region: e.target.value as MapRegion })}>
                    {Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                ) : (
                  <select value={frame!.id} onChange={(e) => set({ region: e.target.value as MapRegion })}>
                    {frames.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                )}
              </div>
              {isWorld ? (
                <div className="field">
                  <label>Proiezione</label>
                  <select value={cfg.projection} onChange={(e) => set({ projection: e.target.value as Projection })}>
                    {Object.entries(PROJECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  {cfg.projection === 'mercator' && <div className="hint">La proiezione di Mercatore ingrandisce molto le alte latitudini: sconsigliata per confrontare superfici.</div>}
                </div>
              ) : (
                <div className="hint" style={{ marginTop: -8, marginBottom: 14 }}>
                  Proiezione: {projection === 'laea' ? 'azimutale equivalente di Lambert, centrata sull\'Europa (come le carte ufficiali europee)' : 'conforme, adatta alla scala della Svizzera'}.
                </div>
              )}
              <div className="field">
                <label>Titolo</label>
                <input className="input" value={cfg.title} placeholder={details.data?.name ?? 'Titolo automatico'} onChange={(e) => set({ title: e.target.value })} />
              </div>
              <div className="field">
                <label>Sottotitolo</label>
                <input className="input" value={cfg.subtitle} placeholder={subtitle || 'Anno, unità'} onChange={(e) => set({ subtitle: e.target.value })} />
              </div>

              <div className="export-box">
                <div className="panel-title">Esporta</div>
                <div className="btn-row">
                  <button className="btn" disabled={!values.size} onClick={() => mapRef.current?.svg && exportPng(mapRef.current.svg, `${fileBase}.png`, settings.pngScale)}><IconDownload /> PNG</button>
                  <button className="btn" disabled={!values.size} onClick={() => mapRef.current?.svg && exportSvg(mapRef.current.svg, `${fileBase}.svg`)}><IconDownload /> SVG</button>
                  <button
                    className="btn"
                    disabled={!values.size}
                    onClick={() =>
                      exportCsv(
                        [['codice', 'territorio', 'anno', 'valore'], ...[...values.entries()].map(([k, v]) => [k, names.get(k) ?? k, cfg.year, v])],
                        `${fileBase}.csv`,
                      )
                    }
                  ><IconDownload /> CSV</button>
                </div>
                <div className="hint">PNG ad alta risoluzione (×{settings.pngScale}) per le presentazioni; SVG modificabile (Inkscape, Illustrator, PowerPoint).</div>
              </div>
            </>
          )}
        </aside>

        <section className="canvas">
          {!cfg && <Empty title="Scegli un indicatore per iniziare">Ad esempio «densità di popolazione» o «PIL pro capite». Puoi anche partire da una scheda in Esplora dati.</Empty>}
          {cfg && (geo.loading || terr.loading || series.loading) && <Loading label={(cfg.indicator.provider === 'bfs' || cfg.indicator.provider === 'sdg' || cfg.indicator.provider === 'ustat') && series.loading ? (cfg.indicator.provider === 'sdg' ? 'Scaricamento dei dati ONU' : cfg.indicator.provider === 'ustat' ? 'Scaricamento della tabella USTAT' : 'Scaricamento dei dati UST') + ': la prima volta può richiedere fino a un minuto, poi restano in memoria per 7 giorni…' : 'Preparazione della carta…'} />}
          {cfg && (geo.error || terr.error || series.error) && <ErrorBox message={(geo.error || terr.error || series.error)!} />}
          {cfg && noMap && (
            <Empty title="Questa tabella non va su una carta">I dati USTAT di questa tabella sono per Distretto, Regione o solo per il Cantone, senza confini disponibili. <Link to={`/grafici?ind=${encodeURIComponent(indParam(cfg.indicator.provider, cfg.indicator.code))}`}>Aprila nei Grafici</Link>.</Empty>
          )}
          {cfg && !noMap && geo.data && terr.data && series.data && (
            <>
              {values.size === 0 ? (
                <Empty title="Nessun valore per questo livello">L'indicatore non contiene dati per il livello geografico e l'anno selezionati. Prova un altro livello o un altro anno.</Empty>
              ) : (
                <div className="map-frame">
                  <ChoroplethMap
                    ref={mapRef}
                    features={geo.data.features}
                    lakes={geo.data.lakes}
                    values={values}
                    names={names}
                    breaks={breaks}
                    colors={colors}
                    categories={details.data?.categories}
                    title={title}
                    titleAction={<InfoButton details={details.data} />}
                    subtitle={subtitle}
                    unitLabel={unit}
                    sourceLines={lines}
                    projection={projection}
                    bbox={bbox}
                  />
                  <div className="map-tools">
                    <span className="muted small">Trascina per spostare la carta. Per ingrandire: doppio clic, oppure Ctrl/⌘ e rotella.</span>
                    <button className="btn btn-small" onClick={() => mapRef.current?.resetZoom()}>Reimposta vista</button>
                  </div>
                </div>
              )}
              {values.size > 0 && !details.data?.categories && (
                <div className="below-map">
                  <div className="panel">
                    <div className="panel-title">Valori più alti ({cfg.year})</div>
                    <ol className="rank">{ranking.top.map((r) => <li key={r.code}><span>{r.name}</span><span>{fmtNumber(r.value)}</span></li>)}</ol>
                  </div>
                  <div className="panel">
                    <div className="panel-title">Valori più bassi ({cfg.year})</div>
                    <ol className="rank">{ranking.bottom.map((r) => <li key={r.code}><span>{r.name}</span><span>{fmtNumber(r.value)}</span></li>)}</ol>
                  </div>
                  <div className="panel">
                    <div className="panel-title">Controllo dei dati</div>
                    <p className="small">
                      {ranking.n} territori con un valore nel {cfg.year} ({LEVEL_LABELS[level].toLowerCase()}).
                      {isWorld ? ' Gli aggregati (Mondo, regioni, gruppi di reddito) sono esclusi dalla carta.' : ' I territori senza dati sono in grigio.'}
                    </p>
                    {missingShapes.length > 0 && (
                      <p className="small muted">
                        {missingShapes.length} territori hanno dati ma sono troppo piccoli per la scala della carta:{' '}
                        {missingShapes.map((c) => names.get(c) ?? c).join(', ')}.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
