import { cached, DAY } from '../../lib/cache';
import type { GeoLevel } from '../../geo/levels';
import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { geoLabels, readCells, type JsonStat } from './jsonstat';

/**
 * Eurostat — statistiche regionali (NUTS), API di diffusione JSON-stat (pubblica, accetta richieste dal browser).
 * Raccolta curata di indicatori per quattro temi: popolazione, età e migrazioni, economia e lavoro, territorio.
 * Ogni definizione indica dataset e filtri ufficiali; i codici sono verificati sull'API.
 */
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';

type Theme = 'Popolazione e densità' | 'Età e migrazioni' | 'Economia e lavoro' | 'Territorio e ambiente' | 'Lingue';

interface EsDef {
  code: string;
  dataset: string;
  filters: Record<string, string>;
  /** Rapporto percentuale: somma dei valori «num» / somma dei valori «den» della dimensione indicata. */
  ratio?: { dim: string; num: string[]; den: string[] };
  name: string;
  description: string;
  unit: string;
  levels: GeoLevel[];
  theme: Theme;
  notes?: string;
}

const NUTS_ALL: GeoLevel[] = ['nuts0', 'nuts1', 'nuts2', 'nuts3'];
const NUTS_TO2: GeoLevel[] = ['nuts0', 'nuts1', 'nuts2'];

const NUTS0: GeoLevel[] = ['nuts0'];

export const EUROSTAT_DEFS: EsDef[] = [
  // ---- Lingue straniere (indagine sull'educazione degli adulti; statistiche scolastiche UOE), solo per Paese ----
  { code: 'ES.LANG0', dataset: 'edat_aes_l21', filters: { n_lang: '0', sex: 'T', age: 'Y25-64', unit: 'PC' }, theme: 'Lingue', levels: NUTS0,
    name: 'Adulti che non conoscono nessuna lingua straniera', unit: '% delle persone di 25–64 anni',
    description: 'Persons knowing foreign languages by number of foreign languages: quota di adulti (25–64 anni) che dichiarano di non conoscere lingue straniere.',
    notes: 'Indagine sull’educazione degli adulti (AES): rilevazioni 2007, 2011, 2016 e 2022. Conoscenza dichiarata dagli intervistati, non misurata con un test.' },
  { code: 'ES.LANG1', dataset: 'edat_aes_l21', filters: { n_lang: '1', sex: 'T', age: 'Y25-64', unit: 'PC' }, theme: 'Lingue', levels: NUTS0,
    name: 'Adulti che conoscono una lingua straniera', unit: '% delle persone di 25–64 anni',
    description: 'Persons knowing foreign languages by number of foreign languages: quota di adulti (25–64 anni) che conoscono esattamente una lingua straniera.',
    notes: 'Indagine sull’educazione degli adulti (AES): rilevazioni 2007, 2011, 2016 e 2022. Conoscenza dichiarata.' },
  { code: 'ES.LANG2', dataset: 'edat_aes_l21', filters: { n_lang: '2', sex: 'T', age: 'Y25-64', unit: 'PC' }, theme: 'Lingue', levels: NUTS0,
    name: 'Adulti che conoscono due lingue straniere', unit: '% delle persone di 25–64 anni',
    description: 'Persons knowing foreign languages by number of foreign languages: quota di adulti (25–64 anni) che conoscono due lingue straniere.',
    notes: 'Indagine sull’educazione degli adulti (AES): rilevazioni 2007, 2011, 2016 e 2022. Conoscenza dichiarata.' },
  { code: 'ES.LANG3', dataset: 'edat_aes_l21', filters: { n_lang: 'GE3', sex: 'T', age: 'Y25-64', unit: 'PC' }, theme: 'Lingue', levels: NUTS0,
    name: 'Adulti che conoscono tre o più lingue straniere', unit: '% delle persone di 25–64 anni',
    description: 'Persons knowing foreign languages by number of foreign languages: quota di adulti (25–64 anni) che conoscono tre o più lingue straniere.',
    notes: 'Indagine sull’educazione degli adulti (AES): rilevazioni 2007, 2011, 2016 e 2022. Conoscenza dichiarata.' },
  { code: 'ES.LANGAVG2', dataset: 'educ_uoe_lang03', filters: { isced11: 'ED2', unit: 'NR' }, theme: 'Lingue', levels: NUTS0,
    name: 'Lingue straniere studiate per allievo, scuola media (secondario inferiore)', unit: 'numero medio di lingue per allievo',
    description: 'Average number of foreign languages studied per pupil, lower secondary education (ISCED 2).',
    notes: 'Statistiche scolastiche UOE: Paesi dell’UE e alcuni altri; la Svizzera non è compresa.' },
  { code: 'ES.LANGAVG1', dataset: 'educ_uoe_lang03', filters: { isced11: 'ED1', unit: 'NR' }, theme: 'Lingue', levels: NUTS0,
    name: 'Lingue straniere studiate per allievo, scuola elementare (primaria)', unit: 'numero medio di lingue per allievo',
    description: 'Average number of foreign languages studied per pupil, primary education (ISCED 1).',
    notes: 'Statistiche scolastiche UOE: Paesi dell’UE e alcuni altri; la Svizzera non è compresa.' },
  ...([['ENG', 'l’inglese'], ['FRE', 'il francese'], ['GER', 'il tedesco'], ['ITA', 'l’italiano'], ['SPA', 'lo spagnolo']] as const).map(([lang, it]): EsDef => ({
    code: `ES.LANG.${lang}`, dataset: 'educ_uoe_lang01', filters: { language: lang, isced11: 'ED2', unit: 'PC' }, theme: 'Lingue', levels: NUTS0,
    name: `Allievi della scuola media che studiano ${it} come lingua straniera`, unit: '% degli allievi del secondario inferiore',
    description: `Pupils by education level and modern foreign language studied: quota degli allievi del secondario inferiore (ISCED 2) che studiano ${it}.`,
    notes: 'Statistiche scolastiche UOE (lingue studiate come lingue straniere moderne): Paesi dell’UE e alcuni altri; la Svizzera non è compresa.',
  })),

  // Popolazione e densità
  { code: 'ES.DENS', dataset: 'demo_r_d3dens', filters: { unit: 'PER_KM2' }, theme: 'Popolazione e densità', levels: NUTS_ALL,
    name: 'Densità di popolazione (regioni europee)', unit: 'abitanti per km²',
    description: 'Population density by NUTS 3 region: popolazione media annua divisa per la superficie del territorio.' },
  { code: 'ES.POP', dataset: 'demo_r_pjanaggr3', filters: { unit: 'NR', sex: 'T', age: 'TOTAL' }, theme: 'Popolazione e densità', levels: NUTS_ALL,
    name: 'Popolazione al 1° gennaio (regioni europee)', unit: 'abitanti',
    description: 'Population on 1 January by broad age group, sex and NUTS 3 region: residenti al 1° gennaio, totale.' },
  { code: 'ES.GROWRT', dataset: 'demo_r_gind3', filters: { indic_de: 'GROWRT' }, theme: 'Popolazione e densità', levels: NUTS_ALL,
    name: 'Tasso di variazione della popolazione (regioni europee)', unit: 'per 1000 abitanti',
    description: 'Crude rate of total population change: variazione della popolazione nell\'anno per 1000 abitanti (saldo naturale + saldo migratorio).' },
  // Età e migrazioni
  { code: 'ES.MEDAGE', dataset: 'demo_r_pjanind3', filters: { indic_de: 'MEDAGEPOP', unit: 'YR' }, theme: 'Età e migrazioni', levels: NUTS_ALL,
    name: 'Età mediana della popolazione (regioni europee)', unit: 'anni',
    description: 'Median age of population: metà della popolazione è più giovane e metà più anziana di questa età.' },
  { code: 'ES.Y65', dataset: 'demo_r_pjanind3', filters: { indic_de: 'PC_Y65_MAX', unit: 'PC' }, theme: 'Età e migrazioni', levels: NUTS_ALL,
    name: 'Popolazione con 65 anni o più (regioni europee)', unit: '% della popolazione',
    description: 'Proportion of population aged 65 years and more.' },
  { code: 'ES.Y014', dataset: 'demo_r_pjanind3', filters: { indic_de: 'PC_Y0_14', unit: 'PC' }, theme: 'Età e migrazioni', levels: NUTS_ALL,
    name: 'Popolazione da 0 a 14 anni (regioni europee)', unit: '% della popolazione',
    description: 'Proportion of population aged 0-14 years.' },
  { code: 'ES.OLDDEP', dataset: 'demo_r_pjanind3', filters: { indic_de: 'OLDDEP1', unit: 'PC' }, theme: 'Età e migrazioni', levels: NUTS_ALL,
    name: 'Indice di dipendenza degli anziani (regioni europee)', unit: 'persone 65+ ogni 100 persone 15–64',
    description: 'Old dependency ratio 1st variant (population 65 and over to population 15 to 64 years).' },
  { code: 'ES.MIGRT', dataset: 'demo_r_gind3', filters: { indic_de: 'CNMIGRATRT' }, theme: 'Età e migrazioni', levels: NUTS_ALL,
    name: 'Saldo migratorio (regioni europee)', unit: 'per 1000 abitanti',
    description: 'Crude rate of net migration plus statistical adjustment: differenza tra immigrati ed emigrati per 1000 abitanti, incluse le correzioni statistiche.',
    notes: 'Il saldo comprende le correzioni statistiche (differenza tra variazione totale e saldo naturale): non è solo migrazione in senso stretto.' },
  { code: 'ES.FORBORN', dataset: 'lfst_r_lfsd2pwc', filters: { unit: 'THS_PER', wstatus: 'POP', sex: 'T', age: 'Y15-64' },
    ratio: { dim: 'c_birth', num: ['FOR'], den: ['TOTAL'] }, theme: 'Età e migrazioni', levels: NUTS_TO2,
    name: 'Popolazione nata all\'estero, 15–64 anni (regioni europee)', unit: '% della popolazione 15–64',
    description: 'Calcolato da GeoData Studio: persone nate in un altro paese diviso il totale (Population in private households by country of birth, NUTS 2), indagine sulle forze di lavoro.',
    notes: 'Stima campionaria (indagine sulle forze di lavoro), solo economie domestiche private.' },
  // Economia e lavoro
  { code: 'ES.GDPPPS', dataset: 'nama_10r_2gdp', filters: { unit: 'PPS_EU27_2020_HAB' }, theme: 'Economia e lavoro', levels: NUTS_TO2,
    name: 'PIL pro capite in standard di potere d\'acquisto (regioni europee)', unit: 'SPA per abitante (UE27 = riferimento)',
    description: 'GDP at current market prices, purchasing power standard per inhabitant: confrontabile tra paesi perché corregge le differenze di prezzo.' },
  { code: 'ES.GDPEUR', dataset: 'nama_10r_3gdp', filters: { unit: 'EUR_HAB' }, theme: 'Economia e lavoro', levels: NUTS_ALL,
    name: 'PIL pro capite in euro (regioni europee)', unit: 'EUR per abitante',
    description: 'GDP at current market prices, euro per inhabitant.',
    notes: 'Il PIL regionale per abitante è più alto dove molti lavoratori arrivano da altre regioni (pendolari): è un indicatore di produzione, non di reddito dei residenti.' },
  { code: 'ES.UNEMP', dataset: 'lfst_r_lfu3rt', filters: { isced11: 'TOTAL', sex: 'T', age: 'Y15-74', unit: 'PC' }, theme: 'Economia e lavoro', levels: NUTS_TO2,
    name: 'Tasso di disoccupazione (regioni europee)', unit: '% delle forze di lavoro 15–74',
    description: 'Unemployment rates by NUTS 2 region: disoccupati in percentuale delle forze di lavoro, 15–74 anni.' },
  { code: 'ES.EMPRT', dataset: 'lfst_r_lfe2emprt', filters: { sex: 'T', age: 'Y20-64', unit: 'PC' }, theme: 'Economia e lavoro', levels: NUTS_TO2,
    name: 'Tasso di occupazione 20–64 anni (regioni europee)', unit: '% della popolazione 20–64',
    description: 'Employment rates by NUTS 2 region: occupati in percentuale della popolazione di 20–64 anni.' },
  { code: 'ES.EMPAGR', dataset: 'nama_10r_3empers', filters: { unit: 'THS', wstatus: 'EMP' }, ratio: { dim: 'nace_r2', num: ['A'], den: ['TOTAL'] },
    theme: 'Economia e lavoro', levels: NUTS_ALL, name: 'Occupati nel settore primario (regioni europee)', unit: '% degli occupati',
    description: 'Calcolato da GeoData Studio: occupati in agricoltura, silvicoltura e pesca (NACE A) diviso il totale degli occupati.' },
  { code: 'ES.EMPIND', dataset: 'nama_10r_3empers', filters: { unit: 'THS', wstatus: 'EMP' }, ratio: { dim: 'nace_r2', num: ['B-E', 'F'], den: ['TOTAL'] },
    theme: 'Economia e lavoro', levels: NUTS_ALL, name: 'Occupati nel settore secondario (regioni europee)', unit: '% degli occupati',
    description: 'Calcolato da GeoData Studio: occupati in industria ed edilizia (NACE B–E e F) diviso il totale degli occupati.' },
  { code: 'ES.EMPSER', dataset: 'nama_10r_3empers', filters: { unit: 'THS', wstatus: 'EMP' }, ratio: { dim: 'nace_r2', num: ['G-J', 'K-N', 'O-U'], den: ['TOTAL'] },
    theme: 'Economia e lavoro', levels: NUTS_ALL, name: 'Occupati nel settore terziario (regioni europee)', unit: '% degli occupati',
    description: 'Calcolato da GeoData Studio: occupati nei servizi (NACE G–J, K–N e O–U) diviso il totale degli occupati.' },
  // Territorio e ambiente
  { code: 'ES.AREA', dataset: 'reg_area3', filters: { landuse: 'TOTAL', unit: 'KM2' }, theme: 'Territorio e ambiente', levels: NUTS_ALL,
    name: 'Superficie totale (regioni europee)', unit: 'km²', description: 'Area by NUTS 3 region: superficie totale.' },
  { code: 'ES.LCART', dataset: 'lan_lcv_ovw', filters: { landcover: 'A00', unit: 'PC' }, theme: 'Territorio e ambiente', levels: NUTS_TO2,
    name: 'Superficie artificiale (edifici, strade, aree impermeabili) (regioni europee)', unit: '% della superficie',
    description: 'Land cover overview, artificial land (LUCAS): quota della superficie coperta da edifici e superfici artificiali.',
    notes: 'Indagine LUCAS a campione, ogni 3–4 anni; copre i paesi dell\'Unione europea.' },
  { code: 'ES.LCWOOD', dataset: 'lan_lcv_ovw', filters: { landcover: 'C00', unit: 'PC' }, theme: 'Territorio e ambiente', levels: NUTS_TO2,
    name: 'Superficie boscata (regioni europee)', unit: '% della superficie',
    description: 'Land cover overview, woodland (LUCAS): quota della superficie coperta da bosco.',
    notes: 'Indagine LUCAS a campione, ogni 3–4 anni; copre i paesi dell\'Unione europea.' },
  { code: 'ES.LCCROP', dataset: 'lan_lcv_ovw', filters: { landcover: 'B00', unit: 'PC' }, theme: 'Territorio e ambiente', levels: NUTS_TO2,
    name: 'Superficie coltivata (regioni europee)', unit: '% della superficie',
    description: 'Land cover overview, cropland (LUCAS): quota della superficie occupata da colture.',
    notes: 'Indagine LUCAS a campione, ogni 3–4 anni; copre i paesi dell\'Unione europea.' },
];

function meta(d: EsDef): IndicatorMeta {
  return {
    code: d.code,
    provider: 'eurostat',
    name: d.name,
    description: d.description,
    unit: d.unit,
    topics: d.theme === 'Lingue' ? ['Lingue', 'Istruzione', 'Europa'] : ['Regioni europee', d.theme],
    organization: 'Eurostat, Ufficio statistico dell\'Unione europea',
    dataset: `Eurostat ${d.dataset}`,
    datasetId: d.dataset,
    url: `https://ec.europa.eu/eurostat/databrowser/view/${d.dataset}/default/table?lang=en`,
    levels: d.levels,
  };
}

async function fetchDataset(d: EsDef): Promise<JsonStat> {
  const q = new URLSearchParams({ format: 'JSON', lang: 'EN', sinceTimePeriod: '2000' });
  for (const [k, v] of Object.entries(d.filters)) q.append(k, v);
  if (d.ratio) for (const v of new Set([...d.ratio.num, ...d.ratio.den])) q.append(d.ratio.dim, v);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 90_000);
  let res: Response;
  try {
    res = await fetch(`${API}${d.dataset}?${q}`, { signal: ctl.signal });
  } catch {
    throw new Error(ctl.signal.aborted ? 'Eurostat non ha risposto entro 90 secondi. Riprova più tardi.' : 'Impossibile contattare Eurostat.');
  } finally {
    clearTimeout(timer);
  }
  const j = (await res.json().catch(() => null)) as JsonStat | null;
  if (!j || j.error || !res.ok) throw new Error(`Eurostat: richiesta non valida o servizio non disponibile (HTTP ${res.status}).`);
  return j;
}

export const eurostatProvider: DataProvider = {
  id: 'eurostat',
  name: 'Eurostat',
  shortName: 'Eurostat',
  datasetName: 'Statistiche regionali (NUTS)',
  homepage: 'https://ec.europa.eu/eurostat',

  async getCatalog() {
    return EUROSTAT_DEFS.map(meta);
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const d = EUROSTAT_DEFS.find((x) => x.code === code);
    if (!d) throw new Error(`Indicatore Eurostat ${code} sconosciuto.`);
    return {
      ...meta(d),
      periodicity: d.dataset === 'lan_lcv_ovw' ? 'Ogni 3–4 anni (indagine LUCAS)' : 'Annual',
      license: 'Riutilizzo libero citando la fonte (politica di diffusione di Eurostat)',
      licenseUrl: 'https://ec.europa.eu/eurostat/about-us/policies/copyright',
      limitations:
        'Suddivisione territoriale NUTS 2024: per gli anni più vecchi alcune regioni possono avere codici diversi e mancare sulla carta. ' +
        'La copertura varia per paese e per livello: la Svizzera e altri paesi non UE partecipano solo ad alcune statistiche. ' +
        (d.notes ?? ''),
      methodology: `Dataset Eurostat ${d.dataset}; filtri: ${Object.entries(d.filters).map(([k, v]) => `${k}=${v}`).join(', ')}` +
        (d.ratio ? `; rapporto ${d.ratio.dim}: (${d.ratio.num.join(' + ')}) / (${d.ratio.den.join(' + ')}) × 100.` : '.'),
      rawMetadata: {},
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const d = EUROSTAT_DEFS.find((x) => x.code === code);
    if (!d) throw new Error(`Indicatore Eurostat ${code} sconosciuto.`);
    return cached(`es:data:${code}`, 1 * DAY, async () => {
      const j = await fetchDataset(d);
      const labels = geoLabels(j);
      const cells = readCells(j, d.ratio?.dim);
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
          // solo se tutte le componenti sono presenti
          if (a.n !== d.ratio.num.length || a.m !== d.ratio.den.length || a.den <= 0) continue;
          const [geo, time] = k.split('|');
          observations.push({ geo, geoNameSource: labels[geo] ?? geo, year: Number(time.slice(0, 4)), value: (a.num / a.den) * 100 });
        }
      } else {
        for (const c of cells) observations.push({ geo: c.geo, geoNameSource: labels[c.geo] ?? c.geo, year: Number(c.time.slice(0, 4)), value: c.value });
      }
      return { provider: 'eurostat', code, observations, lastUpdated: j.updated, retrievedAt: new Date().toISOString() } satisfies SeriesData;
    });
  },
};
