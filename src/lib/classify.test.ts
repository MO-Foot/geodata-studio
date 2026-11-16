import { describe, expect, it } from 'vitest';
import { classOf, computeBreaks } from './classify';

describe('classificazione', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it('intervalli uguali', () => {
    expect(computeBreaks(v, 3, 'intervalli')).toEqual([1, 4, 7, 10]);
  });
  it('quantili', () => {
    const b = computeBreaks(v, 2, 'quantili');
    expect(b).toEqual([1, 5.5, 10]);
  });
  it('naturali separa gruppi distinti', () => {
    const b = computeBreaks([1, 2, 3, 100, 101, 102], 2, 'naturali');
    expect(b).toEqual([1, 100, 102]);
  });
  it('classOf', () => {
    const b = [1, 4, 7, 10];
    expect([1, 3.9, 4, 7, 10].map((x) => classOf(x, b))).toEqual([0, 0, 1, 2, 2]);
  });
  it('valori tutti uguali', () => {
    expect(computeBreaks([5, 5, 5], 4, 'quantili')).toEqual([5, 5]);
  });
});
