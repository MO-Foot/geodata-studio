import { expect, it } from 'vitest';
import { translateMeta } from './titlesIt';
import type { IndicatorMeta } from '../providers/types';

it('traduce i titoli World Bank e conserva l’inglese', () => {
  const m = { code: 'SI.POV.GINI', provider: 'worldbank', name: 'Gini index', description: '', topics: [], dataset: 'WDI', url: '' } as IndicatorMeta;
  const t = translateMeta(m, { 'Gini index': 'Indice di Gini' });
  expect(t.name).toBe('Indice di Gini');
  expect(t.nameEn).toBe('Gini index');
  expect(t.keywords).toContain('Gini index');
  const u = translateMeta({ ...m, name: 'Hospital beds (per 1,000 people)', unitFromName: 'per 1,000 people' }, { 'Hospital beds (per 1,000 people)': "Letti d'ospedale (per 1000 abitanti)" });
  expect(u.unitFromName).toBe('per 1000 abitanti');
  expect(translateMeta({ ...m, provider: 'fao' }, { 'Gini index': 'x' }).name).toBe('Gini index');
});
