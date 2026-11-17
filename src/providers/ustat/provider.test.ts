import { describe, expect, it } from 'vitest';
import { geoOf, makeCode, parseCode, shapeOf } from './provider';
import { parsePx } from './px';

describe('USTAT', () => {
  it('riconosce Comuni, Cantone, Paesi e distretti', () => {
    expect(geoOf('5192 Lugano')).toEqual({ geo: 'mun:5192', name: 'Lugano' });
    expect(geoOf('Ticino')?.geo).toBe('ct:21');
    expect(geoOf('Totale')?.geo).toBe('ct:21');
    expect(geoOf('Totale', true)?.geo).toBe('WLD');
    expect(geoOf('Germania')?.geo).toBe('DEU');
    expect(geoOf('Stati Uniti')?.geo).toBe('USA');
    expect(geoOf('Distretto di Bellinzona')).toEqual({ geo: 'area:Bellinzona', name: 'Bellinzona' });
    expect(geoOf('Senza indicazione')).toBeNull();
  });
  it('codice con categorie', () => {
    expect(parseCode(makeCode('STATPOP_01', [0, 2, 1]))).toEqual({ cube: 'STATPOP_01', sel: [0, 2, 1] });
    expect(parseCode('SCEN_01')).toEqual({ cube: 'SCEN_01', sel: undefined });
  });
  it('dimensioni: tempo, territorio e «totale» predefinito', () => {
    const px = `TITLE="t";\nUNITS="persone";\nSTUB="Sesso","comune";\nHEADING="anno";\nVALUES("Sesso")="Uomini","Totale";\nVALUES("comune")="Totale","5002 Bellinzona";\nVALUES("anno")="2023","2024";\nDATA=\n1 2 3 4 5 6 7 8;`;
    const s = shapeOf(parsePx(px));
    expect(s.cube.dims[s.timeDim].name).toBe('anno');
    expect(s.cube.dims[s.geoDim].name).toBe('comune');
    expect(s.defaults).toEqual([1]);
  });
});
