import { PROXY_URL } from '../../config';
import { cached, DAY } from '../../lib/cache';
import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { GOALS_IT, m49ToGeo, parseValue, selectCombination, type SdgCodeList, type SdgDataPage, type SdgSeriesListItem } from './parse';

/**
 * Banca dati mondiale degli indicatori SDG (Divisione statistica dell'ONU), tramite il proxy.
 * Ogni «serie» ONU è un indicatore misurabile; molte serie sono disaggregate per sesso, età, area…:
 * l'app ne sceglie UNA combinazione (preferibilmente i totali) e la dichiara nella scheda.
 */
const BASE = `${PROXY_URL}/sdg/SDGAPI/v1/sdg`;
const PAGE = 10000;
const MAX_PAGES = 30;

async function getJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 90_000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(res.status >= 500 ? 'Il servizio SDG dell\'ONU non risponde (errore del server). Riprova più tardi.' : `ONU SDG: richiesta non valida (HTTP ${res.status}).`);
    return (await res.json()) as T;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Il servizio SDG dell\'ONU non ha risposto entro 90 secondi.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

function meta(s: SdgSeriesListItem): IndicatorMeta {
  const goals = [...new Set(s.goal)];
  return {
    code: s.code,
    provider: 'sdg',
    name: s.description,
    description: `Serie ONU ${s.code} — indicatore ${s.indicator.join(', ')} (obiettivo ${goals.join(', ')}: ${goals.map((g) => GOALS_IT[g]).filter(Boolean).join('; ')}).`,
    topics: ['Agenda 2030', ...goals.map((g) => `SDG ${g} — ${GOALS_IT[g] ?? ''}`)],
    organization: 'Divisione statistica delle Nazioni Unite (UNSD)',
    dataset: 'Global SDG Indicators Database',
    datasetId: s.indicator.join(','),
    url: `https://unstats.un.org/sdgs/dataportal/database?series=${encodeURIComponent(s.code)}`,
    levels: ['paesi'],
  };
}

async function catalog(): Promise<IndicatorMeta[]> {
  return cached('sdg:catalog', 7 * DAY, async () => {
    const list = await getJson<SdgSeriesListItem[]>(`${BASE}/Series/List?allreleases=false`);
    const seen = new Set<string>();
    return list.filter((s) => s.code && !seen.has(s.code) && seen.add(s.code)).map(meta);
  });
}

interface SdgSeries extends SeriesData {
  unit?: string;
  chosen: Record<string, string>;
  combinations: number;
  sources: string[];
  natures: string[];
}

const describe = (lists: SdgCodeList[] | undefined, id: string, code: string) =>
  lists?.find((l) => l.id === id)?.codes.find((c) => c.code === code)?.description ?? code;

async function data(code: string): Promise<SdgSeries> {
  return cached(`sdg:data:${code}`, 1 * DAY, async () => {
    // prima pagina, poi le altre in parallelo (a gruppi di 4)
    const url = (page: number) => `${BASE}/Series/Data?seriesCode=${encodeURIComponent(code)}&pageSize=${PAGE}&page=${page}`;
    const first = await getJson<SdgDataPage>(url(1));
    const rows: SdgDataPage['data'] = [...first.data];
    const pages = Math.min(first.totalPages, MAX_PAGES);
    for (let p = 2; p <= pages; p += 4) {
      const batch = await Promise.all([p, p + 1, p + 2, p + 3].filter((x) => x <= pages).map((x) => getJson<SdgDataPage>(url(x))));
      batch.forEach((b) => rows.push(...b.data));
    }
    const sel = selectCombination(rows);
    const observations: Observation[] = [];
    const sources = new Set<string>();
    const natures = new Set<string>();
    for (const r of sel.rows) {
      const geo = m49ToGeo(r.geoAreaCode);
      const value = parseValue(r.value);
      if (!geo || value == null) continue;
      observations.push({ geo, geoNameSource: r.geoAreaName, year: Math.floor(r.timePeriodStart), value });
      if (r.source) sources.add(r.source);
      if (r.attributes?.Nature) natures.add(r.attributes.Nature);
    }
    const unitCode = sel.chosen.Units;
    const chosen: Record<string, string> = {};
    for (const [k, v] of Object.entries(sel.chosen)) if (k !== 'Units') chosen[k] = describe(first.dimensions, k, v);
    return {
      provider: 'sdg', code, observations, retrievedAt: new Date().toISOString(),
      unit: unitCode ? describe(first.attributes, 'Units', unitCode) : undefined,
      chosen, combinations: sel.combinations,
      sources: [...sources].slice(0, 5),
      natures: [...natures].map((n) => describe(first.attributes, 'Nature', n)),
    } satisfies SdgSeries;
  });
}

export const sdgProvider: DataProvider = {
  id: 'sdg',
  name: 'Nazioni Unite — Indicatori SDG',
  shortName: 'ONU SDG',
  datasetName: 'Global SDG Indicators Database',
  homepage: 'https://unstats.un.org/sdgs/dataportal',

  getCatalog: catalog,

  async getDetails(code: string): Promise<IndicatorDetails> {
    const m = (await catalog()).find((x) => x.code === code);
    if (!m) throw new Error(`Serie SDG ${code} non trovata nel catalogo ONU.`);
    const d = await data(code).catch(() => undefined);
    const dims = d && Object.keys(d.chosen).length
      ? `Disaggregazione mostrata: ${Object.entries(d.chosen).map(([k, v]) => `${k} = ${v}`).join('; ')}.`
      : '';
    return {
      ...m,
      unit: d?.unit,
      periodicity: undefined,
      license: 'Dati ONU: uso libero con citazione della fonte',
      licenseUrl: 'https://www.un.org/en/about-us/terms-of-use',
      limitations: [
        dims,
        d && d.combinations > 1 ? `La serie contiene ${d.combinations} combinazioni di disaggregazioni (sesso, età, area…): l'app ne mostra una sola, preferendo i totali, senza combinarle.` : '',
        'I dati ONU raccolgono valori nazionali, stime e modelli: la natura del dato può cambiare da paese a paese.',
        d?.natures.length ? `Natura dei dati presenti: ${d.natures.join(', ')}.` : '',
      ].filter(Boolean).join(' '),
      methodology: d?.sources.length ? `Fonti dichiarate (esempi): ${d.sources.join(' | ')}` : undefined,
      rawMetadata: {},
    };
  },

  async getData(code: string): Promise<SeriesData> {
    return data(code);
  },
};
