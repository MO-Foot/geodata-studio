import countries from 'i18n-iso-countries';
import itLocale from 'i18n-iso-countries/langs/it.json';
import { unzipSync } from 'fflate';
import { cached, DAY } from '../../lib/cache';
import type { GeoLevel } from '../../geo/levels';
import type { DataProvider, DimSpec, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { isTable, tableCatalog, tableData, tableDetails, tableDims, tableSetDim } from './tabelle';
import { USTAT_CUBES, type UstatCubeInfo } from './cubes';
import { decodePx, flatIndex, parsePx, type PxCube } from './px';

countries.registerLocale(itLocale);

/**
 * Ufficio di statistica del Cantone Ticino (USTAT): tabelle interattive («cubi») in formato px.
 * Ogni cubo diventa un indicatore; le dimensioni diverse da territorio e tempo si scelgono
 * (predefinito: le categorie «totale»). Codice: «<CUBO>~<i1>.<i2>…» con gli indici delle categorie.
 */
const ZIP = (code: string) => `https://www3.ti.ch/DFE/DR/USTAT/allegati/cubo/cubi_${code}_px.zip`;
const PAGE = 'https://www3.ti.ch/DFE/DR/USTAT/index.php?fuseaction=interattivi.tabelle_interattive';

const TIME_RE = /^(anno|semestre|anno scolastico)$/i;
const GEO_RE = /comune|distretto|cantone|regione|paese|luogo di residenza/i;
const TOTAL_RE = /totale|^total$/i;

export interface CubeShape {
  cube: PxCube;
  timeDim: number;
  geoDim: number;
  /** Dimensioni da scegliere, nell'ordine del cubo. */
  free: number[];
  defaults: number[];
  /** La dimensione territoriale elenca Paesi (commercio estero). */
  countriesDim: boolean;
}

/** Nomi di Paese usati dall'UDSC che la libreria ISO non riconosce. */
const COUNTRY_ALIASES: Record<string, string> = {
  'Isole Faer Oer': 'FRO', Cechia: 'CZE', 'Bosnia e Erzegovina': 'BIH', Moldova: 'MDA', Belarus: 'BLR', 'Isole di Aland': 'ALA',
  "Côte d'Ivoire": 'CIV', 'Cabo Verde': 'CPV', Kenia: 'KEN', 'Congo (Brazzaville)': 'COG', 'Congo (Kinshasa)': 'COD', Maurizio: 'MUS',
  Riunione: 'REU', Seicelle: 'SYC', "Territori britannici nell'oceano indiano": 'IOT', "Sant'Elena": 'SHN', 'Guiana Francese': 'GUF',
  Panama: 'PAN', Portorico: 'PRI', 'Saint-Pierre e Miquelon': 'SPM', 'Stati Uniti': 'USA', 'Saint Lucia': 'LCA', 'Saint-Martin (Francia)': 'MAF',
  Monserrat: 'MSR', 'Isole Georgia del Sud e Sandwich del Sud': 'SGS', 'Sint Maarten (Paesi Bassi)': 'SXM', 'Bonaire, Saint Eustatius e Saba': 'BES',
  Bahrein: 'BHR', 'Brunei Darussalam': 'BRN', Myanmar: 'MMR', 'Taiwan (Taipei cinese)': 'TWN', Malaysia: 'MYS', 'Corea (Nord)': 'PRK',
  'Corea (Sud)': 'KOR', 'Timor-Leste': 'TLS', Palestina: 'PSE', Kazakstan: 'KAZ', Micronesia: 'FSM', 'Marianne del Nord': 'MNP',
  'Isole Cocos': 'CCK', 'Isola Christmas': 'CXR', 'Territori delle terre australi e antartiche francesi': 'ATF',
};

/** Codice territoriale per un valore della dimensione geografica. */
export function geoOf(value: string, countriesDim = false): { geo: string; name: string } | null {
  const v = value.trim();
  if (countriesDim && /^totale$/i.test(v)) return { geo: 'WLD', name: 'Totale (tutti i Paesi)' };
  if (COUNTRY_ALIASES[v]) return { geo: COUNTRY_ALIASES[v], name: v };
  const m = v.match(/^(\d{4})\s+(.+)$/);
  if (m) {
    const n = Number(m[1]);
    if (n === 1000) return { geo: 'ct:21', name: 'Ticino' };
    if (n >= 5000 && n < 5500) return { geo: `mun:${n}`, name: m[2] };
    return null;
  }
  if (/^(ticino|totale)$/i.test(v)) return { geo: 'ct:21', name: 'Ticino' };
  if (/^svizzera$/i.test(v)) return { geo: 'CH', name: 'Svizzera' };
  if (/^senza indicazione|altra provenienza/i.test(v)) return null;
  const a3 = countries.getAlpha3Code(v, 'it');
  if (a3) return { geo: a3, name: v };
  // distretti, grandi regioni: solo per i grafici (nessun confine cartografico)
  const d = v.replace(/^distretto di\s+/i, '');
  return { geo: `area:${d}`, name: d };
}

export function shapeOf(cube: PxCube): CubeShape {
  const timeDim = cube.dims.findIndex((d) => TIME_RE.test(d.name.trim()));
  // dimensione territoriale: quella con più voci (es. «paese» e non «cantone» nel commercio estero)
  let geoDim = -1;
  cube.dims.forEach((d, i) => {
    if (i !== timeDim && GEO_RE.test(d.name) && (geoDim < 0 || d.values.length > cube.dims[geoDim].values.length)) geoDim = i;
  });
  const free = cube.dims.map((_, i) => i).filter((i) => i !== timeDim && i !== geoDim);
  const defaults = free.map((i) => {
    const vals = cube.dims[i].values;
    const ti = vals.findIndex((v) => /^ticino$/i.test(v.trim()));
    return ti >= 0 ? ti : Math.max(0, vals.findIndex((v) => TOTAL_RE.test(v)));
  });
  const countriesDim = geoDim >= 0 && /paese/i.test(cube.dims[geoDim].name);
  return { cube, timeDim, geoDim, free, defaults, countriesDim };
}

/** «20260626 08:36:43» → «2026-06-26». */
export function isoDate(d?: string): string | undefined {
  const m = d?.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

const DIM_LABELS: Record<string, string> = {
  statistica: 'Misura', statistiche: 'Misura', misura: 'Misura', unità: 'Misura', cont_descrizione: 'Misura',
  classe_dim_add: 'Classe dimensionale (addetti)', privato_pubblico: 'Settore pubblico o privato', settore_economico: 'Settore economico',
  divisione: 'Divisione economica (NOGA 2008)', sezione_noga2008: 'Sezione economica (NOGA 2008)', noga08_2_descr: 'Divisione economica (NOGA 2008)',
  noga03_desc: 'Gruppo economico (NOGA)', cpa_2_1_descr: 'Divisione di prodotti (CPA)', residenti_2: 'Residenti o frontalieri',
  formazione2: 'Formazione', stato_att: 'Stato di attività', stato_attività_potenziale: 'Stato di attività potenziale',
  grado_formazione: 'Grado di formazione', classe_eta: 'Classe d’età', classi_eta: 'Classe d’età', part_descrizione: 'Lista',
  modalita: 'Modalità', epoca_costruzione: 'Epoca di costruzione', tipo_edificio: 'Tipo di edificio',
  composizione_del_nucleo_famigliare: 'Composizione del nucleo familiare',
};
/** Nome leggibile di una dimensione del cubo. */
export function dimLabel(name: string) {
  const l = DIM_LABELS[name.trim().toLowerCase()];
  if (l) return l;
  const t = name.replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function parseCode(code: string): { cube: string; sel?: number[] } {
  const [cube, s] = code.split('~');
  return { cube, sel: s ? s.split('.').map(Number) : undefined };
}
export const makeCode = (cube: string, sel: number[]) => `${cube}~${sel.join('.')}`;

const memory = new Map<string, Promise<CubeShape>>();
const memoryShape = new Map<string, CubeShape>();

export function loadCube(cubeCode: string): Promise<CubeShape> {
  let p = memory.get(cubeCode);
  if (!p) {
    p = (async () => {
      const text = await cached(`ustat:px:${cubeCode}`, 7 * DAY, async () => {
        let res: Response;
        try {
          res = await fetch(ZIP(cubeCode));
        } catch {
          throw new Error('Il sito dell’USTAT non è raggiungibile. Riprova più tardi.');
        }
        if (!res.ok) throw new Error(`USTAT: tabella ${cubeCode} non disponibile (HTTP ${res.status}).`);
        const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
        const name = Object.keys(files).find((f) => f.toLowerCase().endsWith('.px'));
        if (!name) throw new Error(`USTAT: l’archivio ${cubeCode} non contiene un file px.`);
        return decodePx(files[name]);
      });
      const shape = shapeOf(parsePx(text));
      memoryShape.set(cubeCode, shape);
      return shape;
    })();
    memory.set(cubeCode, p);
    p.catch(() => memory.delete(cubeCode));
  }
  return p;
}

function info(cube: string): UstatCubeInfo {
  const i = USTAT_CUBES.find((c) => c.code === cube);
  if (!i) throw new Error(`Tabella USTAT ${cube} sconosciuta.`);
  return i;
}

/** Livelli cartografici possibili secondo i territori del cubo. */
function levelsOf(s: CubeShape): GeoLevel[] {
  if (s.geoDim < 0) return [];
  const geos = s.cube.dims[s.geoDim].values.map((v) => geoOf(v, s.countriesDim)).filter(Boolean).map((g) => g!.geo);
  const out: GeoLevel[] = [];
  if (geos.some((g) => g.startsWith('mun:'))) out.push('comuni');
  if (geos.filter((g) => /^[A-Z]{3}$/.test(g)).length > 20) out.push('paesi');
  return out;
}

const STAT_RE = /^statistic|misura|unità|^stato_att/i;

/** «Bilancio demografico, secondo il sesso…» → «Bilancio demografico». */
export const shortTitle = (t: string) => t.split(/,? secondo |, per |, in Ticino|, in Svizzera| per grande regione/)[0].trim();

function describeSel(s: CubeShape, sel: number[]) {
  const parts: string[] = [];
  let stat = '';
  // unità: quella del file, se è una sola (alcuni file elencano tutte le misure)
  const unit = s.cube.units && !s.cube.units.includes(',') ? s.cube.units : '';
  s.free.forEach((d, k) => {
    const dim = s.cube.dims[d];
    const v = (dim.values[sel[k]] ?? dim.values[0]).replace(/_/g, ' ').trim();
    if (STAT_RE.test(dim.name)) { stat = v.charAt(0).toUpperCase() + v.slice(1); return; }
    if (!TOTAL_RE.test(v) && !/^ticino$/i.test(v)) parts.push(v);
  });
  return { stat, parts, unit };
}

/** Nome leggibile (anche come titolo della carta): misura scelta, tabella abbreviata, categorie. */
function nameOf(i: UstatCubeInfo, d: ReturnType<typeof describeSel>) {
  const head = d.stat ? `${d.stat} — ${shortTitle(i.title)}` : shortTitle(i.title);
  return d.parts.length ? `${head} (${d.parts.join(', ')})` : head;
}

function meta(i: UstatCubeInfo, code: string, extra?: { name?: string; unit?: string; levels?: GeoLevel[] }): IndicatorMeta {
  return {
    code,
    provider: 'ustat',
    name: extra?.name ?? i.title,
    description: `Tabella interattiva USTAT ${i.code}. Le categorie (sesso, nazionalità, settore…) si scelgono nella scheda, nel Laboratorio cartografico o nei Grafici.`,
    unit: extra?.unit,
    topics: ['Ticino', i.theme],
    organization: 'Ufficio di statistica del Cantone Ticino (USTAT)',
    dataset: `USTAT cubi_${i.code}`,
    datasetId: i.code,
    url: PAGE,
    levels: extra?.levels,
  };
}

export const ustatProvider: DataProvider = {
  id: 'ustat',
  name: 'Ufficio di statistica del Cantone Ticino (USTAT)',
  shortName: 'USTAT',
  datasetName: 'Tabelle interattive (cubi)',
  homepage: 'https://www.ti.ch/ustat',

  async getCatalog() {
    // le dimensioni non sono note senza scaricare i cubi: il catalogo usa il codice del cubo con le categorie predefinite
    return [...tableCatalog(), ...USTAT_CUBES.map((c) => meta(c, c.code))];
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    if (isTable(code)) return tableDetails(code);
    const { cube, sel } = parseCode(code);
    const i = info(cube);
    const s = await loadCube(cube);
    const chosen = sel ?? s.defaults;
    const d = describeSel(s, chosen);
    return {
      ...meta(i, code, { name: nameOf(i, d), unit: d.unit || undefined, levels: levelsOf(s) }),
      description: `${i.title}. Tabella interattiva USTAT ${i.code}: le categorie si scelgono nella scheda, nel Laboratorio cartografico o nei Grafici.`,
      periodicity: 'Annual',
      license: 'Riproduzione autorizzata con citazione della fonte (USTAT)',
      licenseUrl: 'https://www.ti.ch/ustat',
      limitations: [
        `Categorie scelte: ${s.free.map((dd, k) => `${dimLabel(s.cube.dims[dd].name)} = ${s.cube.dims[dd].values[chosen[k]]}`).join('; ') || 'nessuna'}.`,
        levelsOf(s).length ? '' : 'Questa tabella non ha dati per Comune o per Paese: si usa nei Grafici, non sulla carta.',
        ...s.cube.notes.filter((n) => !/^https?:/.test(n)).slice(0, 4),
      ].filter(Boolean).join(' '),
      methodology: s.cube.source || undefined,
      rawMetadata: {},
    };
  },

  dims: {
    async load(code: string): Promise<DimSpec[]> {
      if (isTable(code)) return tableDims(code);
      const { cube, sel } = parseCode(code);
      const s = await loadCube(cube);
      const chosen = sel ?? s.defaults;
      return s.free.map((d, k) => ({
        label: dimLabel(s.cube.dims[d].name),
        value: String(chosen[k] ?? 0),
        options: s.cube.dims[d].values.map((v, i) => ({ value: String(i), label: v.replace(/_/g, ' ') })),
      }));
    },
    set(code: string, index: number, value: string) {
      if (isTable(code)) return tableSetDim(code, index, value);
      const { cube, sel } = parseCode(code);
      const s = memoryShape.get(cube);
      const next = [...(sel ?? s?.defaults ?? [])];
      next[index] = Number(value);
      return makeCode(cube, next);
    },
  },

  async getData(code: string): Promise<SeriesData> {
    if (isTable(code)) return tableData(code);
    const { cube, sel } = parseCode(code);
    const s = await loadCube(cube);
    const chosen = sel ?? s.defaults;
    const { cube: c, timeDim, geoDim, free } = s;
    // tabelle senza dimensione temporale: anno dal titolo o dalla data di aggiornamento
    const fixedYear = (c.title.match(/(?:19|20)\d{2}/g) ?? []).pop() ?? c.lastUpdated?.match(/(?:19|20)\d{2}/)?.[0] ?? '';
    const years = timeDim >= 0 ? c.dims[timeDim].values : [fixedYear];
    const geos = geoDim >= 0 ? c.dims[geoDim].values : ['Ticino'];
    const pos = new Array(c.dims.length).fill(0);
    free.forEach((d, k) => { pos[d] = chosen[k] ?? 0; });
    const observations: Observation[] = [];
    geos.forEach((gv, gi) => {
      const g = geoDim >= 0 ? geoOf(gv, s.countriesDim) : { geo: 'ct:21', name: 'Ticino' };
      if (!g) return;
      if (geoDim >= 0) pos[geoDim] = gi;
      years.forEach((yv, yi) => {
        if (timeDim >= 0) pos[timeDim] = yi;
        const value = c.data[flatIndex(c, pos)];
        if (value == null) return;
        // «2000/01» → 2000; «2025» → 2025
        const year = Number(String(yv).slice(0, 4));
        if (!Number.isFinite(year)) return;
        observations.push({ geo: g.geo, geoNameSource: g.name, year, value });
      });
    });
    return { provider: 'ustat', code, observations, retrievedAt: new Date().toISOString(), lastUpdated: isoDate(c.lastUpdated) };
  },
};
