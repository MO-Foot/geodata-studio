import { PROXY_URL } from '../../config';
import { cached, DAY, peek } from '../../lib/cache';
import type { DataProvider, IndicatorDetails, IndicatorMeta, SeriesData, Territory } from '../types';
import {
  flattenMetadata,
  pickMeta,
  toIndicatorMeta,
  toObservations,
  toTerritories,
  unwrap,
  WB_DATASET,
  type WbCountryRaw,
  type WbIndicatorRaw,
  type WbObservationRaw,
} from './parse';

/**
 * World Bank Indicators API v2 — pubblica, senza chiave.
 * Le richieste passano dall'intermediario (proxy) perché l'API non consente CORS.
 * Documentazione: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
 */
const BASE = PROXY_URL ? `${PROXY_URL.replace(/\/$/, '')}/wb/v2` : 'https://api.worldbank.org/v2';

/**
 * Cataloghi World Bank inclusi nella ricerca. L'ordine conta: se lo stesso codice compare
 * in più cataloghi, si tiene il primo (WDI), che è il riferimento principale.
 */
export const WB_SOURCES = [
  { id: '2', name: 'World Development Indicators (WDI)' },
  { id: '12', name: 'Education Statistics (EdStats)' },
  { id: '3', name: 'Worldwide Governance Indicators (WGI)' },
];

/** "Unit" nei metadati WDI indica un conteggio in valori assoluti. */
function normalizeUnit(u?: string): string | undefined {
  if (!u) return undefined;
  return u.trim().toLowerCase() === 'unit' ? 'valori assoluti (numero)' : u;
}

async function getJson(url: string): Promise<unknown> {
  let res: Response;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 90_000);
  try {
    res = await fetch(url, { signal: ctl.signal });
  } catch {
    clearTimeout(timer);
    throw new Error(
      ctl.signal.aborted
        ? 'La World Bank non ha risposto entro 90 secondi. Il servizio è probabilmente sovraccarico: riprova più tardi.'
        : 'Impossibile contattare la World Bank. Verifica la connessione.',
    );
  }
  clearTimeout(timer);
  if (res.status >= 500) throw new Error(`Il server della World Bank ha un problema temporaneo (errore ${res.status}). Riprova tra qualche minuto.`);
  if (!res.ok) throw new Error(`World Bank: risposta HTTP ${res.status}`);
  return res.json();
}

/** Scarica tutte le pagine di un endpoint paginato. */
async function getAllPages<T>(url: string, perPage: number) {
  const sep = url.includes('?') ? '&' : '?';
  const first = unwrap<T>(await getJson(`${url}${sep}format=json&per_page=${perPage}&page=1`));
  const rows = [...first.rows];
  for (let p = 2; p <= Number(first.meta.pages ?? 1); p++) {
    const next = unwrap<T>(await getJson(`${url}${sep}format=json&per_page=${perPage}&page=${p}`));
    rows.push(...next.rows);
  }
  return { meta: first.meta, rows };
}

async function sourceCatalog(sourceId: string): Promise<IndicatorMeta[]> {
  return cached(`wb:catalog:${sourceId}`, 7 * DAY, async () => {
    const { rows } = await getAllPages<WbIndicatorRaw>(`${BASE}/source/${sourceId}/indicator`, 1000);
    return rows.map((r) => ({ ...toIndicatorMeta(r), datasetId: sourceId }));
  });
}

export const worldBankProvider: DataProvider = {
  id: 'worldbank',
  name: 'World Bank Open Data',
  shortName: 'World Bank',
  datasetName: WB_DATASET,
  homepage: 'https://data.worldbank.org/',

  async getCatalog(): Promise<IndicatorMeta[]> {
    const results = await Promise.allSettled(WB_SOURCES.map((s) => sourceCatalog(s.id)));
    // Il catalogo principale (WDI) è indispensabile; gli altri sono un'aggiunta.
    if (results[0].status === 'rejected') throw results[0].reason;
    const seen = new Set<string>();
    const out: IndicatorMeta[] = [];
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      for (const ind of r.value) {
        if (seen.has(ind.code)) continue;
        seen.add(ind.code);
        out.push(ind);
      }
    }
    return out;
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const catalog = await this.getCatalog();
    let base = catalog.find((i) => i.code === code);
    if (!base) {
      const { rows } = unwrap<WbIndicatorRaw>(await getJson(`${BASE}/indicator/${encodeURIComponent(code)}?format=json`));
      if (!rows[0]) throw new Error(`Indicatore ${code} non trovato presso la World Bank.`);
      base = toIndicatorMeta(rows[0]);
    }
    const src = base.datasetId ?? '2';
    const meta = await cached(`wb:meta:${src}:${code}`, 7 * DAY, async () => {
      try {
        return flattenMetadata(
          await getJson(`${BASE}/sources/${src}/series/${encodeURIComponent(code)}/metadata?format=json`),
        );
      } catch {
        return {} as Record<string, string>;
      }
    });
    return {
      ...base,
      unit: base.unit ?? (base.unitFromName ? undefined : normalizeUnit(pickMeta(meta, 'Unitofmeasure', 'Unit of measure'))),
      periodicity: pickMeta(meta, 'Periodicity'),
      limitations: pickMeta(meta, 'Limitationsandexceptions', 'Limitations and exceptions'),
      longDefinition: pickMeta(meta, 'Longdefinition'),
      methodology: pickMeta(meta, 'Statisticalconceptandmethodology'),
      license: pickMeta(meta, 'License_Type', 'LicenseType'),
      licenseUrl: pickMeta(meta, 'License_URL', 'LicenseURL'),
      aggregationMethod: pickMeta(meta, 'Aggregationmethod'),
      rawMetadata: meta,
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const catalog = await this.getCatalog().catch(() => [] as IndicatorMeta[]);
    const src = catalog.find((i) => i.code === code)?.datasetId ?? '2';
    const to = new Date().getFullYear();
    return cached(`wb:data:${src}:${code}`, 1 * DAY, async () => {
      const { meta, rows } = await getAllPages<WbObservationRaw>(
        `${BASE}/country/all/indicator/${encodeURIComponent(code)}?source=${src}&date=1960:${to}`,
        20000,
      );
      return {
        provider: 'worldbank',
        code,
        observations: toObservations(rows),
        lastUpdated: meta.lastupdated,
        retrievedAt: new Date().toISOString(),
      } satisfies SeriesData;
    });
  },

  async getDataFor(code: string, geos: string[]): Promise<SeriesData> {
    const catalog = await this.getCatalog().catch(() => [] as IndicatorMeta[]);
    const src = catalog.find((i) => i.code === code)?.datasetId ?? '2';
    // Se la serie completa è già in cache, la si usa
    const full = await peek<SeriesData>(`wb:data:${src}:${code}`, 1 * DAY);
    if (full) return { ...full, observations: full.observations.filter((o) => geos.includes(o.geo)) };
    const list = [...geos].sort();
    const to = new Date().getFullYear();
    return cached(`wb:data:${src}:${code}:${list.join(';')}`, 1 * DAY, async () => {
      const { meta, rows } = await getAllPages<WbObservationRaw>(
        `${BASE}/country/${list.map(encodeURIComponent).join(';')}/indicator/${encodeURIComponent(code)}?source=${src}&date=1960:${to}`,
        5000,
      );
      return {
        provider: 'worldbank',
        code,
        observations: toObservations(rows),
        lastUpdated: meta.lastupdated,
        retrievedAt: new Date().toISOString(),
      } satisfies SeriesData;
    });
  },

  getTerritories(): Promise<Territory[]> {
    return cached('wb:countries', 30 * DAY, async () => {
      const { rows } = await getAllPages<WbCountryRaw>(`${BASE}/country`, 400);
      return toTerritories(rows);
    });
  },
};
