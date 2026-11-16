import { useEffect, useState } from 'react';
import { PageHeader } from '../components/Layout';
import { cacheSize, clearCache } from '../lib/cache';
import { METHOD_LABELS, PALETTES, paletteColors, type ClassMethod, type PaletteId } from '../lib/classify';
import { projectStore, type Projection } from '../store/projects';
import { DEFAULT_SETTINGS, useSettings, type Settings as S } from '../store/settings';

export function Settings() {
  const { settings, update } = useSettings();
  const [entries, setEntries] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    cacheSize().then(setEntries).catch(() => setEntries(null));
  }, []);

  return (
    <div className="page narrow">
      <PageHeader title="Impostazioni" intro="Preferenze predefinite per carte, grafici ed esportazioni." />

      <section className="panel settings">
        <div className="panel-title">Aspetto</div>
        <div className="segmented">
          <button className={settings.theme === 'sobrio' ? 'on' : ''} onClick={() => update({ theme: 'sobrio' })}>Sobrio</button>
          <button className={settings.theme === 'cartografico' ? 'on' : ''} onClick={() => update({ theme: 'cartografico' })}>Cartografico</button>
        </div>
      </section>

      <section className="panel settings">
        <div className="panel-title">Carte</div>
        <div className="field">
          <label>Classificazione predefinita</label>
          <select value={settings.method} onChange={(e) => update({ method: e.target.value as ClassMethod })}>
            {Object.entries(METHOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field-row">
          <div className="field">
            <label>Numero di classi</label>
            <select value={settings.classes} onChange={(e) => update({ classes: Number(e.target.value) })}>
              {[3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Colori</label>
            <select value={settings.palette} onChange={(e) => update({ palette: e.target.value as PaletteId })}>
              {Object.entries(PALETTES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Proiezione</label>
            <select value={settings.projection} onChange={(e) => update({ projection: e.target.value as Projection })}>
              <option value="equalEarth">Equal Earth</option>
              <option value="naturalEarth">Natural Earth</option>
              <option value="mercator">Mercatore</option>
            </select>
          </div>
        </div>
        <div className="palette-preview">{paletteColors(settings.palette, settings.classes).map((c) => <span key={c} style={{ background: c }} />)}</div>
      </section>

      <section className="panel settings">
        <div className="panel-title">Esportazione</div>
        <div className="field">
          <label>Risoluzione PNG</label>
          <select value={settings.pngScale} onChange={(e) => update({ pngScale: Number(e.target.value) as S['pngScale'] })}>
            <option value={1}>Standard (×1, 1200 px)</option>
            <option value={2}>Alta (×2, 2400 px) — consigliata per proiettore e slide</option>
            <option value={3}>Molto alta (×3)</option>
            <option value={4}>Stampa (×4)</option>
          </select>
        </div>
        <div className="field">
          <label>Firma nell'elaborazione</label>
          <input className="input" value={settings.author} placeholder="Es. Prof. M. Rossi — Scuola media di …" onChange={(e) => update({ author: e.target.value })} />
          <div className="hint">Compare nella riga «elaborazione» sotto carte e grafici. Se vuoto: «GeoData Studio».</div>
        </div>
      </section>

      <section className="panel settings">
        <div className="panel-title">Dati e memoria</div>
        <p className="small">
          Archivio progetti: <strong>{projectStore.label}</strong>. Il collegamento a Firebase (accesso protetto e sincronizzazione) è previsto nella fase successiva.
        </p>
        <p className="small">
          Cache delle fonti: {entries ?? '—'} elementi. Catalogo e metadati vengono riscaricati dopo 7 giorni, le serie di dati dopo 24 ore.
        </p>
        <div className="btn-row">
          <button
            className="btn"
            onClick={async () => {
              const n = await clearCache();
              setEntries(0);
              setMsg(`Cache svuotata (${n} elementi). I dati verranno riscaricati dalle fonti.`);
            }}
          >Svuota la cache</button>
          <button className="btn" onClick={() => { update(DEFAULT_SETTINGS); setMsg('Preferenze ripristinate.'); }}>Ripristina preferenze</button>
        </div>
        {msg && <p className="notice">{msg}</p>}
      </section>
    </div>
  );
}
