import countries from 'i18n-iso-countries';

/** Titoli brevi in italiano dei 17 obiettivi (Agenda 2030). */
export const GOALS_IT: Record<string, string> = {
  '1': 'Sconfiggere la povertà',
  '2': 'Sconfiggere la fame',
  '3': 'Salute e benessere',
  '4': 'Istruzione di qualità',
  '5': 'Parità di genere',
  '6': 'Acqua pulita e servizi igienico-sanitari',
  '7': 'Energia pulita e accessibile',
  '8': 'Lavoro dignitoso e crescita economica',
  '9': 'Imprese, innovazione e infrastrutture',
  '10': 'Ridurre le disuguaglianze',
  '11': 'Città e comunità sostenibili',
  '12': 'Consumo e produzione responsabili',
  '13': 'Lotta contro il cambiamento climatico',
  '14': 'La vita sott\'acqua',
  '15': 'La vita sulla terra',
  '16': 'Pace, giustizia e istituzioni solide',
  '17': 'Partnership per gli obiettivi',
};

export interface SdgSeriesListItem {
  goal: string[];
  target: string[];
  indicator: string[];
  release?: string;
  code: string;
  description: string;
}

export interface SdgDataRow {
  geoAreaCode: string;
  geoAreaName: string;
  timePeriodStart: number;
  value: string;
  valueType?: string;
  attributes?: Record<string, string>;
  dimensions?: Record<string, string>;
  footnotes?: string[];
  source?: string;
}

export interface SdgCodeList { id: string; codes: { code: string; description: string }[] }

export interface SdgDataPage {
  totalElements: number;
  totalPages: number;
  pageNumber: number;
  attributes?: SdgCodeList[];
  dimensions?: SdgCodeList[];
  data: SdgDataRow[];
}

/** M49 → codice del territorio (ISO3 per i paesi, WLD per il mondo, null per gli altri aggregati). */
export function m49ToGeo(code: string): string | null {
  if (code === '1') return 'WLD';
  const a3 = countries.numericToAlpha3(code.padStart(3, '0'));
  return a3 ?? null;
}

/** Valori che nelle disaggregazioni ONU indicano il totale. */
const TOTAL_CODES = new Set(['BOTHSEX', 'ALLAGE', 'ALLAREA', '_T', 'ALL', 'TOTAL', '_Z', 'NOTAPPLICABLE']);

export interface Selection {
  rows: SdgDataRow[];
  /** Disaggregazione scelta (dimensione → valore), dichiarata nella scheda. */
  chosen: Record<string, string>;
  /** Numero di combinazioni diverse presenti nella serie. */
  combinations: number;
}

/**
 * Sceglie UNA sola combinazione di disaggregazioni (sesso, età, area…), per non mescolare definizioni diverse:
 * si preferisce la combinazione in cui tutte le dimensioni sono «totale»; altrimenti quella con più dati.
 */
export function selectCombination(rows: SdgDataRow[]): Selection {
  const groups = new Map<string, SdgDataRow[]>();
  const keyOf = (r: SdgDataRow) => {
    const d = { ...(r.dimensions ?? {}) };
    if (r.attributes?.Units) d.Units = r.attributes.Units;
    return JSON.stringify(Object.keys(d).sort().map((k) => [k, d[k]]));
  };
  for (const r of rows) {
    const k = keyOf(r);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  let best: [string, SdgDataRow[]] | undefined;
  let bestScore = -1;
  for (const [k, g] of groups) {
    const all = (JSON.parse(k) as [string, string][]).filter(([d]) => d !== 'Units');
    // «Reporting Type»: G = dati armonizzati dall'ONU (confrontabili tra paesi), N = dati nazionali
    const global = all.some(([d, v]) => d === 'Reporting Type' && v === 'G') ? 1 : 0;
    const dims = all.filter(([d]) => d !== 'Reporting Type');
    const totals = dims.filter(([, v]) => TOTAL_CODES.has(v)).length;
    const allTotal = totals === dims.length ? 1 : 0;
    const valued = g.filter((r) => parseValue(r.value) != null);
    // priorità: tutte «totale», poi numero di dimensioni «totale», poi dati armonizzati, poi quantità di dati
    const score = allTotal * 1e11 + totals * 1e9 + global * 1e8 + new Set(valued.map((r) => r.geoAreaCode)).size * 1e3 + valued.length / 1e3;
    if (score > bestScore) { bestScore = score; best = [k, g]; }
  }
  if (!best) return { rows: [], chosen: {}, combinations: 0 };
  return { rows: best[1], chosen: Object.fromEntries(JSON.parse(best[0]) as [string, string][]), combinations: groups.size };
}

export function parseValue(v: string): number | null {
  if (v == null) return null;
  const t = String(v).trim().replace(/^[<>]=?\s*/, '');
  if (t === '' || t.toUpperCase() === 'NAN' || t.toUpperCase() === 'NA') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
