import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, ErrorBox, Loading } from '../components/Feedback';
import { IconDownload, IconSave } from '../components/Icons';
import { IndicatorPicker } from '../components/IndicatorPicker';
import { PageHeader } from '../components/Layout';
import { sourceLines } from '../lib/attribution';
import { computeBreaks, METHOD_LABELS, PALETTES, paletteColors, type ClassMethod, type PaletteId } from '../lib/classify';
import { exportCsv, exportPng, exportSvg, slug } from '../lib/export';
import { fmtNumber } from '../lib/format';
import { useAsync, useDetails, useSeries, useSeriesStats, useTerritories } from '../lib/hooks';
import { indParam, parseIndParam } from '../lib/indicatorRef';
import { isAggregateCode, territoryName } from '../lib/territories';
import { ChoroplethMap, type ChoroplethHandle } from '../map/ChoroplethMap';
import { loadWorld, REGIONS } from '../map/worldGeo';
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
    region: 'mondo',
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

  const world = useAsync(loadWorld, []);
  const terr = useTerritories();
  const details = useDetails(cfg?.indicator.provider, cfg?.indicator.code);
  const series = useSeries(cfg?.indicator.provider, cfg?.indicator.code);
  const stats = useSeriesStats(series.data, terr.data);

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
    if (!series.data || !terr.data || cfg?.year == null) return m;
    for (const o of series.data.observations) {
      if (o.year !== cfg.year || o.value == null) continue;
      if (!isAggregateCode(o.geo, terr.data)) m.set(o.geo, o.value);
    }
    return m;
  }, [series.data, terr.data, cfg?.year]);

  const names = useMemo(() => {
    const m = new Map(terr.data?.countries.map((t) => [t.code, t.nameIt]) ?? []);
    series.data?.observations.forEach((o) => !m.has(o.geo) && m.set(o.geo, territoryName(o.geo, terr.data, o.geoNameSource)));
    return m;
  }, [terr.data, series.data]);
  const breaks = useMemo(() => (cfg ? computeBreaks([...values.values()], cfg.classes, cfg.method) : []), [values, cfg?.classes, cfg?.method]);
  const colors = useMemo(() => (cfg ? paletteColors(cfg.palette, Math.max(1, breaks.length - 1), cfg.reverse) : []), [cfg?.palette, cfg?.reverse, breaks.length]);

  const unit = details.data ? details.data.unit ?? details.data.unitFromName : undefined;
  const title = cfg?.title.trim() || details.data?.name || cfg?.indicator.name || '';
  const subtitle = cfg?.subtitle.trim() || [cfg?.year, unit].filter(Boolean).join(', ');
  const lines = cfg ? sourceLines(cfg.indicator, series.data, settings.author, true, details.data?.dataset) : [];

  // Paesi presenti nei dati ma senza geometria corrispondente (piccoli stati, territori)
  const missingShapes = useMemo(() => {
    if (!world.data) return [];
    const have = new Set(world.data.map((f) => f.properties.iso3));
    return [...values.keys()].filter((k) => !have.has(k));
  }, [world.data, values]);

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

          {cfg && stats && stats.years.length === 1 && (
            <div className="field">
              <label>Anno: <strong>{stats.years[0]}</strong> <span className="muted small">({stats.countriesPerYear.get(stats.years[0]) ?? 0} paesi con dati)</span></label>
            </div>
          )}
          {cfg && stats && stats.years.length > 1 && (
            <div className="field">
              <label>Anno: <strong>{cfg.year}</strong> <span className="muted small">({stats.countriesPerYear.get(cfg.year ?? 0) ?? 0} paesi con dati)</span></label>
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
              <div className="field">
                <label>Inquadratura</label>
                <select value={cfg.region} onChange={(e) => set({ region: e.target.value as MapRegion })}>
                  {Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Proiezione</label>
                <select value={cfg.projection} onChange={(e) => set({ projection: e.target.value as Projection })}>
                  {Object.entries(PROJECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {cfg.projection === 'mercator' && <div className="hint">La proiezione di Mercatore ingrandisce molto le alte latitudini: sconsigliata per confrontare superfici.</div>}
              </div>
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
                        [['codice', 'paese', 'anno', 'valore'], ...[...values.entries()].map(([k, v]) => [k, names.get(k) ?? k, cfg.year, v])],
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
          {cfg && (world.loading || terr.loading || series.loading) && <Loading label="Preparazione della carta…" />}
          {cfg && (world.error || terr.error || series.error) && <ErrorBox message={(world.error || terr.error || series.error)!} />}
          {cfg && world.data && terr.data && series.data && (
            <>
              {values.size === 0 ? (
                <Empty title="Nessun valore per i paesi">Questo indicatore non contiene dati a livello di paese per l'anno selezionato.</Empty>
              ) : (
                <div className="map-frame">
                  <ChoroplethMap
                    ref={mapRef}
                    features={world.data}
                    values={values}
                    names={names}
                    breaks={breaks}
                    colors={colors}
                    title={title}
                    subtitle={subtitle}
                    unitLabel={unit}
                    sourceLines={lines}
                    projection={cfg.projection}
                    region={cfg.region}
                  />
                  <div className="map-tools">
                    <span className="muted small">Trascina per spostare la carta. Per ingrandire: doppio clic, oppure Ctrl/⌘ e rotella.</span>
                    <button className="btn btn-small" onClick={() => mapRef.current?.resetZoom()}>Reimposta vista</button>
                  </div>
                </div>
              )}
              {values.size > 0 && (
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
                    <p className="small">{ranking.n} paesi con un valore nel {cfg.year}. Gli aggregati (Mondo, regioni, gruppi di reddito) sono esclusi dalla carta.</p>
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
