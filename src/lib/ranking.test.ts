import { describe, expect, it } from 'vitest';
import { rankOf } from './ranking';

describe('posizione in classifica', () => {
  it('usa l\'ultimo anno del paese, esclude gli aggregati, gestisce le parità', () => {
    const o = (geo: string, year: number, value: number | null) => ({ geo, geoNameSource: geo, year, value });
    const obs = [o('CHE', 2023, 50), o('CHE', 2024, null), o('ITA', 2023, 70), o('DEU', 2023, 50), o('FRA', 2023, 10), o('WLD', 2023, 99), o('ITA', 2024, 1)];
    expect(rankOf(obs, 'CHE', (g) => g !== 'WLD')).toEqual({ year: 2023, value: 50, rank: 2, n: 4 });
    expect(rankOf(obs, 'AUT', () => true)).toBeNull();
  });
});
