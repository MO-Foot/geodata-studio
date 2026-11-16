/**
 * Funzioni pure che trasformano le risposte JSON della World Bank Indicators API v2
 * nei tipi interni di GeoData Studio. Isolate qui per poterle testare.
 */
import type { IndicatorMeta, Observation, Territory } from '../types';

export const WB_DATASET = 'World Development Indicators (WDI)';

export interface WbPageMeta {
  page: number;
  pages: number;
  per_page: number | string;
  total: number;
  lastupdated?: string;
}

export interface WbIndicatorRaw {
  id: string;
  name: string;
  unit?: string;
  source?: { id: string; value: string };
  sourceNote?: string;
  sourceOrganization?: string;
  topics?: { id?: string; value?: string }[];
}

export interface WbObservationRaw {
  indicator: { id: string; value: string };
  country: { id: string; value: string };
  countryiso3code: string;
  date: string;
  value: number | null;
}

export interface WbCountryRaw {
  id: string;
  iso2Code: string;
  name: string;
  region?: { id: string; value: string };
  incomeLevel?: { id: string; value: string };
}

/** La API restituisce [meta, righe] oppure [{ message: [...] }] in caso di errore. */
export function unwrap<T>(json: unknown): { meta: WbPageMeta; rows: T[] } {
  if (!Array.isArray(json)) throw new Error('Risposta World Bank non valida.');
  const first = json[0] as Record<string, unknown> | undefined;
  if (first && 'message' in first) {
    const msgs = first.message as { key?: string; value?: string }[];
    const text = msgs.map((m) => [m.key, m.value].filter(Boolean).join(': ')).join('; ');
    throw new Error(`World Bank API: ${text || 'errore sconosciuto'}`);
  }
  return { meta: first as unknown as WbPageMeta, rows: (json[1] as T[] | null) ?? [] };
}

/** Estrae l'ultimo gruppo tra parentesi dal nome: "GDP (current US$)" → "current US$". */
export function unitFromName(name: string): string | undefined {
  const m = name.match(/\(([^()]+)\)\s*$/);
  return m ? m[1].trim() : undefined;
}

export function toIndicatorMeta(raw: WbIndicatorRaw): IndicatorMeta {
  const unit = raw.unit?.trim() || undefined;
  return {
    code: raw.id,
    provider: 'worldbank',
    name: raw.name.trim(),
    description: (raw.sourceNote ?? '').trim(),
    unit,
    unitFromName: unit ? undefined : unitFromName(raw.name),
    topics: (raw.topics ?? []).map((t) => (t.value ?? '').trim()).filter(Boolean),
    organization: raw.sourceOrganization?.trim() || undefined,
    dataset: raw.source?.value?.trim() || WB_DATASET,
    datasetId: raw.source?.id?.trim() || '2',
    url: `https://data.worldbank.org/indicator/${encodeURIComponent(raw.id)}`,
  };
}

export function toObservations(rows: WbObservationRaw[]): Observation[] {
  const out: Observation[] = [];
  for (const r of rows) {
    const year = Number.parseInt(r.date, 10);
    const geo = (r.countryiso3code || '').trim();
    if (!Number.isFinite(year) || !geo) continue;
    out.push({
      geo,
      geoNameSource: r.country?.value ?? geo,
      year,
      value: typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : null,
    });
  }
  return out;
}

export function toTerritories(rows: WbCountryRaw[]): Territory[] {
  return rows.map((c) => ({
    code: c.id,
    iso2: c.iso2Code || undefined,
    nameSource: c.name,
    isAggregate: (c.region?.value ?? '').trim() === 'Aggregates',
    region: c.region?.value?.trim() || undefined,
    incomeLevel: c.incomeLevel?.value?.trim() || undefined,
  }));
}

/**
 * Appiattisce la risposta di /sources/{id}/series/{code}/metadata in un dizionario
 * metatype → valore. La struttura attesa è source[] → concept[] → variable[] → metatype[].
 */
export function flattenMetadata(json: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.metatype)) {
      for (const m of obj.metatype as { id?: string; value?: string }[]) {
        if (m?.id && typeof m.value === 'string' && m.value.trim()) out[m.id] = m.value.trim();
      }
    }
    for (const k of ['source', 'concept', 'variable']) if (k in obj) visit(obj[k]);
  };
  visit(json);
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export function pickMeta(meta: Record<string, string>, ...candidates: string[]): string | undefined {
  const wanted = candidates.map(norm);
  for (const [k, v] of Object.entries(meta)) if (wanted.includes(norm(k))) return v;
  return undefined;
}
