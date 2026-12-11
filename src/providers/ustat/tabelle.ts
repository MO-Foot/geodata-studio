import type { GeoLevel } from '../../geo/levels';
import { cached, DAY } from '../../lib/cache';
import { readXlsx } from '../../lib/xlsx';
import type { DimSpec, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { parseSheet } from './tabelle-parse';

/**
 * Tabelle dati USTAT (Excel) con la suddivisione «Regioni e comuni»: Ticino, regioni, sub-regioni,
 * comprensori, distretti e Comuni, un foglio per anno.
 * Codici: «T_010202_030~<categoria>~n|pct» (categoria con «_» al posto degli spazi).
 */
interface TableInfo {
  code: string;
  title: string;
  short: string;
  categoryLabel: string;
  labels: Record<string, string>;
  /** categorie ricavate sommando colonne della tabella */
  derived?: Record<string, string[]>;
  defaults: { cat: string; measure: Measure };
  keywords: string[];
}
type Measure = 'n' | 'pct';

const AGES = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80 e più'];
const ages = (from: number, to = 200) => AGES.filter((a) => { const lo = parseInt(a, 10); return lo >= from && lo < to; });

export const TABLES: TableInfo[] = [
  {
    code: 'T_010202_030',
    title: 'Popolazione residente permanente al 31 dicembre, secondo la nazionalità e il sesso, per regione, sub-regione, comprensorio, distretto e comune, dal 2003',
    short: 'Popolazione residente permanente',
    categoryLabel: 'Nazionalità e sesso',
    labels: { totale: 'Totale', svizzeri: 'Svizzeri', 'svizzeri uomini': 'Svizzeri, uomini', 'svizzeri donne': 'Svizzeri, donne', stranieri: 'Stranieri', 'stranieri uomini': 'Stranieri, uomini', 'stranieri donne': 'Stranieri, donne' },
    defaults: { cat: 'stranieri', measure: 'pct' },
    keywords: ['popolazione', 'abitanti', 'stranieri', 'svizzeri', 'nazionalità', 'regioni', 'sub-regioni', 'comprensori', 'distretti', 'comuni', 'Ticino'],
  },
  {
    code: 'T_010202_020',
    title: 'Popolazione residente permanente al 31 dicembre, secondo la classe d’età, per regione, sub-regione, comprensorio, distretto e comune, dal 2003',
    short: 'Popolazione residente permanente',
    categoryLabel: 'Classe d’età',
    labels: {
      totale: 'Totale', ...Object.fromEntries(AGES.map((a) => [a, a === '80 e più' ? '80 anni e più' : `${a.replace('-', '–')} anni`])),
      '0-14': '0–14 anni', '15-64': '15–64 anni', '65 e più': '65 anni e più', '0-19': '0–19 anni', '20-64': '20–64 anni',
    },
    derived: { '0-14': ages(0, 15), '15-64': ages(15, 65), '65 e più': ages(65), '0-19': ages(0, 20), '20-64': ages(20, 65) },
    defaults: { cat: '65 e più', measure: 'pct' },
    keywords: ['popolazione', 'età', 'anziani', 'giovani', 'bambini', 'invecchiamento', 'classi d’età', 'regioni', 'sub-regioni', 'comprensori', 'distretti', 'comuni', 'Ticino'],
  },
  {
    code: 'T_010202_040',
    title: 'Popolazione residente permanente al 31 dicembre, secondo il sesso, e a metà dell’anno, per regione, sub-regione, comprensorio, distretto e comune, dal 2003',
    short: 'Popolazione residente permanente',
    categoryLabel: 'Sesso',
    labels: { totale: 'Totale', uomini: 'Uomini', donne: 'Donne', 'metà anno': 'Popolazione a metà dell’anno' },
    defaults: { cat: 'totale', measure: 'n' },
    keywords: ['popolazione', 'abitanti', 'uomini', 'donne', 'sesso', 'regioni', 'sub-regioni', 'comprensori', 'distretti', 'comuni', 'Ticino'],
  },
];

export const isTable = (code: string) => code.startsWith('T_');
const LEVELS: GeoLevel[] = ['ti-reg', 'ti-sub', 'ti-comp', 'ti-dist', 'comuni'];
const URL_TAB = (t: string) => `https://www3.ti.ch/DFE/DR/USTAT/allegati/tabella/${t}.xlsx`;
const PAGE = 'https://www3.ti.ch/DFE/DR/USTAT/index.php?fuseaction=temi.dati&p1=33&p2=61&p3=65&proId=64&t=1';

export function parseTableCode(code: string) {
  const [t, c, m] = code.split('~');
  const info = TABLES.find((x) => x.code === t);
  if (!info) throw new Error(`Tabella USTAT ${t} sconosciuta.`);
  const cat = c ? c.replace(/_/g, ' ') : info.defaults.cat;
  const measure: Measure = m === 'n' || m === 'pct' ? m : c ? 'n' : info.defaults.measure;
  return { info, cat, measure };
}
const makeCode = (t: string, cat: string, m: Measure) => `${t}~${cat.replace(/ /g, '_')}~${m}`;

function describe(info: TableInfo, cat: string, measure: Measure) {
  const label = info.labels[cat] ?? cat;
  const name = measure === 'pct'
    ? `Quota della popolazione residente permanente: ${label.toLowerCase()} (%)`
    : cat === 'totale' ? info.short : `${info.short}: ${label.toLowerCase()}`;
  return { label, name, unit: measure === 'pct' ? '% della popolazione residente permanente' : 'persone' };
}

function meta(info: TableInfo, code: string): IndicatorMeta {
  const { cat, measure } = parseTableCode(code);
  const d = describe(info, cat, measure);
  return {
    code,
    provider: 'ustat',
    name: d.name,
    description: `${info.title}. Tabella USTAT ${info.code}: le categorie (${info.categoryLabel.toLowerCase()}) e la misura si scelgono nella scheda, nel Laboratorio cartografico o nei Grafici.`,
    unit: d.unit,
    topics: ['Ticino', 'Popolazione e migrazioni'],
    keywords: info.keywords,
    organization: 'Ufficio di statistica del Cantone Ticino (USTAT)',
    dataset: `USTAT tabella ${info.code}`,
    datasetId: info.code,
    url: PAGE,
    levels: LEVELS,
  };
}

export const tableCatalog = (): IndicatorMeta[] => TABLES.map((t) => meta(t, makeCode(t.code, t.defaults.cat, t.defaults.measure)));

interface Loaded {
  lastUpdated?: string;
  years: { year: number; cols: Record<string, Record<string, number>>; names: Record<string, string> }[];
}

const memory = new Map<string, Promise<Loaded>>();
function loadTable(t: string): Promise<Loaded> {
  let p = memory.get(t);
  if (!p) {
    p = cached(`ustat:tab:${t}`, 7 * DAY, async () => {
      let res: Response;
      try { res = await fetch(URL_TAB(t)); } catch { throw new Error('Il sito dell’USTAT non è raggiungibile. Riprova più tardi.'); }
      if (!res.ok) throw new Error(`USTAT: tabella ${t} non disponibile (HTTP ${res.status}).`);
      const sheets = readXlsx(new Uint8Array(await res.arrayBuffer()));
      const years: Loaded['years'] = [];
      let lastUpdated: string | undefined;
      for (const s of sheets) {
        const ps = parseSheet(s);
        if (!ps) continue;
        lastUpdated ??= ps.lastUpdated; // il primo foglio è il più recente
        years.push({ year: ps.year, cols: Object.fromEntries([...ps.columns].map(([k, m]) => [k, Object.fromEntries(m)])), names: Object.fromEntries(ps.names) });
      }
      if (!years.length) throw new Error(`USTAT: la tabella ${t} non ha un formato riconosciuto.`);
      return { lastUpdated, years: years.sort((a, b) => a.year - b.year) };
    });
    memory.set(t, p);
    p.catch(() => memory.delete(t));
  }
  return p;
}

/** Valore di una categoria (anche ricavata) per un territorio in un anno. */
function valueOf(info: TableInfo, y: Loaded['years'][number], cat: string, geo: string): number | null {
  const parts = info.derived?.[cat];
  if (!parts) return y.cols[cat]?.[geo] ?? null;
  let s = 0;
  for (const p of parts) { const v = y.cols[p]?.[geo]; if (v == null) return null; s += v; }
  return s;
}

/** Categorie disponibili: quelle dell'anno più recente, più quelle ricavate. */
function categories(info: TableInfo, data: Loaded) {
  const last = data.years[data.years.length - 1];
  return [...Object.keys(last.cols), ...Object.keys(info.derived ?? {})];
}

export async function tableDims(code: string): Promise<DimSpec[]> {
  const { info, cat, measure } = parseTableCode(code);
  const data = await loadTable(info.code);
  return [
    { label: info.categoryLabel, value: cat, options: categories(info, data).map((c) => ({ value: c, label: info.labels[c] ?? c })) },
    { label: 'Misura', value: measure, options: [{ value: 'n', label: 'Numero di persone' }, { value: 'pct', label: 'Quota sul totale (%)' }] },
  ];
}

export function tableSetDim(code: string, index: number, value: string) {
  const { info, cat, measure } = parseTableCode(code);
  return index === 0 ? makeCode(info.code, value, measure) : makeCode(info.code, cat, value as Measure);
}

export async function tableDetails(code: string): Promise<IndicatorDetails> {
  const { info, cat, measure } = parseTableCode(code);
  const data = await loadTable(info.code);
  const d = describe(info, cat, measure);
  const y0 = data.years[0].year, y1 = data.years[data.years.length - 1].year;
  return {
    ...meta(info, code),
    description: `${info.title}. Categoria scelta: ${d.label}${measure === 'pct' ? ', in percentuale della popolazione residente permanente totale dello stesso territorio' : ''}. Anni ${y0}–${y1}.`,
    periodicity: 'Annuale (stato al 31 dicembre)',
    license: 'Riproduzione autorizzata con citazione della fonte (USTAT)',
    licenseUrl: 'https://www.ti.ch/ustat',
    methodology: 'Fonte: Statistica della popolazione e delle economie domestiche (STATPOP), Ufficio federale di statistica; elaborazione Ustat. Regioni, sub-regioni e comprensori: regioni statistiche dell’USTAT.',
    limitations: [
      'Le regioni statistiche (regioni, sub-regioni, comprensori) seguono i Comuni di ciascun anno: dopo le aggregazioni alcuni territori sono passati da un’unità all’altra (per esempio Claro, Gnosca, Moleno e Preonzo, nel Comune di Bellinzona dal 2017, sono passati dalla regione Tre Valli al Bellinzonese; i Comuni della Valcolla, aggregati a Lugano nel 2013, sono passati dalla sub-regione Valli di Lugano a quella di Lugano). I confini disegnati sono quelli del 2025: per gli anni passati le carte vanno lette con prudenza.',
      'Per i Comuni, gli anni precedenti le aggregazioni si riferiscono al Comune di allora (più piccolo); i Comuni scomparsi non compaiono sulla carta.',
      'Dove una sub-regione forma un solo comprensorio (per esempio Riviera, Sponda destra, Lugano), il comprensorio ha lo stesso valore della sub-regione.',
      measure === 'pct' ? 'Quota calcolata da GeoData Studio dividendo la categoria per il totale della stessa tabella.' : '',
      info.derived?.[cat] ? `Classe ${d.label} calcolata da GeoData Studio sommando le classi quinquennali della tabella.` : '',
    ].filter(Boolean).join(' '),
    rawMetadata: { tabella: info.code, file: URL_TAB(info.code), aggiornamento: data.lastUpdated ?? '' },
  };
}

export async function tableData(code: string): Promise<SeriesData> {
  const { info, cat, measure } = parseTableCode(code);
  const data = await loadTable(info.code);
  const observations: Observation[] = [];
  for (const y of data.years) {
    for (const [geo, name] of Object.entries(y.names)) {
      const v = valueOf(info, y, cat, geo);
      if (v == null) continue;
      let value: number | null = v;
      if (measure === 'pct') {
        const tot = y.cols.totale?.[geo];
        value = tot ? Math.round((v / tot) * 10000) / 100 : null;
      }
      observations.push({ geo, geoNameSource: name, year: y.year, value });
    }
  }
  return { provider: 'ustat', code, observations, retrievedAt: new Date().toISOString(), lastUpdated: data.lastUpdated };
}
