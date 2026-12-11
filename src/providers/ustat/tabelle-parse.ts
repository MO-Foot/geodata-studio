import { TI_UNITS, type TiLevel } from '../../geo/ticino-units';
import type { Cell, Sheet } from '../../lib/xlsx';

/**
 * Tabelle Excel USTAT «Regioni e comuni»: un foglio per anno; righe = Ticino, regioni, sub-regioni,
 * comprensori, distretti e Comuni; colonne = categorie (nazionalità, sesso, classi d'età…).
 * L'impaginazione cambia negli anni (colonne spostate, «Totale» in fondo, intestazioni su più righe):
 * le colonne si riconoscono dal testo delle intestazioni, non dalla posizione.
 */

export interface ParsedSheet {
  year: number;
  /** chiave della categoria → valori per territorio */
  columns: Map<string, Map<string, number>>;
  /** territorio → nome nella tabella */
  names: Map<string, string>;
  lastUpdated?: string;
}

const str = (c: Cell | undefined) => (typeof c === 'string' ? c.trim() : typeof c === 'number' ? String(c) : '');

/** Testo dell'intestazione → chiave della categoria (stessa chiave in tutti gli anni). */
export function columnKey(parts: string[], year: number): string | null {
  const kept: string[] = [];
  for (const p of parts) {
    if (/^(19|20)\d{2}$/.test(p)) {
      if (Number(p) !== year) return null; // colonna dell'anno precedente (tabella sul sesso)
      continue;
    }
    kept.push(p);
  }
  let t = kept.join(' ').toLowerCase().replace(/\s+/g, ' ')
    .replace(/al 31 dicembre/g, '').replace(/a metà dell'anno|a metà dell’anno/g, 'metà anno')
    .replace(/piu'/g, 'più').replace(/^49-49$/, '45-49').replace(/totale generale/, 'totale').trim();
  if (t !== 'totale' && t.endsWith(' totale')) t = t.slice(0, -7).trim();
  return t || 'totale';
}

const PREFIX: Record<TiLevel, string> = { reg: 'Regione ', sub: 'Sub-regione ', comp: 'Comprensorio ', dist: 'Distretto di ' };
const UNIT_INDEX: Record<TiLevel, Map<string, { key: string; name: string }>> = {} as never;
for (const lv of Object.keys(TI_UNITS) as TiLevel[]) {
  UNIT_INDEX[lv] = new Map();
  for (const u of TI_UNITS[lv]) for (const n of [u.name, ...u.aliases]) UNIT_INDEX[lv].set(n.toLowerCase(), { key: u.key, name: PREFIX[lv] + u.name });
}
function unit(lv: TiLevel, label: string) {
  const u = UNIT_INDEX[lv].get(label.trim().toLowerCase());
  return u ? { geo: u.key, name: u.name, level: lv } : null;
}
/** Sub-regioni formate da un solo comprensorio con lo stesso nome: la tabella dà solo la riga della sub-regione. */
const SUB_TO_COMP = new Map<string, string>();
for (const s of TI_UNITS.sub) {
  const c = TI_UNITS.comp.find((x) => x.name === s.name && x.communes.join() === s.communes.join());
  if (c) SUB_TO_COMP.set(s.key, c.key);
}

/** Etichetta di riga → codice del territorio (null = riga da ignorare). */
export function geoOfRow(a: string, b: string): { geo: string; name: string; level: TiLevel | 'mun' | 'ct' } | null {
  // fino al 2005 le sub-regioni stanno nella seconda colonna
  if (!a && /^Sub-Regione /i.test(b)) a = b;
  if (b.startsWith('Compr. ')) return unit('comp', b.slice(7));
  if (a === 'Ticino' || a === 'Cantone') return { geo: 'ct:21', name: 'Ticino', level: 'ct' };
  let m = a.match(/^Regione (.+)$/);
  if (m) return unit('reg', m[1]);
  m = a.match(/^Sub-Regione (.+)$/i);
  if (m) return unit('sub', m[1]);
  m = a.match(/^Distretto di (.+)$/);
  if (m) return unit('dist', m[1]);
  m = a.match(/^(\d{4}) (.+)$/);
  if (m) return { geo: `mun:${Number(m[1])}`, name: m[2].trim(), level: 'mun' };
  return null;
}

export function parseSheet(sheet: Sheet): ParsedSheet | null {
  const year = Number(sheet.name.trim());
  if (!Number.isInteger(year)) return null;
  const rows = sheet.rows;
  const first = rows.findIndex((r) => /^(Ticino|Cantone|Regione )/.test(str(r?.[0])));
  if (first < 0) return null;
  const titleRow = rows.findIndex((r) => str(r?.[0]) !== '');
  // colonne con dati: quelle numeriche nella prima riga di dati
  const dataCols: number[] = [];
  (rows[first] ?? []).forEach((v, c) => { if (c >= 2 && typeof v === 'number') dataCols.push(c); });
  const lastCol = Math.max(...dataCols);
  // intestazioni: le righe di gruppo si estendono verso destra; l'ultima riga (foglie) no
  const headerRows = rows.slice(titleRow + 1, first).map((r) => {
    const cells: string[] = [];
    for (let c = 2; c <= lastCol; c++) cells[c] = str(r?.[c]);
    return cells;
  }).filter((cells) => cells.some((x) => x));
  const paths = new Map<number, string[]>(dataCols.map((c) => [c, []]));
  headerRows.forEach((cells, hi) => {
    const leaf = hi === headerRows.length - 1;
    let carry = '';
    for (let c = 2; c <= lastCol; c++) {
      if (cells[c]) carry = cells[c];
      const v = cells[c] || (leaf ? '' : carry);
      if (v && paths.has(c)) paths.get(c)!.push(v);
    }
  });
  const colKeys = new Map<number, string>();
  for (const [c, p] of paths) {
    const k = columnKey(p, year);
    if (k && ![...colKeys.values()].includes(k)) colKeys.set(c, k);
  }

  const columns = new Map<string, Map<string, number>>([...colKeys.values()].map((k) => [k, new Map()]));
  const names = new Map<string, string>();
  let sub: string | null = null;
  const subsWithComp = new Set<string>();
  let lastUpdated: string | undefined;
  for (let i = first; i < rows.length; i++) {
    let a = str(rows[i]?.[0]);
    const b = str(rows[i]?.[1]);
    // fino al 2006 i Comuni stanno nella terza colonna
    if (!a && !b && /^\d{4} /.test(str(rows[i]?.[2]))) a = str(rows[i]?.[2]);
    const upd = a.match(/ultima modifica: (\d{2})\.(\d{2})\.(\d{4})/);
    if (upd) lastUpdated = `${upd[3]}-${upd[2]}-${upd[1]}`;
    if (/^(Avvertenza|Fonte)/.test(a)) continue;
    if (b.startsWith('Compr.') && sub) subsWithComp.add(sub);
    const g = geoOfRow(a, b);
    if (a || /^Sub-Regione/i.test(b)) sub = g?.level === 'sub' ? g.geo : null;
    if (!g) continue;
    if (names.has(g.geo)) continue; // riepiloghi ripetuti in fondo al foglio
    names.set(g.geo, g.name);
    for (const [c, k] of colKeys) {
      const v = rows[i]?.[c];
      if (typeof v === 'number') columns.get(k)!.set(g.geo, v);
    }
  }
  // comprensori che coincidono con la sub-regione
  for (const [s, comp] of SUB_TO_COMP) {
    if (subsWithComp.has(s) || !names.has(s) || names.has(comp)) continue;
    names.set(comp, names.get(s)!.replace(/^Sub-regione /, 'Comprensorio '));
    for (const col of columns.values()) { const v = col.get(s); if (v != null) col.set(comp, v); }
  }
  return { year, columns, names, lastUpdated };
}
