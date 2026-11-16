/**
 * Lettura minima del formato JSON-stat 2.0 restituito dall'API di diffusione di Eurostat.
 * Restituisce un valore per combinazione geo × tempo × (eventuale dimensione «split»).
 */
export interface JsonStat {
  version: string;
  label: string;
  updated?: string;
  id: string[];
  size: number[];
  value: Record<string, number> | (number | null)[];
  status?: Record<string, string>;
  dimension: Record<string, { label: string; category: { index: Record<string, number> | string[]; label?: Record<string, string> } }>;
  error?: unknown;
}

export interface JsonStatCell {
  geo: string;
  time: string;
  split?: string;
  value: number;
}

function codesOf(cat: { index: Record<string, number> | string[] }): string[] {
  if (Array.isArray(cat.index)) return cat.index;
  const arr: string[] = [];
  for (const [k, i] of Object.entries(cat.index)) arr[i] = k;
  return arr;
}

export function readCells(j: JsonStat, splitDim?: string, geoDim = 'geo', timeDim = 'time'): JsonStatCell[] {
  const codes = j.id.map((d) => codesOf(j.dimension[d].category));
  const gi = j.id.indexOf(geoDim);
  const ti = j.id.indexOf(timeDim);
  const si = splitDim ? j.id.indexOf(splitDim) : -1;
  if (gi < 0 || ti < 0) throw new Error('Risposta JSON-stat senza dimensioni territorio/tempo.');
  // le altre dimensioni devono avere un solo valore (fissato nella richiesta)
  j.id.forEach((d, k) => {
    if (k !== gi && k !== ti && k !== si && j.size[k] > 1) throw new Error(`Filtro mancante sulla dimensione «${d}».`);
  });
  const entries: [number, number][] = Array.isArray(j.value)
    ? j.value.map((v, i) => [i, v] as [number, number]).filter(([, v]) => typeof v === 'number')
    : Object.entries(j.value).map(([i, v]) => [Number(i), v]);
  const out: JsonStatCell[] = [];
  for (const [flat, value] of entries) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    let rest = flat;
    const coord: number[] = new Array(j.id.length);
    for (let k = j.id.length - 1; k >= 0; k--) {
      coord[k] = rest % j.size[k];
      rest = Math.floor(rest / j.size[k]);
    }
    out.push({ geo: codes[gi][coord[gi]], time: codes[ti][coord[ti]], split: si >= 0 ? codes[si][coord[si]] : undefined, value });
  }
  return out;
}

export function geoLabels(j: JsonStat, geoDim = 'geo'): Record<string, string> {
  return j.dimension[geoDim]?.category.label ?? {};
}
