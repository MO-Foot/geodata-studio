import { createStore, get, set } from 'idb-keyval';
import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { methodFor, type RsfMethod, type RsfRow, type RsfYear } from './parse';

/**
 * Reporters sans frontières — Indice mondiale della libertà di stampa.
 * RSF non offre un'API: i file annuali vengono importati dall'utente e restano nel suo browser
 * (archivio separato dalla cache, quindi non viene cancellato con «Svuota la cache»).
 */
const store = createStore('geodata-studio-data', 'datasets');
const KEY = 'rsf:years';

export async function listRsfYears(): Promise<RsfYear[]> {
  return ((await get<RsfYear[]>(KEY, store)) ?? []).sort((a, b) => b.year - a.year);
}

export async function saveRsfYear(y: RsfYear): Promise<void> {
  const all = (await listRsfYears()).filter((x) => x.year !== y.year);
  await set(KEY, [...all, y], store);
  window.dispatchEvent(new Event('geodata:catalog'));
}

export async function removeRsfYear(year: number): Promise<void> {
  await set(KEY, (await listRsfYears()).filter((x) => x.year !== year), store);
  window.dispatchEvent(new Event('geodata:catalog'));
}

const HOME = 'https://rsf.org/en/index';
const TERMS = 'https://rsf.org/en/gcu';

type Field = keyof Pick<RsfRow, 'score' | 'rank' | 'political' | 'economic' | 'legal' | 'social' | 'safety'>;

interface RsfIndicatorDef {
  code: string;
  method: RsfMethod;
  field: Field;
  name: string;
  description: string;
  unit: string;
}

const PERIOD: Record<RsfMethod, string> = {
  v2022: 'metodologia dal 2022',
  v2013: 'metodologia 2013–2021',
  v2002: 'metodologia 2002–2012',
};

const COMPONENTS: { field: Field; key: string; it: string; en: string }[] = [
  { field: 'political', key: 'POL', it: 'contesto politico', en: 'Political context' },
  { field: 'economic', key: 'ECO', it: 'contesto economico', en: 'Economic context' },
  { field: 'legal', key: 'LEG', it: 'quadro giuridico', en: 'Legal context' },
  { field: 'social', key: 'SOC', it: 'contesto socioculturale', en: 'Social context' },
  { field: 'safety', key: 'SAF', it: 'sicurezza dei giornalisti', en: 'Safety' },
];

const DEFS: RsfIndicatorDef[] = [
  {
    code: 'RSF.SCORE', method: 'v2022', field: 'score',
    name: 'Indice mondiale della libertà di stampa — punteggio (RSF)',
    description: 'World Press Freedom Index, global score. Punteggio da 0 a 100: 100 indica il massimo livello di libertà di stampa. Sintesi di cinque indicatori: contesto politico, economico, giuridico, socioculturale e sicurezza dei giornalisti.',
    unit: 'punteggio 0–100 (100 = massima libertà)',
  },
  {
    code: 'RSF.RANK', method: 'v2022', field: 'rank',
    name: 'Indice mondiale della libertà di stampa — posizione in classifica (RSF)',
    description: 'World Press Freedom Index, rank. Posizione del paese nella classifica annuale (1 = maggiore libertà di stampa).',
    unit: 'posizione (1 = migliore)',
  },
  ...COMPONENTS.map((c) => ({
    code: `RSF.${c.key}`, method: 'v2022' as RsfMethod, field: c.field,
    name: `Libertà di stampa — ${c.it} (RSF)`,
    description: `World Press Freedom Index, ${c.en}. Indicatore parziale dell'indice RSF, da 0 a 100 (100 = situazione migliore).`,
    unit: 'punteggio 0–100 (100 = situazione migliore)',
  })),
  {
    code: 'RSF.SCORE.2013', method: 'v2013', field: 'score',
    name: 'Indice mondiale della libertà di stampa — punteggio, metodologia 2013–2021 (RSF)',
    description: 'World Press Freedom Index, score con la metodologia in vigore dal 2013 al 2021. ATTENZIONE: in questa metodologia i valori bassi indicano maggiore libertà di stampa.',
    unit: 'punteggio (valori bassi = maggiore libertà)',
  },
  {
    code: 'RSF.SCORE.2002', method: 'v2002', field: 'score',
    name: 'Indice mondiale della libertà di stampa — punteggio, metodologia 2002–2012 (RSF)',
    description: 'World Press Freedom Index, score con la metodologia in vigore dal 2002 al 2012. ATTENZIONE: in questa metodologia i valori bassi indicano maggiore libertà di stampa.',
    unit: 'punteggio (valori bassi = maggiore libertà)',
  },
];

function toMeta(d: RsfIndicatorDef): IndicatorMeta {
  return {
    code: d.code,
    provider: 'rsf',
    name: d.name,
    description: d.description,
    unit: d.unit,
    topics: ['Libertà di stampa', 'Diritti umani', 'Governance'],
    organization: 'Reporters sans frontières (RSF)',
    dataset: 'World Press Freedom Index (file importati)',
    url: HOME,
  };
}

/** Indicatori presenti solo se esiste almeno un anno importato con quella metodologia e quel campo. */
function available(years: RsfYear[]): RsfIndicatorDef[] {
  return DEFS.filter((d) => years.some((y) => y.method === d.method && y.rows.some((r) => r[d.field] != null)));
}

export const rsfProvider: DataProvider = {
  id: 'rsf',
  name: 'Reporters sans frontières (RSF)',
  shortName: 'RSF',
  datasetName: 'World Press Freedom Index',
  homepage: HOME,

  async getCatalog() {
    return available(await listRsfYears()).map(toMeta);
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const def = DEFS.find((d) => d.code === code);
    if (!def) throw new Error(`Indicatore RSF ${code} sconosciuto.`);
    return {
      ...toMeta(def),
      periodicity: 'Annual',
      license: 'Condizioni d\'uso RSF: riutilizzo dei dati soggetto ad autorizzazione',
      licenseUrl: TERMS,
      limitations:
        `Serie limitata agli anni con ${PERIOD[def.method]}: RSF ha cambiato metodologia nel 2013 e nel 2022, quindi i punteggi di periodi diversi non sono confrontabili. ` +
        'L\'indice si basa in parte su un questionario compilato da esperti (valutazione qualitativa) e, per la sicurezza, sul conteggio degli abusi contro i giornalisti. ' +
        'Il valore di un anno si riferisce alla situazione dell\'anno precedente. Dati importati manualmente: verificare di aver caricato il file ufficiale.',
      rawMetadata: {},
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const def = DEFS.find((d) => d.code === code);
    if (!def) throw new Error(`Indicatore RSF ${code} sconosciuto.`);
    const years = (await listRsfYears()).filter((y) => methodFor(y.year) === def.method);
    const observations: Observation[] = [];
    for (const y of years)
      for (const r of y.rows) observations.push({ geo: r.iso, geoNameSource: r.nameEn, year: y.year, value: r[def.field] ?? null });
    const last = years.map((y) => y.importedAt).sort().pop();
    return { provider: 'rsf', code, observations, retrievedAt: last ?? new Date().toISOString() };
  },
};
