import { ckmeans } from 'simple-statistics';
import * as chromatic from 'd3-scale-chromatic';

export type ClassMethod = 'quantili' | 'intervalli' | 'naturali';

export const METHOD_LABELS: Record<ClassMethod, string> = {
  quantili: 'Quantili (stesso numero di territori per classe)',
  intervalli: 'Intervalli uguali',
  naturali: 'Interruzioni naturali (Jenks / ckmeans)',
};

export const PALETTES = {
  Blues: { label: 'Blu', fn: chromatic.interpolateBlues },
  Greens: { label: 'Verdi', fn: chromatic.interpolateGreens },
  Oranges: { label: 'Arancioni', fn: chromatic.interpolateOranges },
  Reds: { label: 'Rossi', fn: chromatic.interpolateReds },
  Purples: { label: 'Viola', fn: chromatic.interpolatePurples },
  YlGnBu: { label: 'Giallo-verde-blu', fn: chromatic.interpolateYlGnBu },
  YlOrRd: { label: 'Giallo-arancio-rosso', fn: chromatic.interpolateYlOrRd },
  Viridis: { label: 'Viridis', fn: chromatic.interpolateViridis },
  RdBu: { label: 'Divergente rosso-blu', fn: chromatic.interpolateRdBu },
} as const;
export type PaletteId = keyof typeof PALETTES;

/** n colori campionati evitando l'estremo più chiaro (illeggibile su sfondo bianco). */
export function paletteColors(id: PaletteId, n: number, reverse = false): string[] {
  const fn = PALETTES[id].fn;
  const diverging = id === 'RdBu';
  const lo = diverging ? 0.05 : 0.15;
  const hi = diverging ? 0.95 : 0.95;
  const cols = Array.from({ length: n }, (_, i) => fn(n === 1 ? hi : lo + ((hi - lo) * i) / (n - 1)));
  return reverse ? cols.reverse() : cols;
}

/** Restituisce le soglie [min, b1, …, max] per n classi. */
export function computeBreaks(values: number[], n: number, method: ClassMethod): number[] {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return [];
  const min = v[0];
  const max = v[v.length - 1];
  if (min === max) return [min, max];
  const k = Math.max(2, Math.min(n, v.length));
  let inner: number[] = [];
  if (method === 'intervalli') {
    inner = Array.from({ length: k - 1 }, (_, i) => min + ((max - min) * (i + 1)) / k);
  } else if (method === 'quantili') {
    inner = Array.from({ length: k - 1 }, (_, i) => quantile(v, (i + 1) / k));
  } else {
    const clusters = ckmeans(v, k);
    inner = clusters.slice(1).map((c) => c[0]);
  }
  const breaks = [min, ...inner, max];
  // rimuove soglie duplicate (frequenti con i quantili su dati discreti)
  return breaks.filter((b, i) => i === 0 || b > breaks[i - 1]);
}

function quantile(sorted: number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Indice della classe (0..breaks.length-2) a cui appartiene il valore. */
export function classOf(value: number, breaks: number[]): number {
  for (let i = 1; i < breaks.length - 1; i++) if (value < breaks[i]) return i - 1;
  return Math.max(0, breaks.length - 2);
}
