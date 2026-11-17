import { describe, expect, it } from 'vitest';
import { makeOecd, parseOecd } from './provider';
import { OECD_FLOWS } from './flows';

describe('OCSE', () => {
  it('codici con categorie', () => {
    expect(parseOecd('MUNW~MEASURE=RECYCLING.UNIT_MEASURE=PT_WST_TR')).toEqual({ alias: 'MUNW', sel: { MEASURE: 'RECYCLING', UNIT_MEASURE: 'PT_WST_TR' } });
    expect(makeOecd('LFS', {})).toBe('LFS');
    expect(parseOecd(makeOecd('LFS', { SEX: 'F' }))).toEqual({ alias: 'LFS', sel: { SEX: 'F' } });
  });
  it('alias unici', () => {
    expect(new Set(OECD_FLOWS.map((f) => f.alias)).size).toBe(OECD_FLOWS.length);
  });
});
