import countries from 'i18n-iso-countries';
import itLocale from 'i18n-iso-countries/langs/it.json';
import type { Observation } from './types';

countries.registerLocale(itLocale);

/** File di dati preparati in anticipo (FAO, ONU-WPP), serviti con l'app in /data. */
const memo = new Map<string, Promise<unknown>>();
export function loadStatic<T>(path: string): Promise<T> {
  let p = memo.get(path);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/${path}`).then((r) => {
      if (!r.ok) throw new Error(`File di dati mancante (${path}, HTTP ${r.status}).`);
      return r.json();
    });
    memo.set(path, p);
    p.catch(() => memo.delete(path));
  }
  return p as Promise<T>;
}

/** { ISO3: [primo anno, valore, valore|null, …] } */
export type CompactSeries = Record<string, (number | null)[]>;

export function geoName(iso: string) {
  if (iso === 'WLD') return 'Mondo';
  return countries.getName(iso, 'it') ?? iso;
}

export function expand(geo: CompactSeries, maxYear?: number): Observation[] {
  const out: Observation[] = [];
  for (const [g, arr] of Object.entries(geo)) {
    const y0 = Math.round(arr[0] as number);
    const name = geoName(g);
    for (let i = 1; i < arr.length; i++) {
      const v = arr[i];
      const year = y0 + i - 1;
      if (v == null || (maxYear != null && year > maxYear)) continue;
      out.push({ geo: g, geoNameSource: name, year, value: v });
    }
  }
  return out;
}
