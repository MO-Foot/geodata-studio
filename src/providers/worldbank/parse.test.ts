import { describe, expect, it } from 'vitest';
import { flattenMetadata, pickMeta, toIndicatorMeta, toObservations, toTerritories, unitFromName, unwrap } from './parse';

describe('parsing World Bank', () => {
  it('unwrap gestisce dati ed errori', () => {
    const ok = unwrap([{ page: 1, pages: 1, per_page: 50, total: 1, lastupdated: '2026-10-07' }, [{ a: 1 }]]);
    expect(ok.rows).toHaveLength(1);
    expect(ok.meta.lastupdated).toBe('2026-10-07');
    expect(() => unwrap([{ message: [{ id: '120', key: 'Invalid value', value: 'The provided parameter value is not valid' }] }])).toThrow(/Invalid value/);
    expect(unwrap([{ page: 1, pages: 0, per_page: 50, total: 0 }, null]).rows).toEqual([]);
  });

  it('unità dal nome', () => {
    expect(unitFromName('GDP (current US$)')).toBe('current US$');
    expect(unitFromName('Population, total')).toBeUndefined();
    const m = toIndicatorMeta({ id: 'X', name: 'Forest area (% of land area)', unit: '' });
    expect(m.unit).toBeUndefined();
    expect(m.unitFromName).toBe('% of land area');
    expect(m.url).toBe('https://data.worldbank.org/indicator/X');
  });

  it('osservazioni', () => {
    const obs = toObservations([
      { indicator: { id: 'SP.POP.TOTL', value: '' }, country: { id: 'CH', value: 'Switzerland' }, countryiso3code: 'CHE', date: '2023', value: 8849852 },
      { indicator: { id: 'SP.POP.TOTL', value: '' }, country: { id: 'XX', value: 'X' }, countryiso3code: '', date: '2023', value: 1 },
      { indicator: { id: 'SP.POP.TOTL', value: '' }, country: { id: 'CH', value: 'Switzerland' }, countryiso3code: 'CHE', date: '1960', value: null },
    ]);
    expect(obs).toEqual([
      { geo: 'CHE', geoNameSource: 'Switzerland', year: 2023, value: 8849852 },
      { geo: 'CHE', geoNameSource: 'Switzerland', year: 1960, value: null },
    ]);
  });

  it('territori e aggregati', () => {
    const t = toTerritories([
      { id: 'CHE', iso2Code: 'CH', name: 'Switzerland', region: { id: 'ECS', value: 'Europe & Central Asia' } },
      { id: 'WLD', iso2Code: '1W', name: 'World', region: { id: 'NA', value: 'Aggregates' } },
    ]);
    expect(t.map((x) => x.isAggregate)).toEqual([false, true]);
  });

  it('metadati annidati', () => {
    const meta = flattenMetadata({
      page: 1,
      source: [{ id: '2', concept: [{ id: 'Series', variable: [{ id: 'SP.POP.TOTL', metatype: [
        { id: 'Periodicity', value: 'Annual' },
        { id: 'Limitationsandexceptions', value: 'Testo' },
        { id: 'License_Type', value: 'CC BY-4.0' },
        { id: 'Empty', value: '' },
      ] }] }] }],
    });
    expect(meta).toEqual({ Periodicity: 'Annual', Limitationsandexceptions: 'Testo', License_Type: 'CC BY-4.0' });
    expect(pickMeta(meta, 'License_Type')).toBe('CC BY-4.0');
    expect(pickMeta(meta, 'Limitations and exceptions')).toBe('Testo');
  });
});
