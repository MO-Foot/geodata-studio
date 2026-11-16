/**
 * Lettura dei file CSV dell'Indice mondiale della libertà di stampa di Reporters sans frontières (RSF),
 * scaricati da https://rsf.org/en/index (pulsante «Download this index»).
 *
 * Particolarità gestite: separatore ";", virgola decimale, codifica Windows-1252,
 * intestazioni che cambiano da un anno all'altro, codice "CSS" usato da RSF per l'OECS.
 */

export type RsfMethod = 'v2022' | 'v2013' | 'v2002';

export interface RsfRow {
  iso: string;
  nameEn: string;
  score: number;
  rank?: number;
  political?: number;
  economic?: number;
  legal?: number;
  social?: number;
  safety?: number;
}

export interface RsfYear {
  year: number;
  method: RsfMethod;
  fileName: string;
  importedAt: string;
  rows: RsfRow[];
}

/** RSF ha cambiato metodologia nel 2013 e nel 2022: i punteggi non sono confrontabili tra periodi. */
export function methodFor(year: number): RsfMethod {
  if (year >= 2022) return 'v2022';
  if (year >= 2013) return 'v2013';
  return 'v2002';
}

/** Codici RSF che non coincidono con la World Bank. */
const ISO_REMAP: Record<string, string> = {
  CSS: 'OECS', // RSF: Organizzazione degli Stati dei Caraibi orientali (per la World Bank "CSS" è un altro gruppo)
};
export const RSF_GROUPS = new Set(['OECS']);

export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function num(s: string | undefined): number | undefined {
  if (s == null) return undefined;
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

const norm = (s: string) => s.replace(/^﻿/, '').trim().toLowerCase();

export function parseRsfCsv(text: string, fileName: string, importedAt = new Date().toISOString()): RsfYear {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('Il file è vuoto o non contiene righe di dati.');
  const sep = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const header = lines[0].split(sep).map(norm);

  const col = (...tests: ((h: string) => boolean)[]) => header.findIndex((h) => tests.some((t) => t(h)));
  const iIso = col((h) => h === 'iso' || h === 'iso3' || h.startsWith('iso'));
  const iScore = col((h) => /^score( \d{4})?$/.test(h) || /^score n$/.test(h) || h === 'score a');
  const iRank = col((h) => h === 'rank' || h === 'rank n');
  const iName = col((h) => h === 'country_en' || h === 'en_country' || h === 'country');
  const iYear = col((h) => h.startsWith('year'));
  const comp = {
    political: col((h) => h === 'political context'),
    economic: col((h) => h === 'economic context'),
    legal: col((h) => h === 'legal context'),
    social: col((h) => h === 'social context'),
    safety: col((h) => h === 'safety'),
  };
  if (iIso < 0 || iScore < 0)
    throw new Error('Formato non riconosciuto: mancano le colonne «ISO» e/o «Score». Usa il file scaricato da rsf.org/en/index.');

  const rows: RsfRow[] = [];
  const years = new Map<number, number>();
  for (const line of lines.slice(1)) {
    const c = line.split(sep);
    const isoRaw = (c[iIso] ?? '').trim().toUpperCase();
    const score = num(c[iScore]);
    if (!/^[A-Z]{3}$/.test(isoRaw) || score == null) continue;
    const y = iYear >= 0 ? num(c[iYear]) : undefined;
    if (y) years.set(y, (years.get(y) ?? 0) + 1);
    const row: RsfRow = { iso: ISO_REMAP[isoRaw] ?? isoRaw, nameEn: (c[iName] ?? isoRaw).trim(), score, rank: iRank >= 0 ? num(c[iRank]) : undefined };
    for (const [k, i] of Object.entries(comp)) if (i >= 0) row[k as keyof typeof comp] = num(c[i]);
    rows.push(row);
  }
  if (rows.length < 50) throw new Error(`Il file contiene solo ${rows.length} righe valide: non sembra un indice RSF completo.`);

  // Anno: dalla colonna "Year (N)", altrimenti dal nome del file (es. 2026.csv)
  let year = [...years.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!year) {
    const m = fileName.match(/(20\d{2})/);
    if (m) year = Number(m[1]);
  }
  if (!year || year < 2002 || year > 2100) throw new Error('Impossibile determinare l\'anno dell\'indice. Rinomina il file con l\'anno, es. 2026.csv.');

  return { year, method: methodFor(year), fileName, importedAt, rows };
}
