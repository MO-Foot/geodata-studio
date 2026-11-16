import { cached, DAY } from '../../lib/cache';
import { geoArea } from 'd3-geo';
import { CANTONS, loadLevel, type GeoLevel } from '../../geo/levels';
import { geoLabels, readCells, type JsonStat } from '../eurostat/jsonstat';
import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';

/**
 * Ufficio federale di statistica (UST/BFS) — API PxWeb (pubblica, accetta richieste dal browser).
 * Raccolta curata di indicatori per Cantoni e Comuni. Codici territoriali normalizzati in:
 *   CH (Svizzera), ct:<numero UST del Cantone>, mun:<numero UST del Comune>.
 */
const API = 'https://www.pxweb.bfs.admin.ch/api/v1/it/';

type Theme = 'Popolazione e densità' | 'Età e migrazioni' | 'Economia e lavoro' | 'Territorio e ambiente';
type Sel = Record<string, string[]>;

interface BfsDef {
  code: string;
  table: string;
  geoDim: string;
  timeDim: string;
  /** Selezioni fisse delle altre dimensioni. */
  fixed: Sel;
  /** Rapporto percentuale su una dimensione: (somma num) / (somma den) × 100; con «complement» = (den − num) / den. */
  ratio?: { dim: string; num: string[]; den: string[]; complement?: boolean };
  /** Quanti anni recenti scaricare (default tutti). */
  lastYears?: number;
  name: string;
  description: string;
  unit: string;
  theme: Theme;
  levels: GeoLevel[];
  notes?: string;
}

const CT_BY_ABBR = new Map(Object.entries(CANTONS).map(([n, [abbr]]) => [abbr, Number(n)]));

/** Codice PxWeb → codice GeoData Studio (null = livello non usato, es. distretti). */
export function normalizeGeo(code: string): string | null {
  const c = code.trim();
  if (c === '8100' || c === '99999' || c === '-99999' || c === 'CH') return 'CH';
  if (CT_BY_ABBR.has(c)) return `ct:${CT_BY_ABBR.get(c)}`;
  if (/^\d{6}$/.test(c)) return null; // distretti (es. 002105)
  if (/^\d{1,4}$/.test(c)) return `mun:${Number(c)}`;
  return null;
}

const GEO_104 = 'Kanton (-) / Bezirk (>>) / Gemeinde (......)';

export const BFS_DEFS: BfsDef[] = [
  { code: 'BFS.POP', table: 'px-x-0102010000_104', geoDim: GEO_104, timeDim: 'Jahr',
    fixed: { 'Bevölkerungstyp': ['1'], 'Geburtsort': ['-99999'], 'Staatsangehörigkeit': ['-99999'] },
    theme: 'Popolazione e densità', levels: ['cantoni', 'comuni'],
    name: 'Popolazione residente permanente (Cantoni e Comuni)', unit: 'abitanti',
    description: 'Popolazione residente permanente al 31 dicembre (statistica STATPOP).' },
  { code: 'BFS.FOREIGN', table: 'px-x-0102010000_104', geoDim: GEO_104, timeDim: 'Jahr',
    fixed: { 'Bevölkerungstyp': ['1'], 'Geburtsort': ['-99999'] },
    ratio: { dim: 'Staatsangehörigkeit', num: ['8100'], den: ['-99999'], complement: true },
    theme: 'Età e migrazioni', levels: ['cantoni', 'comuni'],
    name: 'Popolazione straniera (Cantoni e Comuni)', unit: '% della popolazione residente permanente',
    description: 'Calcolato da GeoData Studio: residenti permanenti di nazionalità non svizzera diviso il totale dei residenti permanenti (STATPOP).' },
  { code: 'BFS.BORNABROAD', table: 'px-x-0102010000_104', geoDim: GEO_104, timeDim: 'Jahr',
    fixed: { 'Bevölkerungstyp': ['1'], 'Staatsangehörigkeit': ['-99999'] },
    ratio: { dim: 'Geburtsort', num: ['2'], den: ['-99999'] },
    theme: 'Età e migrazioni', levels: ['cantoni', 'comuni'],
    name: 'Popolazione nata all\'estero (Cantoni e Comuni)', unit: '% della popolazione residente permanente',
    description: 'Calcolato da GeoData Studio: residenti permanenti nati all\'estero diviso il totale dei residenti permanenti (STATPOP).',
    notes: 'Nati all\'estero e stranieri non coincidono: molti svizzeri sono nati all\'estero e molti stranieri sono nati in Svizzera.' },
  ...([
    ['BFS.Y019', 'Giovani da 0 a 19 anni', ['0', '5', '10', '15']],
    ['BFS.Y65', 'Persone di 65 anni e più', ['65', '70', '75', '80', '85', '90', '95', '100']],
    ['BFS.Y80', 'Persone di 80 anni e più', ['80', '85', '90', '95', '100']],
  ] as const).map(([code, label, classes]) => ({
    code, table: 'px-x-0102010000_103', geoDim: GEO_104, timeDim: 'Jahr',
    fixed: { 'Bevölkerungstyp': ['1'], 'Geschlecht': ['-99999'], 'Zivilstand': ['-99999'] },
    ratio: { dim: 'Altersklasse', num: [...classes], den: ['-99999'] },
    theme: 'Età e migrazioni' as Theme, levels: ['cantoni', 'comuni'] as GeoLevel[],
    name: `${label} (Cantoni e Comuni)`, unit: '% della popolazione residente permanente',
    description: `Calcolato da GeoData Studio: residenti permanenti nelle classi d'età corrispondenti diviso il totale dei residenti permanenti (STATPOP).`,
  })),
  { code: 'BFS.JOBS', table: 'px-x-0602010000_102', geoDim: 'Gemeinde', timeDim: 'Jahr',
    fixed: { 'Wirtschaftssektor': ['999'], 'Beobachtungseinheit': ['2'] },
    theme: 'Economia e lavoro', levels: ['comuni'],
    name: 'Impieghi (posti di lavoro) per Comune', unit: 'impieghi',
    description: 'Numero di impieghi negli stabilimenti situati nel Comune (statistica STATENT). Conta i posti di lavoro dove si lavora, non dove si abita.' },
  ...([['1', 'primario'], ['2', 'secondario'], ['3', 'terziario']] as const).map(([k, label]) => ({
    code: `BFS.JOBS${k}`, table: 'px-x-0602010000_102', geoDim: 'Gemeinde', timeDim: 'Jahr',
    fixed: { 'Beobachtungseinheit': ['2'] },
    ratio: { dim: 'Wirtschaftssektor', num: [k], den: ['999'] },
    theme: 'Economia e lavoro' as Theme, levels: ['comuni'] as GeoLevel[],
    name: `Impieghi nel settore ${label} (Comuni)`, unit: '% degli impieghi',
    description: `Calcolato da GeoData Studio: impieghi nel settore ${label} diviso il totale degli impieghi nel Comune (STATENT).`,
    notes: 'Per proteggere i dati delle singole aziende l\'UST non pubblica alcuni valori dei Comuni molto piccoli: in quei casi la carta resta grigia.',
  })),
];

/** Indicatori calcolati dai confini UST GEOSTAT (superficie totale, laghi compresi). */
const DERIVED: { code: string; name: string; unit: string; theme: Theme; description: string }[] = [
  { code: 'BFS.AREA', name: 'Superficie (Cantoni e Comuni)', unit: 'km²', theme: 'Territorio e ambiente',
    description: 'Superficie totale (laghi compresi) calcolata da GeoData Studio sui confini ufficiali UST GEOSTAT 2026.' },
  { code: 'BFS.DENS', name: 'Densità della popolazione (Cantoni e Comuni)', unit: 'abitanti per km²', theme: 'Popolazione e densità',
    description: 'Calcolata da GeoData Studio: popolazione residente permanente (STATPOP) diviso la superficie totale (laghi compresi) misurata sui confini UST GEOSTAT 2026.' },
];
const R_KM = 6371.0088;

async function areas(): Promise<Map<string, { name: string; km2: number }>> {
  const out = new Map<string, { name: string; km2: number }>();
  let ch = 0;
  for (const lv of ['cantoni', 'comuni'] as const) {
    const g = await loadLevel(lv);
    for (const f of g.features) {
      const km2 = geoArea(f) * R_KM * R_KM;
      out.set(f.properties.key, { name: f.properties.name, km2 });
      if (lv === 'cantoni') ch += km2;
    }
  }
  out.set('CH', { name: 'Svizzera', km2: ch });
  return out;
}

function derivedMeta(d: (typeof DERIVED)[number]): IndicatorMeta {
  return {
    code: d.code, provider: 'bfs', name: d.name, description: d.description, unit: d.unit,
    topics: ['Svizzera', d.theme], organization: 'Ufficio federale di statistica (UST)',
    dataset: 'UST STATPOP + confini GEOSTAT', datasetId: 'px-x-0102010000_104',
    url: 'https://www.bfs.admin.ch/bfs/it/home/statistiche/popolazione.html', levels: ['cantoni', 'comuni'],
  };
}

function meta(d: BfsDef): IndicatorMeta {
  return {
    code: d.code,
    provider: 'bfs',
    name: d.name,
    description: d.description,
    unit: d.unit,
    topics: ['Svizzera', d.theme],
    organization: 'Ufficio federale di statistica (UST)',
    dataset: `UST ${d.table}`,
    datasetId: d.table,
    url: `https://www.bfs.admin.ch/asset/it/${d.table}`,
    levels: d.levels,
  };
}

async function px(table: string, body?: unknown): Promise<unknown> {
  const url = `${API}${table}/${table}.px`;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, body ? { method: 'POST', body: JSON.stringify(body) } : undefined);
    } catch {
      // l'API limita il numero di richieste: si attende e si riprova
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
      continue;
    }
    throw new Error(`UST: richiesta non valida (HTTP ${res.status}).`);
  }
  throw new Error('Il servizio dell\'UST non risponde o limita le richieste. Riprova tra un minuto.');
}

interface PxMeta { title: string; variables: { code: string; values: string[] }[] }

export const bfsProvider: DataProvider = {
  id: 'bfs',
  name: 'Ufficio federale di statistica (UST)',
  shortName: 'UST',
  datasetName: 'Statistiche cantonali e comunali',
  homepage: 'https://www.bfs.admin.ch/',

  async getCatalog() {
    return [...BFS_DEFS.map(meta), ...DERIVED.map(derivedMeta)];
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const dd = DERIVED.find((x) => x.code === code);
    if (dd) {
      return {
        ...derivedMeta(dd),
        periodicity: 'Annual',
        license: 'Uso libero con indicazione della fonte; uso commerciale su autorizzazione (OPEN-BY-ASK)',
        licenseUrl: 'https://www.bfs.admin.ch/bfs/it/home/servizi/termini-di-utilizzo.html',
        limitations:
          'La superficie è misurata sui confini cartografici generalizzati: lo scarto rispetto alla superficie ufficiale UST è di norma inferiore all\'1 %. ' +
          'I laghi sono compresi, quindi i Comuni lacustri risultano meno densi che rispetto alla sola superficie terrestre. ' +
          'Confini allo stato 2026: per gli anni precedenti i Comuni poi fusi restano grigi.',
        methodology: dd.code === 'BFS.AREA' ? 'Area sferica (d3-geo, raggio terrestre medio 6371 km) dei poligoni UST GEOSTAT 2026.' : 'Popolazione residente permanente (px-x-0102010000_104) / superficie totale calcolata.',
        rawMetadata: {},
      };
    }
    const d = BFS_DEFS.find((x) => x.code === code);
    if (!d) throw new Error(`Indicatore UST ${code} sconosciuto.`);
    return {
      ...meta(d),
      periodicity: 'Annual',
      license: 'Uso libero con indicazione della fonte; uso commerciale su autorizzazione (OPEN-BY-ASK)',
      licenseUrl: 'https://www.bfs.admin.ch/bfs/it/home/servizi/termini-di-utilizzo.html',
      limitations:
        'Confini comunali allo stato 2026: i Comuni fusi negli anni precedenti possono non coincidere con i dati di quegli anni e restare grigi. ' +
        (d.notes ?? ''),
      methodology: `Tabella UST ${d.table}; selezioni: ${Object.entries(d.fixed).map(([k, v]) => `${k}=${v.join('+')}`).join(', ')}` +
        (d.ratio ? `; rapporto su ${d.ratio.dim}: ${d.ratio.complement ? '(totale − ' : '('}${d.ratio.num.join(' + ')}) / ${d.ratio.den.join(' + ')} × 100.` : '.'),
      rawMetadata: {},
    };
  },

  async getData(code: string): Promise<SeriesData> {
    if (code === 'BFS.AREA' || code === 'BFS.DENS') {
      const a = await areas();
      const retrievedAt = new Date().toISOString();
      if (code === 'BFS.AREA') {
        const observations: Observation[] = [...a].map(([geo, v]) => ({ geo, geoNameSource: v.name, year: 2026, value: v.km2 }));
        return { provider: 'bfs', code, observations, retrievedAt };
      }
      const pop = await this.getData('BFS.POP');
      const observations = pop.observations.flatMap((o) => {
        const km2 = a.get(o.geo)?.km2;
        return km2 && o.value != null ? [{ ...o, value: o.value / km2 }] : [];
      });
      return { provider: 'bfs', code, observations, retrievedAt: pop.retrievedAt };
    }
    const d = BFS_DEFS.find((x) => x.code === code);
    if (!d) throw new Error(`Indicatore UST ${code} sconosciuto.`);
    return cached(`bfs:data:${code}`, 7 * DAY, async () => {
      const m = (await px(d.table)) as PxMeta;
      const allYears = m.variables.find((v) => v.code === d.timeDim)?.values ?? [];
      const years = d.lastYears ? allYears.slice(-d.lastYears) : allYears;
      const selFor = (code: string, nValues: number): { filter: string; values: string[] } => {
        if (code === d.geoDim) return { filter: 'all', values: ['*'] };
        if (d.ratio && code === d.ratio.dim) return { filter: 'item', values: [...new Set([...d.ratio.num, ...d.ratio.den])] };
        const f = d.fixed[code];
        if (!f) throw new Error(`Configurazione UST incompleta: manca la dimensione «${code}» (${nValues} valori).`);
        return { filter: 'item', values: f };
      };
      // l'API accetta al massimo 100 000 celle per richiesta: si scarica a blocchi di anni
      let cellsPerYear = 1;
      for (const v of m.variables) if (v.code !== d.timeDim) cellsPerYear *= v.code === d.geoDim ? v.values.length : selFor(v.code, v.values.length).values.length;
      const perChunk = Math.max(1, Math.floor(90000 / cellsPerYear));
      const cells: ReturnType<typeof readCells> = [];
      let labels: Record<string, string> = {};
      for (let i = 0; i < years.length; i += perChunk) {
        const chunk = years.slice(i, i + perChunk);
        const query = m.variables.map((v) => ({ code: v.code, selection: v.code === d.timeDim ? { filter: 'item', values: chunk } : selFor(v.code, v.values.length) }));
        const j = (await px(d.table, { query, response: { format: 'json-stat2' } })) as JsonStat;
        labels = { ...labels, ...geoLabels(j, d.geoDim) };
        cells.push(...readCells(j, d.ratio?.dim, d.geoDim, d.timeDim));
      }
      const clean = (s: string) => s.replace(/^[-\s>.]+/, '').replace(/^\d{1,4}\s+/, '').trim();
      const observations: Observation[] = [];
      if (d.ratio) {
        const acc = new Map<string, { num: number; den: number; n: number; m: number }>();
        for (const c of cells) {
          const k = `${c.geo}|${c.time}`;
          const a = acc.get(k) ?? { num: 0, den: 0, n: 0, m: 0 };
          if (d.ratio.num.includes(c.split!)) { a.num += c.value; a.n++; }
          if (d.ratio.den.includes(c.split!)) { a.den += c.value; a.m++; }
          acc.set(k, a);
        }
        for (const [k, a] of acc) {
          if (a.n !== d.ratio.num.length || a.m !== d.ratio.den.length || a.den <= 0) continue;
          const [raw, time] = k.split('|');
          const geo = normalizeGeo(raw);
          if (!geo) continue;
          const v = d.ratio.complement ? ((a.den - a.num) / a.den) * 100 : (a.num / a.den) * 100;
          observations.push({ geo, geoNameSource: clean(labels[raw] ?? raw), year: Number(time), value: v });
        }
      } else {
        for (const c of cells) {
          const geo = normalizeGeo(c.geo);
          if (!geo) continue;
          observations.push({ geo, geoNameSource: clean(labels[c.geo] ?? c.geo), year: Number(c.time), value: c.value });
        }
      }
      return { provider: 'bfs', code, observations, retrievedAt: new Date().toISOString() } satisfies SeriesData;
    });
  },
};
