import { describe, expect, it } from 'vitest';
import { readCells, type JsonStat } from './jsonstat';

const base = (value: JsonStat['value'], extra?: Partial<JsonStat>): JsonStat => ({
  version: '2.0', label: 'x', id: ['freq', 'unit', 'geo', 'time'], size: [1, 1, 2, 3],
  value,
  dimension: {
    freq: { label: 'f', category: { index: { A: 0 } } },
    unit: { label: 'u', category: { index: { PER_KM2: 0 } } },
    geo: { label: 'g', category: { index: { CH01: 0, ITC4: 1 }, label: { CH01: 'Région lémanique', ITC4: 'Lombardia' } } },
    time: { label: 't', category: { index: { '2022': 0, '2023': 1, '2024': 2 } } },
  },
  ...extra,
});

describe('JSON-stat Eurostat', () => {
  it('decodifica indici piatti', () => {
    const cells = readCells(base({ '0': 10, '2': 12, '4': 20.5 }));
    expect(cells).toEqual([
      { geo: 'CH01', time: '2022', split: undefined, value: 10 },
      { geo: 'CH01', time: '2024', split: undefined, value: 12 },
      { geo: 'ITC4', time: '2023', split: undefined, value: 20.5 },
    ]);
  });
  it('dimensione di suddivisione per i rapporti', () => {
    const j = base({ '0': 1, '1': 4 }, {
      id: ['nace', 'geo', 'time'], size: [2, 1, 1],
      dimension: {
        nace: { label: 'n', category: { index: { A: 0, TOTAL: 1 } } },
        geo: { label: 'g', category: { index: { CH01: 0 } } },
        time: { label: 't', category: { index: { '2024': 0 } } },
      },
    });
    expect(readCells(j, 'nace').map((c) => `${c.split}${c.value}`)).toEqual(['A1', 'TOTAL4']);
  });
  it('rifiuta dimensioni non filtrate', () => {
    const j = base({ '0': 1 }, { size: [1, 2, 2, 3] });
    expect(() => readCells(j)).toThrow(/unit/);
  });
});
