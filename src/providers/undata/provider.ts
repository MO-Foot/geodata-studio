import { geoName, loadStatic } from '../staticData';
import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { SYB_IT } from './names-it';

/**
 * UNdata: tabelle dello Statistical Yearbook dell'ONU (UNSD), formato CSV del portale data.un.org.
 * Preparate da GitHub Actions. Le tabelle riportano solo alcuni anni di riferimento.
 */
interface SybEntry { code: string; name: string; table: string; url: string; sources: string[]; years: [number, number]; nYears: number; geos: number }

const TOPICS: [RegExp, string[]][] = [
  [/Population|migrants|fertility|urban/i, ['Popolazione e demografia']],
  [/domestic product|value added|Consumer Price|Balance of payments|Exchange/i, ['Economia e sviluppo']],
  [/Enrollment|Teaching|education|girls to boys/i, ['Istruzione']],
  [/Labour|Employment/i, ['Lavoro', 'Economia e sviluppo']],
  [/Agricultural/i, ['Agricoltura']],
  [/imports|trade/i, ['Commercio internazionale']],
  [/energy/i, ['Energia']],
  [/homicide|crime/i, ['Società', 'Sicurezza']],
  [/parliament/i, ['Disuguaglianze', 'Genere']],
  [/Health/i, ['Salute']],
  [/Research|Patents/i, ['Ricerca e innovazione']],
  [/Land|CO2|Threatened|Water/i, ['Clima e ambiente']],
  [/Internet/i, ['Comunicazioni']],
  [/Tourist/i, ['Turismo', 'Trasporti e mobilità']],
  [/development assistance/i, ['Sviluppo', 'Disuguaglianze']],
];
const topicsOf = (table: string) => TOPICS.find(([re]) => re.test(table))?.[1] ?? ['UNdata'];

const catalogP = () => loadStatic<SybEntry[]>('syb/catalog.json');
const PAGE = 'https://data.un.org/';

function meta(e: SybEntry): IndicatorMeta {
  const [it, unit] = SYB_IT[e.name] ?? [e.name, ''];
  return {
    code: e.code,
    provider: 'undata',
    name: unit ? `${it} (${unit})` : it,
    description: `${e.name}. Tabella «${e.table}» dello Statistical Yearbook ONU; ${e.nYears} anni di riferimento tra ${e.years[0]} e ${e.years[1]}.`,
    unit: unit || undefined,
    topics: topicsOf(e.table),
    keywords: [e.table],
    organization: e.sources.length ? e.sources.join('; ').slice(0, 200) : 'Divisione statistica dell’ONU (UNSD)',
    dataset: `UNdata — Statistical Yearbook: ${e.table}`,
    datasetId: e.table,
    url: PAGE,
  };
}

async function entry(code: string) {
  const e = (await catalogP()).find((x) => x.code === code);
  if (!e) throw new Error(`Serie UNdata ${code} non trovata.`);
  return e;
}

export const undataProvider: DataProvider = {
  id: 'undata',
  name: 'Divisione statistica dell’ONU (UNdata)',
  shortName: 'UNdata',
  datasetName: 'Statistical Yearbook',
  homepage: PAGE,

  async getCatalog() {
    return (await catalogP()).filter((e) => !/^Major trading partner/.test(e.name)).map(meta);
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const e = await entry(code);
    return {
      ...meta(e),
      periodicity: 'Anni di riferimento (non annuale)',
      license: 'Uso libero con citazione (condizioni d’uso di UNdata)',
      licenseUrl: 'https://data.un.org/Host.aspx?Content=UNdataUse',
      limitations: `Lo Statistical Yearbook riporta solo alcuni anni (${e.nYears} tra ${e.years[0]} e ${e.years[1]}), non serie complete: nei grafici gli anni intermedi mancano. I valori sono compilati da altre agenzie (${e.sources.slice(0, 2).join('; ') || 'vedi tabella originale'}).`,
      rawMetadata: { Serie: e.name, Tabella: e.table, 'File CSV': e.url },
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const e = await entry(code);
    const f = await loadStatic<{ years: number[]; geo: Record<string, (number | null)[]> }>(`syb/${code}.json`);
    const obs: Observation[] = [];
    for (const [g, vals] of Object.entries(f.geo)) {
      const name = geoName(g);
      vals.forEach((v, i) => { if (v != null) obs.push({ geo: g, geoNameSource: name, year: f.years[i], value: v }); });
    }
    return { provider: 'undata', code: e.code, observations: obs, retrievedAt: new Date().toISOString() };
  },
};
