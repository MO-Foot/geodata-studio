import { describe, expect, it } from 'vitest';
import { toIndicatorMeta } from '../providers/worldbank/parse';
import { buildIndex, search } from './searchEngine';

const raw = [
  ['SP.POP.TOTL', 'Population, total', 'Health'],
  ['SP.POP.GROW', 'Population growth (annual %)', 'Health'],
  ['EN.POP.DNST', 'Population density (people per sq. km of land area)', 'Environment'],
  ['SP.URB.TOTL.IN.ZS', 'Urban population (% of total population)', 'Urban Development'],
  ['SP.RUR.TOTL.ZS', 'Rural population (% of total population)', 'Agriculture & Rural Development'],
  ['SP.DYN.TFRT.IN', 'Fertility rate, total (births per woman)', 'Health'],
  ['SP.DYN.LE00.IN', 'Life expectancy at birth, total (years)', 'Health'],
  ['NY.GDP.PCAP.CD', 'GDP per capita (current US$)', 'Economy & Growth'],
  ['NY.GDP.MKTP.CD', 'GDP (current US$)', 'Economy & Growth'],
  ['EG.ELC.ACCS.ZS', 'Access to electricity (% of population)', 'Energy & Mining'],
  ['SE.ADT.LITR.ZS', 'Literacy rate, adult total (% of people ages 15 and above)', 'Education'],
  ['AG.LND.FRST.ZS', 'Forest area (% of land area)', 'Environment'],
].map(([id, name, topic]) => toIndicatorMeta({ id, name, topics: [{ value: topic }], sourceNote: '' }));

const index = buildIndex(raw);
const codes = (q: string) => search(index, q).map((h) => h.meta.code);

describe('motore di ricerca', () => {
  it('"Popolazione mondiale" propone gli indicatori demografici', () => {
    const r = codes('Popolazione mondiale');
    expect(r[0]).toBe('SP.POP.TOTL');
    for (const c of ['SP.POP.GROW', 'EN.POP.DNST', 'SP.URB.TOTL.IN.ZS', 'SP.RUR.TOTL.ZS', 'SP.DYN.TFRT.IN', 'SP.DYN.LE00.IN'])
      expect(r).toContain(c);
    expect(r).not.toContain('NY.GDP.MKTP.CD');
    // "(% of population)" è solo l'unità: deve venire dopo gli indicatori demografici
    expect(r.indexOf('EG.ELC.ACCS.ZS')).toBeGreaterThan(r.indexOf('SP.RUR.TOTL.ZS'));
    expect(r.indexOf('EG.ELC.ACCS.ZS')).toBeGreaterThan(r.indexOf('EN.POP.DNST'));
  });
  it('"pil pro capite" mette per primo il PIL pro capite', () => {
    expect(codes('pil pro capite')[0]).toBe('NY.GDP.PCAP.CD');
  });
  it('ricerca per codice', () => {
    expect(codes('NY.GDP.MKTP.CD')[0]).toBe('NY.GDP.MKTP.CD');
    expect(codes('sp.pop')).toEqual(expect.arrayContaining(['SP.POP.TOTL', 'SP.POP.GROW']));
  });
  it('query in inglese', () => {
    expect(codes('life expectancy')[0]).toBe('SP.DYN.LE00.IN');
  });
  it('accenti e sinonimi', () => {
    expect(codes('densità')[0]).toBe('EN.POP.DNST');
    expect(codes('alfabetizzazione')[0]).toBe('SE.ADT.LITR.ZS');
    expect(codes('foreste')[0]).toBe('AG.LND.FRST.ZS');
    expect(codes('speranza di vita')[0]).toBe('SP.DYN.LE00.IN');
  });
  it('nessun risultato inventato', () => {
    expect(codes('xyzabc')).toEqual([]);
  });
});
