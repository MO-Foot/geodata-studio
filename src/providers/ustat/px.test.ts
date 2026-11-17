import { describe, expect, it } from 'vitest';
import { decodePx, flatIndex, parsePx } from './px';

const SAMPLE = `CHARSET="ANSI";
TITLE="Prova, per comune,
 dal 2020";
UNITS="";
STUB="comune","sesso";
HEADING="anno";
VALUES("comune")="Totale","5002 Bellinzona";
VALUES("sesso")="Totale","Donne";
VALUES("anno")="2020","2021";
NOTE="nota uno";
DATA=
10 11
5 ".."
4 4.5
2 "."
;`;

describe('lettore px', () => {
  it('legge dimensioni e dati (ultima dimensione più veloce)', () => {
    const c = parsePx(SAMPLE);
    expect(c.title).toBe('Prova, per comune,\n dal 2020');
    expect(c.dims.map((d) => d.name)).toEqual(['comune', 'sesso', 'anno']);
    expect(c.data).toEqual([10, 11, 5, null, 4, 4.5, 2, null]);
    expect(c.data[flatIndex(c, [1, 0, 1])]).toBe(4.5);
    expect(c.notes).toEqual(['nota uno']);
  });
  it('decodifica UTF-8 o Windows-1252', () => {
    expect(decodePx(new Uint8Array([0x66, 0xe0]))).toBe('fà');
    expect(decodePx(new TextEncoder().encode('città'))).toBe('città');
  });
});
