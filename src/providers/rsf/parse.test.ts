import { describe, expect, it } from 'vitest';
import { decodeCsv, methodFor, parseRsfCsv } from './parse';

// Stesse intestazioni del file 2026 di RSF; valori e righe di fantasia.
const HEADER =
  'ISO;Score 2026;Rank;Political Context;Rank_Pol;Economic Context;Rank_Eco;Legal Context;Rank_Leg;Social Context;Rank_Soc;Safety;Rank_Saf;Zone;Country_FR;Country_EN;Country_ES;Country_PT;Country_AR;Country_FA;Year (N);Rank N-1;Rank evolution;Score N-1;Score evolution';
const row = (iso: string, score: string, name: string) =>
  `${iso};${score};1;50,5;1;40;1;60;1;70;1;80,25;1;Zone;Fr;${name};Es;Pt;??;??;2026;1;0;50;0`;
const many = Array.from({ length: 60 }, (_, i) => row('A' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + Math.floor(i / 26)), '50,1', 'X'));

describe('parser RSF', () => {
  it('legge il formato 2026', () => {
    const text = [HEADER, row('CHE', '84,83', 'Switzerland'), row('CSS', '64,6', 'OECS'), ...many, ''].join('\r\n');
    const r = parseRsfCsv(text, '2026.csv', '2026-11-16T00:00:00Z');
    expect(r.year).toBe(2026);
    expect(r.method).toBe('v2022');
    const che = r.rows.find((x) => x.iso === 'CHE')!;
    expect(che).toMatchObject({ score: 84.83, rank: 1, political: 50.5, economic: 40, legal: 60, social: 70, safety: 80.25, nameEn: 'Switzerland' });
    expect(r.rows.some((x) => x.iso === 'OECS')).toBe(true);
    expect(r.rows.some((x) => x.iso === 'CSS')).toBe(false);
  });
  it('anno dal nome del file se manca la colonna', () => {
    const text = ['ISO;Score;Rank;Country_EN', ...Array.from({ length: 60 }, (_, i) => `A${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))};20,5;${i + 1};X`)].join('\n');
    const r = parseRsfCsv(text, 'rsf-2019.csv');
    expect(r.year).toBe(2019);
    expect(r.method).toBe('v2013');
    expect(r.rows[0].political).toBeUndefined();
  });
  it('rifiuta file non RSF', () => {
    expect(() => parseRsfCsv('a;b\n1;2', 'x.csv')).toThrow();
    expect(() => parseRsfCsv('nome;valore\n' + 'x;1\n'.repeat(80), 'x.csv')).toThrow(/ISO/);
  });
  it('metodologie', () => {
    expect([2010, 2013, 2021, 2022].map(methodFor)).toEqual(['v2002', 'v2013', 'v2013', 'v2022']);
  });
  it('decodifica Windows-1252', () => {
    const bytes = new Uint8Array([0x53, 0x75, 0xe8, 0x64, 0x65]); // "Suède"
    expect(decodeCsv(bytes.buffer)).toBe('Suède');
  });
});
