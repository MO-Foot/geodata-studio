import { CANTONS } from '../../geo/levels';
import { expand, loadStatic, type CompactSeries } from '../staticData';
import type { DataProvider, DimSpec, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';

/**
 * UST — lingue: lingue principali per Cantone (rilevazione strutturale, dal 2010) e regioni linguistiche
 * dei Comuni (classificazione UST 2020). File preparati da GitHub Actions (scripts/build_lingue.py).
 * Codici: «L<n>~pct» / «L<n>~n» (lingua, misura); «REGIONI».
 */
interface Catalog { asset: number; languages: { code: string; name: string; years: [number, number] | null }[] }
const catalogP = () => loadStatic<Catalog>('ustlingue/catalog.json');

export const REGION_CATEGORIES = [
  { value: 1, label: 'Tedesco', color: '#c0583f' },
  { value: 2, label: 'Francese', color: '#3d6aa8' },
  { value: 3, label: 'Italiano', color: '#3f8f57' },
  { value: 4, label: 'Romancio', color: '#d6a032' },
];

const PAGE = 'https://www.bfs.admin.ch/bfs/it/home/statistiche/popolazione/lingue-religioni/lingue.html';
const MEASURES = { pct: '% della popolazione residente permanente di 15 anni e più', n: 'persone' } as const;

/** «Italiano (o dialetto ticinese / grigionese italiano)» → «Italiano». */
const shortName = (n: string) => n.replace(/\s*\(.*\)\s*$/, '').trim();

function langMeta(l: Catalog['languages'][number], measure: 'pct' | 'n' = 'pct'): IndicatorMeta {
  const s = shortName(l.name);
  return {
    code: `${l.code}~${measure}`,
    provider: 'ustlingue',
    name: `Lingua principale: ${s.toLowerCase()} (${measure === 'pct' ? '% della popolazione' : 'persone'})`,
    description: `Persone che indicano ${l.name.toLowerCase()} come lingua principale, per Cantone. Rilevazione strutturale UST${l.years ? `, ${l.years[0]}–${l.years[1]}` : ''}.`,
    unit: MEASURES[measure],
    topics: ['Lingue', 'Popolazione e demografia', 'Svizzera'],
    keywords: ['lingua', 'lingue', 'lingua principale', s, l.name],
    organization: 'Ufficio federale di statistica (UST)',
    dataset: 'Rilevazione strutturale: lingue principali secondo il Cantone',
    datasetId: 'su-i-40.02.01.08.07',
    url: PAGE,
    levels: ['cantoni'],
  };
}

const regionsMeta: IndicatorMeta = {
  code: 'REGIONI',
  provider: 'ustlingue',
  name: 'Regioni linguistiche della Svizzera (Comuni)',
  description: 'Regione linguistica di ogni Comune secondo la lingua parlata dalla maggioranza della popolazione (classificazione UST 2020, rilevazioni strutturali 2016–2020).',
  topics: ['Lingue', 'Territorio', 'Svizzera'],
  keywords: ['lingua', 'lingue', 'regioni linguistiche', 'Sprachgebiete', 'tedesco', 'francese', 'italiano', 'romancio'],
  organization: 'Ufficio federale di statistica (UST)',
  dataset: 'Livelli geografici UST: regioni linguistiche 2020 (SPRGEB2020)',
  datasetId: 'SPRGEB2020',
  url: 'https://www.agvchapp.bfs.admin.ch/it/typologies/query',
  levels: ['comuni'],
};

function parse(code: string) {
  const [l, m] = code.split('~');
  return { lang: l, measure: (m === 'n' ? 'n' : 'pct') as 'pct' | 'n' };
}

export const ustLingueProvider: DataProvider = {
  id: 'ustlingue',
  name: 'Ufficio federale di statistica (UST) — Lingue',
  shortName: 'UST lingue',
  datasetName: 'Rilevazione strutturale e regioni linguistiche',
  homepage: PAGE,

  async getCatalog() {
    const c = await catalogP();
    return [regionsMeta, ...c.languages.map((l) => langMeta(l))];
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    if (code === 'REGIONI') {
      return {
        ...regionsMeta,
        categories: REGION_CATEGORIES,
        periodicity: 'Classificazione aggiornata a ogni revisione (2020)',
        license: 'Uso libero con citazione della fonte (UST)',
        licenseUrl: 'https://www.bfs.admin.ch/bfs/it/home/ust/condizioni-utilizzo.html',
        limitations: 'Un Comune appartiene a una sola regione, quella della lingua della maggioranza: nei Comuni bilingui (per esempio Biel/Bienne, Fribourg/Freiburg) la carta mostra solo la lingua più parlata.',
        rawMetadata: { Colonna: 'SPRGEB2020', Codici: '1 tedesco, 2 francese, 3 italiano, 4 romancio' },
      };
    }
    const { lang, measure } = parse(code);
    const l = (await catalogP()).languages.find((x) => x.code === lang);
    if (!l) throw new Error(`Lingua ${lang} non trovata.`);
    return {
      ...langMeta(l, measure),
      periodicity: 'Annual',
      license: 'Uso libero con citazione della fonte (UST)',
      licenseUrl: 'https://www.bfs.admin.ch/bfs/it/home/ust/condizioni-utilizzo.html',
      limitations: 'Stima campionaria (rilevazione strutturale, popolazione residente permanente di 15 anni e più). Ogni persona può indicare più lingue principali: la somma delle quote supera il 100%. Nei Cantoni piccoli le lingue poco diffuse non hanno valori (troppo poche risposte).',
      rawMetadata: { 'Lingua (UST)': l.name },
    };
  },

  async getData(code: string): Promise<SeriesData> {
    if (code === 'REGIONI') {
      const f = await loadStatic<{ geo: Record<string, number> }>('ustlingue/regioni.json');
      const observations: Observation[] = Object.entries(f.geo).map(([geo, value]) => ({ geo, geoNameSource: geo, year: 2020, value }));
      return { provider: 'ustlingue', code, observations, retrievedAt: new Date().toISOString() };
    }
    const { lang, measure } = parse(code);
    const f = await loadStatic<{ pct: CompactSeries; n: CompactSeries }>(`ustlingue/${lang}.json`);
    const observations = expand(f[measure]).map((o) => ({ ...o, geoNameSource: o.geo === 'CH' ? 'Svizzera' : CANTONS[Number(o.geo.slice(3))]?.[1] ?? o.geo }));
    return { provider: 'ustlingue', code, observations, retrievedAt: new Date().toISOString() };
  },

  dims: {
    async load(code: string): Promise<DimSpec[]> {
      if (code === 'REGIONI') return [];
      const { lang, measure } = parse(code);
      const c = await catalogP();
      return [
        { label: 'Lingua', value: lang, options: c.languages.map((l) => ({ value: l.code, label: shortName(l.name) })) },
        { label: 'Misura', value: measure, options: [{ value: 'pct', label: 'Quota della popolazione (%)' }, { value: 'n', label: 'Numero di persone' }] },
      ];
    },
    set(code: string, index: number, value: string) {
      const { lang, measure } = parse(code);
      return index === 0 ? `${value}~${measure}` : `${lang}~${value}`;
    },
  },
};
