/**
 * Lettore del formato PC-Axis (.px) usato dall'USTAT e dall'UST.
 * Ordine dei dati: dimensioni di STUB e poi di HEADING, l'ultima varia più velocemente.
 */
export interface PxDim { name: string; values: string[]; codes?: string[] }
export interface PxCube {
  title: string;
  units: string;
  source: string;
  notes: string[];
  lastUpdated?: string;
  dims: PxDim[];
  data: (number | null)[];
}

/** Testo del file: UTF-8 se valido, altrimenti Windows-1252 (file «ANSI»). */
export function decodePx(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function strings(v: string): string[] {
  const out: string[] = [];
  const re = /"((?:[^"]|"")*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(v))) out.push(m[1].replace(/""/g, '"'));
  return out;
}

export function parsePx(text: string): PxCube {
  const i = text.search(/^\s*DATA\s*=/m);
  if (i < 0) throw new Error('File px senza sezione DATA.');
  const head = text.slice(0, i);
  const body = text.slice(i).replace(/^\s*DATA\s*=/, '');
  // coppie CHIAVE[lingua]("argomento")=valore;  (i valori possono andare a capo)
  const entries: { key: string; arg?: string; value: string }[] = [];
  const re = /([A-Z][A-Z0-9-]*)(?:\[[a-z]{2}\])?(?:\("((?:[^"]|"")*)"\))?\s*=\s*((?:"(?:[^"]|"")*"|[^;"])*?)\s*;/gs;
  let m: RegExpExecArray | null;
  while ((m = re.exec(head))) entries.push({ key: m[1], arg: m[2], value: m[3] });
  const get = (k: string) => entries.find((e) => e.key === k && e.arg === undefined)?.value;
  const one = (k: string) => strings(get(k) ?? '').join('') || (get(k) ?? '').trim();
  const dimNames = [...strings(get('STUB') ?? ''), ...strings(get('HEADING') ?? '')];
  const dims: PxDim[] = dimNames.map((name) => ({
    name,
    values: strings(entries.find((e) => e.key === 'VALUES' && e.arg === name)?.value ?? ''),
    codes: (() => { const c = entries.find((e) => e.key === 'CODES' && e.arg === name); return c ? strings(c.value) : undefined; })(),
  }));
  const size = dims.reduce((n, d) => n * d.values.length, 1);
  const tokens = body.replace(/;\s*$/, '').match(/"[^"]*"|[^\s";]+/g) ?? [];
  const data: (number | null)[] = new Array(size);
  for (let k = 0; k < size; k++) {
    const t = (tokens[k] ?? '').replace(/"/g, '');
    const n = t === '' || /^\.+$/.test(t) || t === '-' ? null : Number(t);
    data[k] = n == null || Number.isNaN(n) ? null : n;
  }
  return {
    title: one('TITLE') || one('CONTENTS') || one('DESCRIPTION'),
    units: one('UNITS'),
    source: one('SOURCE'),
    notes: entries.filter((e) => e.key === 'NOTE' || e.key === 'NOTEX').map((e) => strings(e.value).join('')).filter(Boolean),
    lastUpdated: one('LAST-UPDATED') || undefined,
    dims,
    data,
  };
}

/** Indice piatto di una combinazione di posizioni (una per dimensione). */
export function flatIndex(cube: PxCube, pos: number[]): number {
  let k = 0;
  for (let d = 0; d < cube.dims.length; d++) k = k * cube.dims[d].values.length + pos[d];
  return k;
}
