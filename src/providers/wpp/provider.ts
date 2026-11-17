import { expand, loadStatic, type CompactSeries } from '../staticData';
import type { DataProvider, IndicatorDetails, IndicatorMeta, SeriesData } from '../types';

/**
 * ONU, World Population Prospects 2024 (Divisione della popolazione): indicatori demografici,
 * stime 1950–2023 e proiezioni 2024–2100 (variante media). File preparati da GitHub Actions.
 */
const COLS: [code: string, it: string, unit: string, en: string][] = [
  ['TPopulation1July', 'Popolazione totale (1° luglio)', 'migliaia', 'Total population as of 1 July'],
  ['TPopulation1Jan', 'Popolazione totale (1° gennaio)', 'migliaia', 'Total population as of 1 January'],
  ['TPopulationMale1July', 'Popolazione maschile', 'migliaia', 'Male population as of 1 July'],
  ['TPopulationFemale1July', 'Popolazione femminile', 'migliaia', 'Female population as of 1 July'],
  ['PopDensity', 'Densità della popolazione', 'abitanti per km²', 'Population density as of 1 July'],
  ['PopSexRatio', 'Rapporto tra i sessi', 'uomini per 100 donne', 'Population sex ratio as of 1 July'],
  ['MedianAgePop', 'Età mediana della popolazione', 'anni', 'Median age as of 1 July'],
  ['NatChange', 'Saldo naturale (nascite meno decessi)', 'migliaia', 'Natural change, births minus deaths'],
  ['NatChangeRT', 'Tasso di crescita naturale', 'per 1000 abitanti', 'Rate of natural change'],
  ['PopChange', 'Variazione della popolazione', 'migliaia', 'Population change'],
  ['PopGrowthRate', 'Tasso di crescita della popolazione', '%', 'Population growth rate'],
  ['DoublingTime', 'Tempo di raddoppio della popolazione', 'anni', 'Population annual doubling time'],
  ['Births', 'Nascite', 'migliaia', 'Births'],
  ['Births1519', 'Nascite da madri di 15–19 anni', 'migliaia', 'Births by women aged 15 to 19'],
  ['CBR', 'Tasso di natalità', 'nati per 1000 abitanti', 'Crude birth rate'],
  ['TFR', 'Tasso di fecondità totale', 'figli per donna', 'Total fertility rate'],
  ['NRR', 'Tasso netto di riproduzione', 'figlie per donna', 'Net reproduction rate'],
  ['MAC', 'Età media della madre al parto', 'anni', 'Mean age at childbearing'],
  ['SRB', 'Rapporto tra i sessi alla nascita', 'maschi per 100 femmine', 'Sex ratio at birth'],
  ['Deaths', 'Decessi', 'migliaia', 'Total deaths'],
  ['DeathsMale', 'Decessi maschili', 'migliaia', 'Male deaths'],
  ['DeathsFemale', 'Decessi femminili', 'migliaia', 'Female deaths'],
  ['CDR', 'Tasso di mortalità', 'decessi per 1000 abitanti', 'Crude death rate'],
  ['LEx', 'Speranza di vita alla nascita', 'anni', 'Life expectancy at birth, both sexes'],
  ['LExMale', 'Speranza di vita alla nascita, uomini', 'anni', 'Male life expectancy at birth'],
  ['LExFemale', 'Speranza di vita alla nascita, donne', 'anni', 'Female life expectancy at birth'],
  ['LE15', 'Speranza di vita a 15 anni', 'anni', 'Life expectancy at age 15'],
  ['LE15Male', 'Speranza di vita a 15 anni, uomini', 'anni', 'Male life expectancy at age 15'],
  ['LE15Female', 'Speranza di vita a 15 anni, donne', 'anni', 'Female life expectancy at age 15'],
  ['LE65', 'Speranza di vita a 65 anni', 'anni', 'Life expectancy at age 65'],
  ['LE65Male', 'Speranza di vita a 65 anni, uomini', 'anni', 'Male life expectancy at age 65'],
  ['LE65Female', 'Speranza di vita a 65 anni, donne', 'anni', 'Female life expectancy at age 65'],
  ['LE80', 'Speranza di vita a 80 anni', 'anni', 'Life expectancy at age 80'],
  ['LE80Male', 'Speranza di vita a 80 anni, uomini', 'anni', 'Male life expectancy at age 80'],
  ['LE80Female', 'Speranza di vita a 80 anni, donne', 'anni', 'Female life expectancy at age 80'],
  ['InfantDeaths', 'Decessi nel primo anno di vita', 'migliaia', 'Infant deaths, under age 1'],
  ['IMR', 'Mortalità infantile', 'decessi per 1000 nati vivi', 'Infant mortality rate'],
  ['LBsurvivingAge1', 'Nati vivi che superano il primo anno', 'migliaia', 'Live births surviving to age 1'],
  ['Under5Deaths', 'Decessi sotto i 5 anni', 'migliaia', 'Deaths under age 5'],
  ['Q5', 'Mortalità sotto i 5 anni', 'decessi per 1000 nati vivi', 'Under-five mortality'],
  ['Q0040', 'Mortalità prima dei 40 anni', 'decessi per 1000 nati vivi', 'Mortality before age 40'],
  ['Q0040Male', 'Mortalità prima dei 40 anni, uomini', 'decessi per 1000 nati vivi', 'Male mortality before age 40'],
  ['Q0040Female', 'Mortalità prima dei 40 anni, donne', 'decessi per 1000 nati vivi', 'Female mortality before age 40'],
  ['Q0060', 'Mortalità prima dei 60 anni', 'decessi per 1000 nati vivi', 'Mortality before age 60'],
  ['Q0060Male', 'Mortalità prima dei 60 anni, uomini', 'decessi per 1000 nati vivi', 'Male mortality before age 60'],
  ['Q0060Female', 'Mortalità prima dei 60 anni, donne', 'decessi per 1000 nati vivi', 'Female mortality before age 60'],
  ['Q1550', 'Mortalità tra 15 e 50 anni', 'decessi per 1000 vivi a 15 anni', 'Mortality between age 15 and 50'],
  ['Q1550Male', 'Mortalità tra 15 e 50 anni, uomini', 'decessi per 1000 vivi a 15 anni', 'Male mortality between age 15 and 50'],
  ['Q1550Female', 'Mortalità tra 15 e 50 anni, donne', 'decessi per 1000 vivi a 15 anni', 'Female mortality between age 15 and 50'],
  ['Q1560', 'Mortalità tra 15 e 60 anni', 'decessi per 1000 vivi a 15 anni', 'Mortality between age 15 and 60'],
  ['Q1560Male', 'Mortalità tra 15 e 60 anni, uomini', 'decessi per 1000 vivi a 15 anni', 'Male mortality between age 15 and 60'],
  ['Q1560Female', 'Mortalità tra 15 e 60 anni, donne', 'decessi per 1000 vivi a 15 anni', 'Female mortality between age 15 and 60'],
  ['NetMigrations', 'Saldo migratorio netto', 'migliaia', 'Net number of migrants'],
  ['CNMR', 'Tasso migratorio netto', 'per 1000 abitanti', 'Net migration rate'],
];
/** Ultimo anno di stima: dal 2024 i valori sono proiezioni (variante media). */
export const WPP_LAST_ESTIMATE = 2023;

const URL = 'https://population.un.org/wpp/';
const col = (code: string) => COLS.find((c) => c[0] === code);

function meta(c: (typeof COLS)[number]): IndicatorMeta {
  return {
    code: c[0],
    provider: 'wpp',
    name: `${c[1]} (${c[2]})`,
    description: `${c[3]}. ONU, World Population Prospects 2024: stime 1950–${WPP_LAST_ESTIMATE} e proiezioni fino al 2100 (variante media).`,
    unit: c[2],
    topics: ['Popolazione e demografia', /migra/i.test(c[1]) ? 'Migrazioni' : 'Demografia'],
    keywords: ['proiezioni', 'WPP', c[3]],
    organization: 'ONU, Divisione della popolazione (UN DESA)',
    dataset: 'World Population Prospects 2024',
    datasetId: 'WPP2024',
    url: URL,
  };
}

export const wppProvider: DataProvider = {
  id: 'wpp',
  name: 'ONU — World Population Prospects 2024',
  shortName: 'ONU-WPP',
  datasetName: 'World Population Prospects 2024',
  homepage: URL,

  async getCatalog() {
    return COLS.map(meta);
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const c = col(code);
    if (!c) throw new Error(`Indicatore WPP ${code} sconosciuto.`);
    return {
      ...meta(c),
      periodicity: 'Annual',
      license: 'CC BY 3.0 IGO',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/igo/',
      limitations: `Dal ${WPP_LAST_ESTIMATE + 1} i valori sono proiezioni (variante media), non osservazioni. Le stime ONU possono differire dalle statistiche nazionali (per la Svizzera: UST).`,
      methodology: 'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024.',
      rawMetadata: { Variabile: c[0], Variante: 'Medium' },
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const f = await loadStatic<{ geo: CompactSeries }>(`wpp/${code}.json`);
    return { provider: 'wpp', code, observations: expand(f.geo), lastUpdated: '2024-07-11', projectionFrom: WPP_LAST_ESTIMATE + 1, retrievedAt: new Date().toISOString() };
  },
};
