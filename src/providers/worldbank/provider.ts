import { PROXY_URL } from '../../config';
import { cached, DAY } from '../../lib/cache';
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
 * World Bank Indicators API v2 — pubblica, senza chiave, richiamabile dal browser.
 * Documentazione: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
 */
const BASE = PROXY_URL ? `${PROXY_URL.replace(/\/$/, '')}/wb/v2` : 'https://api.worldbank.org/v2';
/** Source 2 = World Development Indicators. */
const WDI = 2;

/** "Unit" nei metadati WDI indica un conteggio in valori assoluti. */
function normalizeUnit(u?: string): string | undefined {
  if (!u) return undefined;
  return u.trim().toLowerCase() === 'unit' ? 'valori assoluti (numero)' : u;
}

async function getJson(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Impossibile contattare la World Bank. Verifica la connessione.');
  }
  if (!res.ok) throw new Error(`World Bank: risposta HTTP ${res.status}`);
  return res.json();
}

/** Scarica tutte le pagine di un endpoint paginato. */
async function getAllPages<T>(url: string, perPage: number) {
  const sep = url.includes('?') ? '&' : '?';
  const first = unwrap<T>(await getJson(`${url}${sep}format=json&per_page=${perPage}&page=1`));
  const rows = [...first.rows];
  for (let p = 2; p <= (first.meta.pages ?? 1); p++) {
    const next = unwrap<T>(await getJson(`${url}${sep}format=json&per_page=${perPage}&page=${p}`));
    rows.push(...next.rows);
  }
  return { meta: first.meta, rows };
}

export const worldBankProvider: DataProvider = {
  id: 'worldbank',
  name: 'World Bank Open Data',
  shortName: 'World Bank',
  datasetName: WB_DATASET,
  homepage: 'https://data.worldbank.org/',

  getCatalog(): Promise<IndicatorMeta[]> {
    return cached(`wb:catalog:${WDI}`, 7 * DAY, async () => {
      const { rows } = await getAllPages<WbIndicatorRaw>(`${BASE}/source/${WDI}/indicator`, 1000);
      return rows.map(toIndicatorMeta);
    });
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const catalog = await this.getCatalog();
    let base = catalog.find((i) => i.code === code);
    if (!base) {
      const { rows } = unwrap<WbIndicatorRaw>(await getJson(`${BASE}/indicator/${encodeURIComponent(code)}?format=json`));
      if (!rows[0]) throw new Error(`Indicatore ${code} non trovato presso la World Bank.`);
      base = toIndicatorMeta(rows[0]);
    }
    const meta = await cached(`wb:meta:${code}`, 7 * DAY, async () => {
      try {
        return flattenMetadata(
          await getJson(`${BASE}/sources/${WDI}/series/${encodeURIComponent(code)}/metadata?format=json`),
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

  getData(code: string): Promise<SeriesData> {
    const to = new Date().getFullYear();
    return cached(`wb:data:${code}`, 1 * DAY, async () => {
      const { meta, rows } = await getAllPages<WbObservationRaw>(
        `${BASE}/country/all/indicator/${encodeURIComponent(code)}?date=1960:${to}`,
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

  getTerritories(): Promise<Territory[]> {
    return cached('wb:countries', 30 * DAY, async () => {
      const { rows } = await getAllPages<WbCountryRaw>(`${BASE}/country`, 400);
      return toTerritories(rows);
    });
  },
};
