import maplibregl, { type Map as MlMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '../components/Layout';
import { IconDownload } from '../components/Icons';
import { BASEMAPS, GROUPS, type GeoAdminLayer } from './layers';

/**
 * Atlante Svizzera: carte e strati ufficiali di geo.admin.ch (swisstopo e uffici federali),
 * mostrati come tessere WMTS in proiezione Web Mercator. Le immagini vengono direttamente dal
 * servizio federale (CORS aperto): nessun dato passa dal nostro server.
 */

const TILE = (l: GeoAdminLayer, time?: string) =>
  `https://wmts.geo.admin.ch/1.0.0/${l.id}/default/${time || 'current'}/3857/{z}/{x}/{y}.${l.ext}`;
const LEGEND = (id: string) => `https://api3.geo.admin.ch/static/images/legends/${id}_it.png`;
const ALL_LAYERS = new Map(GROUPS.flatMap((g) => g.layers).map((l) => [l.id, l]));

const VIEWS = {
  Svizzera: { center: [8.23, 46.8] as [number, number], zoom: 7.1 },
  Ticino: { center: [8.82, 46.3] as [number, number], zoom: 8.9 },
  Sottoceneri: { center: [8.95, 45.95] as [number, number], zoom: 10.4 },
  Lugano: { center: [8.95, 46.01] as [number, number], zoom: 12.3 },
  Bellinzona: { center: [9.02, 46.195] as [number, number], zoom: 12.5 },
  Locarno: { center: [8.79, 46.17] as [number, number], zoom: 12.3 },
};

interface Active { id: string; opacity: number; time?: string }

function styleFor(baseKey: string): StyleSpecification {
  const b = BASEMAPS.find((x) => x.key === baseKey) ?? BASEMAPS[0];
  return {
    version: 8,
    sources: {
      base: { type: 'raster', tiles: [TILE(b)], tileSize: 256, maxzoom: 18, attribution: '© swisstopo' },
    },
    layers: [
      { id: 'sfondo-vuoto', type: 'background', paint: { 'background-color': '#F4F6F3' } },
      { id: 'base', type: 'raster', source: 'base' },
    ],
  };
}

export function AtlasPage() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [base, setBase] = useState('grigio');
  const [active, setActive] = useState<Active[]>([{ id: 'ch.bfs.volkszaehlung-bevoelkerungsstatistik_einwohner', opacity: 0.85 }]);
  const [open, setOpen] = useState<string | null>('Popolazione e insediamento');
  const [title, setTitle] = useState('');
  const [ready, setReady] = useState(0);

  // crea la carta
  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: styleFor(base),
      center: VIEWS.Svizzera.center,
      zoom: VIEWS.Svizzera.zoom,
      minZoom: 6,
      maxZoom: 18,
      maxBounds: [[3.5, 44.8], [12.8, 48.9]],
      attributionControl: { compact: false },
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    m.on('load', () => setReady((n) => n + 1));
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sfondo
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.setStyle(styleFor(base));
    m.once('styledata', () => setReady((n) => n + 1));
  }, [base]);

  // strati tematici (ricostruiti a ogni modifica, in ordine: il primo dell'elenco sta sopra)
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !m.isStyleLoaded()) return;
    for (const l of m.getStyle().layers ?? []) if (l.id.startsWith('t:')) m.removeLayer(l.id);
    for (const s of Object.keys(m.getStyle().sources ?? {})) if (s.startsWith('t:')) m.removeSource(s);
    [...active].reverse().forEach((a) => {
      const l = ALL_LAYERS.get(a.id);
      if (!l) return;
      const sid = `t:${a.id}:${a.time ?? ''}`;
      m.addSource(sid, { type: 'raster', tiles: [TILE(l, a.time)], tileSize: 256, maxzoom: 18, attribution: `© ${l.owner || 'geo.admin.ch'}` });
      m.addLayer({ id: sid, type: 'raster', source: sid, paint: { 'raster-opacity': a.opacity } });
    });
  }, [active, ready]);

  const toggle = (id: string) =>
    setActive((list) => (list.some((a) => a.id === id) ? list.filter((a) => a.id !== id) : [{ id, opacity: 0.85 }, ...list]));
  const update = (id: string, p: Partial<Active>) => setActive((list) => list.map((a) => (a.id === id ? { ...a, ...p } : a)));
  const move = (i: number, d: -1 | 1) => setActive((list) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return list;
    const n = [...list];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });

  const sources = useMemo(() => {
    const owners = new Set<string>(['swisstopo']);
    active.forEach((a) => { const o = ALL_LAYERS.get(a.id)?.owner; if (o) owners.add(o); });
    return [...owners];
  }, [active]);

  const exportPng = () => {
    const m = map.current;
    if (!m) return;
    const src = m.getCanvas();
    const pad = 24, head = title ? 64 : 16, foot = 70;
    const c = document.createElement('canvas');
    c.width = src.width + pad * 2;
    c.height = src.height + head + foot;
    const g = c.getContext('2d')!;
    g.fillStyle = '#FBFCFA';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#1D2A30';
    if (title) { g.font = '600 30px "Fira Sans Condensed", Arial, sans-serif'; g.fillText(title, pad, 44); }
    g.drawImage(src, pad, head);
    g.font = '15px "Fira Sans", Arial, sans-serif';
    g.fillStyle = '#46555C';
    const names = active.map((a) => ALL_LAYERS.get(a.id)?.title + (a.time ? ` (${a.time})` : '')).join(' · ');
    g.fillText(`Strati: ${names || 'nessuno'}. Sfondo: ${BASEMAPS.find((b) => b.key === base)?.title}.`, pad, head + src.height + 26);
    g.fillText(`Fonte: geo.admin.ch — ${sources.join(', ')}. Consultato il ${new Date().toLocaleDateString('it-CH')}; elaborazione: GeoData Studio.`, pad, head + src.height + 50);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `atlante_${(title || 'svizzera').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  };

  return (
    <div className="page atlas-page">
      <PageHeader
        title="Atlante Svizzera"
        intro="Carte e strati ufficiali della Confederazione (geo.admin.ch): sfondi swisstopo e temi degli uffici federali, dalla Svizzera al singolo Comune."
        actions={<button className="btn" onClick={exportPng}><IconDownload /> PNG</button>}
      />
      <div className="atlas-grid">
        <aside className="panel atlas-controls">
          <label className="field-label" htmlFor="atlas-title">Titolo (per l'esportazione)</label>
          <input id="atlas-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Es. Densità della popolazione in Ticino" />

          <div className="field-label">Vai a</div>
          <div className="atlas-views">
            {Object.entries(VIEWS).map(([k, v]) => (
              <button key={k} className="chip" onClick={() => map.current?.flyTo({ ...v, duration: 900 })}>{k}</button>
            ))}
          </div>

          <div className="field-label">Sfondo</div>
          <div className="atlas-bases">
            {BASEMAPS.map((b) => (
              <label key={b.key} className={'atlas-base' + (base === b.key ? ' on' : '')}>
                <input type="radio" name="sfondo" checked={base === b.key} onChange={() => setBase(b.key)} /> {b.title}
              </label>
            ))}
          </div>

          {active.length > 0 && (
            <>
              <div className="field-label">Strati attivi <span className="muted small">(il primo sta sopra)</span></div>
              <ul className="atlas-active">
                {active.map((a, i) => {
                  const l = ALL_LAYERS.get(a.id)!;
                  return (
                    <li key={a.id}>
                      <div className="atlas-active-head">
                        <strong>{l.title}</strong>
                        <span className="atlas-tools">
                          <button className="btn btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Porta sopra">↑</button>
                          <button className="btn btn-small" onClick={() => move(i, 1)} disabled={i === active.length - 1} aria-label="Porta sotto">↓</button>
                          <button className="btn btn-small" onClick={() => toggle(a.id)} aria-label="Togli lo strato">✕</button>
                        </span>
                      </div>
                      <label className="small muted atlas-opacity">Trasparenza
                        <input type="range" min={0.1} max={1} step={0.05} value={a.opacity} onChange={(e) => update(a.id, { opacity: Number(e.target.value) })} />
                      </label>
                      {l.times.length > 1 && (
                        <label className="small muted">Anno{' '}
                          <select className="input input-small" value={a.time ?? ''} onChange={(e) => update(a.id, { time: e.target.value || undefined })}>
                            <option value="">più recente</option>
                            {l.times.map((t) => <option key={t} value={t}>{t.length === 8 ? t.slice(0, 4) : t}</option>)}
                          </select>
                        </label>
                      )}
                      <img className="atlas-legend" src={LEGEND(a.id)} alt={`Legenda: ${l.title}`} loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                      {l.owner && <div className="small muted">Fonte: {l.owner}</div>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className="field-label">Aggiungi strati</div>
          {GROUPS.map((g) => (
            <div key={g.label} className="atlas-group">
              <button className="atlas-group-head" aria-expanded={open === g.label} onClick={() => setOpen(open === g.label ? null : g.label)}>
                <span>{g.label}</span><span className="muted small">{g.layers.length}</span>
              </button>
              {open === g.label && (
                <ul>
                  {g.layers.map((l) => (
                    <li key={l.id}>
                      <label>
                        <input type="checkbox" checked={active.some((a) => a.id === l.id)} onChange={() => toggle(l.id)} /> {l.title}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <p className="small muted">Le lingue non sono uno strato di geo.admin.ch: verranno aggiunte come dato statistico per Comune (UST).</p>
        </aside>
        <div className="atlas-map-wrap panel">
          <div ref={box} className="atlas-map" />
          <p className="small muted atlas-credit">
            Fonte: geo.admin.ch — {sources.join(', ')}. Uso libero con citazione della fonte; alcuni dati (es. statistica della popolazione UST) richiedono autorizzazione per usi commerciali.
          </p>
        </div>
      </div>
    </div>
  );
}

export default AtlasPage;
