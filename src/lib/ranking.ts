import type { Observation } from '../providers/types';

export interface RankResult {
  year: number;
  value: number;
  /** Posizione partendo dal valore più alto (1 = valore più alto). */
  rank: number;
  /** Numero di paesi con un valore in quell'anno. */
  n: number;
}

/**
 * Posizione di un paese nell'ultimo anno in cui ha un valore, tra i paesi (non aggregati) con dati nello stesso anno.
 * In caso di parità i paesi condividono la posizione migliore.
 */
export function rankOf(obs: Observation[], geo: string, isCountry: (g: string) => boolean): RankResult | null {
  const own = obs.filter((o) => o.geo === geo && o.value != null).sort((a, b) => b.year - a.year)[0];
  if (!own) return null;
  const vals = obs.filter((o) => o.year === own.year && o.value != null && isCountry(o.geo)).map((o) => o.value as number);
  const v = own.value as number;
  return { year: own.year, value: v, rank: 1 + vals.filter((x) => x > v).length, n: vals.length };
}
