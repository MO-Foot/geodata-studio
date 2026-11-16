import { getProvider } from '../providers/registry';
import type { SeriesData } from '../providers/types';
import type { IndicatorRef } from '../store/projects';
import { fmtDate } from './format';

/** Righe di citazione della fonte da inserire in carte e grafici esportati. */
export function sourceLines(ind: IndicatorRef, series: SeriesData | undefined, author: string, withBoundaries = false, dataset?: string): string[] {
  const p = getProvider(ind.provider);
  const lines = [`Fonte: ${p.name} — ${dataset ?? p.datasetName}, indicatore ${ind.code}.`];
  const parts: string[] = [];
  if (series?.lastUpdated) parts.push(`${ind.provider === 'epi' ? 'edizione pubblicata il' : 'dati aggiornati dalla fonte il'} ${fmtDate(series.lastUpdated)}`);
  if (series) parts.push(`${ind.provider === 'rsf' ? 'file importato il' : ind.provider === 'epi' ? 'file scaricato il' : 'consultati il'} ${fmtDate(series.retrievedAt)}`);
  parts.push(`elaborazione: ${author.trim() || 'GeoData Studio'}`);
  lines.push(parts.join(' · ').replace(/^./, (c) => c.toUpperCase()) + '.');
  if (withBoundaries) lines.push('Confini: Natural Earth (pubblico dominio). La rappresentazione dei confini non implica alcuna presa di posizione.');
  return lines;
}
