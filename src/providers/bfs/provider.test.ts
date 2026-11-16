import { describe, expect, it } from 'vitest';
import { normalizeGeo } from './provider';

describe('codici territoriali UST', () => {
  it('normalizza Svizzera, Cantoni, distretti e Comuni', () => {
    expect(['8100', '99999', 'TI', 'ZH', '002105', '5192', '0001', '1'].map(normalizeGeo)).toEqual(['CH', 'CH', 'ct:21', 'ct:1', null, 'mun:5192', 'mun:1', 'mun:1']);
  });
});
