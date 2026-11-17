import { describe, expect, it } from 'vitest';
import { expand, geoName } from './staticData';
import { parseFao } from './fao/provider';
import { FAO_IT } from './fao/names-it';

describe('dati statici', () => {
  it('espande le serie compatte', () => {
    const o = expand({ CHE: [2000, 1, null, 3], WLD: [2001, 5] });
    expect(o).toEqual([
      { geo: 'CHE', geoNameSource: 'Svizzera', year: 2000, value: 1 },
      { geo: 'CHE', geoNameSource: 'Svizzera', year: 2002, value: 3 },
      { geo: 'WLD', geoNameSource: 'Mondo', year: 2001, value: 5 },
    ]);
    expect(geoName('ITA')).toBe('Italia');
  });
  it('codici FAO', () => {
    expect(parseFao('QCL~5510~15')).toEqual({ ds: 'QCL', el: '5510', item: '15' });
    expect(parseFao('RL~~6646')).toEqual({ ds: 'RL', el: '', item: '6646' });
    expect(FAO_IT.Wheat).toBe('Frumento (grano)');
  });
});
