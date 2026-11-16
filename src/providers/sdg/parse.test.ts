import { describe, expect, it } from 'vitest';
import { m49ToGeo, parseValue, selectCombination, type SdgDataRow } from './parse';

const row = (geo: string, year: number, value: string, dims: Record<string, string>, units = 'PERCENT'): SdgDataRow =>
  ({ geoAreaCode: geo, geoAreaName: geo, timePeriodStart: year, value, dimensions: dims, attributes: { Units: units } });

describe('ONU SDG', () => {
  it('codici M49', () => {
    expect([m49ToGeo('1'), m49ToGeo('756'), m49ToGeo('4'), m49ToGeo('150')]).toEqual(['WLD', 'CHE', 'AFG', null]);
  });
  it('valori', () => {
    expect([parseValue('12.5'), parseValue('<5'), parseValue('NaN'), parseValue('')]).toEqual([12.5, 5, null, null]);
  });
  it('sceglie i totali senza mescolare disaggregazioni', () => {
    const rows = [
      row('756', 2020, '10', { Sex: 'FEMALE', Location: 'ALLAREA' }),
      row('756', 2020, '8', { Sex: 'MALE', Location: 'ALLAREA' }),
      row('756', 2020, '9', { Sex: 'BOTHSEX', Location: 'ALLAREA' }),
      row('380', 2020, '7', { Sex: 'BOTHSEX', Location: 'ALLAREA' }),
      row('380', 2020, '6', { Sex: 'BOTHSEX', Location: 'URBAN' }),
    ];
    const s = selectCombination(rows);
    expect(s.rows.map((r) => r.value)).toEqual(['9', '7']);
    expect(s.combinations).toBe(4);
    expect(s.chosen.Sex).toBe('BOTHSEX');
  });
});
