import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readXlsx } from '../../lib/xlsx';
import { columnKey, parseSheet } from './tabelle-parse';

/** Costruisce un piccolo .xlsx con stringhe in linea (righe: array di celle, null = vuota). */
function xlsx(list: [string, (string | number | null)[][]][]) {
  const sheets = Object.fromEntries(list);
  const col = (i: number) => String.fromCharCode(65 + i);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const files: Record<string, Uint8Array> = {};
  const names = list.map(([n]) => n);
  files['xl/workbook.xml'] = strToU8(`<workbook><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  files['xl/_rels/workbook.xml.rels'] = strToU8(`<Relationships>${names.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`);
  names.forEach((n, i) => {
    const rows = sheets[n].map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v == null ? '' : typeof v === 'number'
      ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`<worksheet><sheetData>${rows}</sheetData></worksheet>`);
  });
  return zipSync(files);
}

const _ = null;
const RECENT = [
  [_],
  ['Popolazione residente permanente al 31 dicembre, secondo la nazionalità e il sesso, 2025'],
  [_],
  [_, _, 'Totale', 'Svizzeri', _, _, 'Stranieri'],
  [_, _, _, 'Totale', 'Uomini', 'Donne', 'Totale', 'Uomini', 'Donne'],
  ['Ticino', _, 1000, 700, 340, 360, 300, 160, 140],
  ['Regione Tre Valli', _, 100, 80, 40, 40, 20, 12, 8],
  ['Sub-Regione Leventina', _, 40, 30, 15, 15, 10, 6, 4],
  [_, 'Compr. Alta Leventina', 15, 12, 6, 6, 3, 2, 1],
  ['Sub-Regione Riviera', _, 60, 50, 25, 25, 10, 6, 4],
  ['Sub-Regione Sp. Destra', _, 70, 50, 25, 25, 20, 10, 10],
  ['Distretto di Leventina', _, 40, 30, 15, 15, 10, 6, 4],
  ['5061 Airolo', _, 12, 10, 5, 5, 2, 1, 1],
  ['Distretti'],
  ['Leventina', _, 40, 30, 15, 15, 10, 6, 4],
  ['Agglomerato di Lugano', _, 500, 300, 150, 150, 200, 100, 100],
  ['Avvertenza: stato dei comuni politici: 100 (dal 06.04.2025).'],
  ['Ustat, ultima modifica: 20.08.2026'],
];
// impaginazione fino al 2005: «Totale generale» in fondo, sub-regioni e Comuni spostati a destra
const OLD = [
  [_],
  ['Popolazione residente permanente al 31 dicembre, secondo la nazionalità e il sesso, 2005'],
  [_, _, _, 'Svizzeri', _, _, 'Stranieri', _, _, 'Totale'],
  [_, _, _, _, _, _, _, _, _, 'generale'],
  [_, _, _, 'Uomini', 'Donne', 'Totale', 'Uomini', 'Donne', 'Totale'],
  ['Regione Tre Valli', _, _, 40, 40, 80, 12, 8, 20, 100],
  [_, 'Sub-Regione Leventina', _, 15, 15, 30, 6, 4, 10, 40],
  ['Cantone', _, _, 340, 360, 700, 160, 140, 300, 1000],
  ['Distretto di Leventina', _, _, 15, 15, 30, 6, 4, 10, 40],
  [_, _, '5061 Airolo', 5, 5, 10, 1, 1, 2, 12],
];

describe('tabelle USTAT per regioni', () => {
  const sheets = readXlsx(xlsx([['2025', RECENT], ['2005', OLD]]));

  it('legge i fogli Excel', () => {
    expect(sheets.map((s) => s.name)).toEqual(['2025', '2005']);
    expect(sheets[0].rows[5][0]).toBe('Ticino');
    expect(sheets[0].rows[5][2]).toBe(1000);
  });

  it('riconosce le colonne dal testo delle intestazioni', () => {
    expect(columnKey(['Totale'], 2025)).toBe('totale');
    expect(columnKey(['Svizzeri', 'Totale'], 2025)).toBe('svizzeri');
    expect(columnKey(['Totale', 'generale'], 2005)).toBe('totale');
    expect(columnKey(['Al 31 dicembre', '2024', 'Totale'], 2025)).toBeNull();
    expect(columnKey(['Al 31 dicembre', '2025', 'Uomini'], 2025)).toBe('uomini');
    expect(columnKey(['A metà', "dell'anno"], 2005)).toBe('metà anno');
    expect(columnKey(["80 e piu'"], 2004)).toBe('80 e più');
  });

  it('assegna regioni, sub-regioni, comprensori, distretti e Comuni', () => {
    const p = parseSheet(sheets[0])!;
    const tot = p.columns.get('totale')!;
    expect(p.year).toBe(2025);
    expect(p.lastUpdated).toBe('2026-08-20');
    expect(tot.get('ct:21')).toBe(1000);
    expect(tot.get('ti-reg:tre-valli')).toBe(100);
    expect(tot.get('ti-sub:leventina')).toBe(40);
    expect(tot.get('ti-comp:alta-leventina')).toBe(15);
    expect(tot.get('ti-sub:sponda-destra')).toBe(70);
    expect(tot.get('ti-dist:leventina')).toBe(40);
    expect(tot.get('mun:5061')).toBe(12);
    expect(p.columns.get('stranieri donne')!.get('ti-reg:tre-valli')).toBe(8);
    expect(p.names.get('ti-sub:sponda-destra')).toBe('Sub-regione Sponda destra');
    // sub-regione formata da un solo comprensorio con lo stesso nome
    expect(tot.get('ti-comp:riviera')).toBe(60);
    expect(p.names.get('ti-comp:riviera')).toBe('Comprensorio Riviera');
    // Leventina ha comprensori propri: nessuna copia; agglomerati ignorati
    expect(tot.get('ti-comp:leventina')).toBeUndefined();
    expect([...tot.keys()].some((k) => k.includes('lugano'))).toBe(false);
  });

  it('legge anche l’impaginazione degli anni passati', () => {
    const p = parseSheet(sheets[1])!;
    expect(p.year).toBe(2005);
    expect(p.columns.get('totale')!.get('ct:21')).toBe(1000);
    expect(p.columns.get('svizzeri uomini')!.get('ct:21')).toBe(340);
    expect(p.columns.get('totale')!.get('ti-sub:leventina')).toBe(40);
    expect(p.columns.get('stranieri')!.get('mun:5061')).toBe(2);
  });
});
