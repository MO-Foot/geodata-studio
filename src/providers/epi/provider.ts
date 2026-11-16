import type { DataProvider, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';

/**
 * Environmental Performance Index (Yale / Columbia), edizione 2026.
 * Nessuna API: i file ufficiali (epi.yale.edu/downloads) sono convertiti con scripts/build_epi.py
 * in public/data/epi-2026.json. Licenza CC BY-NC-SA 4.0.
 */

interface Component {
  tla: string;
  type: 'EPI' | 'PolicyObjective' | 'IssueCategory' | 'Indicator';
  name: string;
  parent: string | null;
  weightEpi: number | null;
  weightLevel: number | null;
  description: string | null;
  rawUnits: string | null;
  recentYear: string | null;
  baselineYear: string | null;
}
interface EpiFile {
  edition: number;
  sourceFile: string;
  countries: Record<string, string>;
  components: Component[];
  /** tla → iso → [punteggio, variazione decennale, posizione] */
  values: Record<string, Record<string, [number | null, number | null, number | null]>>;
  world: Record<string, number>;
}

const EDITION = 2026;
const HOME = 'https://epi.yale.edu/';
const RELEASED = '2026-07-09';
/** Data di download dei file ufficiali usati per generare public/data/epi-2026.json. */
const DOWNLOADED = '2026-11-16';
const LICENSE = 'CC BY-NC-SA 4.0';
const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const CITATION =
  'Wendling, Z. A., Emerson, J. W., Esty, D. C., de Sherbinin, A., Block, S., et al. (2026). 2026 Environmental Performance Index. New Haven, CT: Yale Center for Environmental Law & Policy.';

/** Traduzioni italiane dei nomi ufficiali (il nome originale resta nella descrizione). */
const IT: Record<string, string> = {
  EPI: 'Indice di performance ambientale (EPI)',
  ECO: 'Vitalità degli ecosistemi', HLT: 'Salute ambientale', PCC: 'Cambiamento climatico',
  FOR: 'Foreste', GRS: 'Praterie', FSH: 'Pesca', APO: 'Inquinamento atmosferico', AGR: 'Agricoltura',
  WRS: 'Risorse idriche', BDH: 'Biodiversità e habitat', WMG: 'Gestione dei rifiuti', HMT: 'Metalli pesanti',
  H2O: 'Servizi igienici e acqua potabile', AIR: 'Qualità dell\'aria', CCH: 'Mitigazione del cambiamento climatico',
  TCL: 'Perdita di copertura arborea', KFL: 'Perdita di copertura arborea nelle aree chiave per la biodiversità (KBA)',
  GEL: 'Conversione delle praterie', KGL: 'Conversione delle praterie nelle aree chiave per la biodiversità (KBA)',
  FCD: 'Pescato scartato', BTO: 'Pesca a strascico negli oceani', BTZ: 'Pesca a strascico nelle acque nazionali',
  RMS: 'Indice trofico marino regionale', NXA: 'Tendenza delle emissioni di ossidi di azoto (NOx)',
  SDA: 'Tendenza delle emissioni di anidride solforosa (SO2)', SNM: 'Gestione sostenibile dell\'azoto',
  PSU: 'Eccesso di fosforo', RCY: 'Resa relativa delle colture', PRS: 'Rischio di inquinamento da pesticidi',
  WWT: 'Trattamento delle acque reflue', BER: 'Resilienza bioclimatica degli ecosistemi',
  BHI: 'Indice dell\'habitat per la biodiversità', RLI: 'Indice della Lista Rossa', SHI: 'Indice dell\'habitat delle specie',
  SPI: 'Indice di protezione delle specie', PAR: 'Rappresentatività delle aree protette', PAC: 'Connessione delle aree protette',
  TKP: 'Protezione delle aree chiave per la biodiversità terrestri', TBN: 'Protezione dei biomi terrestri',
  MPE: 'Efficacia della protezione marina', MKP: 'Protezione delle aree chiave per la biodiversità marine',
  MHP: 'Protezione degli habitat marini', SMW: 'Rifiuti solidi gestiti in modo sostenibile', PBD: 'Esposizione al piombo',
  USD: 'Servizi igienici non sicuri', UWD: 'Acqua potabile non sicura', VOE: 'Esposizione ai composti organici volatili',
  SOE: 'Esposizione all\'anidride solforosa (SO2)', COE: 'Esposizione al monossido di carbonio',
  NOD: 'Esposizione al biossido di azoto (NO2)', OZD: 'Esposizione all\'ozono', HFD: 'Combustibili solidi domestici',
  PMD: 'Polveri sottili (PM2.5) nell\'aria', CDA: 'Tendenza delle emissioni di CO2', CHA: 'Tendenza delle emissioni di metano',
  NDA: 'Tendenza delle emissioni di protossido di azoto (N2O)', FGA: 'Tendenza delle emissioni di gas fluorurati',
  BCA: 'Tendenza delle emissioni di carbonio nero', GTP: 'Gas serra: tendenza rispetto alle emissioni pro capite',
  GTI: 'Gas serra: tendenza rispetto all\'intensità sul PIL', GHO: 'Emissioni di gas serra previste nel 2050',
  LUF: 'Flusso di carbonio da cambiamento d\'uso del suolo',
};
const LEVEL: Record<Component['type'], string> = {
  EPI: 'indice complessivo', PolicyObjective: 'obiettivo', IssueCategory: 'categoria', Indicator: 'indicatore',
};

let filePromise: Promise<EpiFile> | null = null;
function load(): Promise<EpiFile> {
  filePromise ??= fetch(`${import.meta.env.BASE_URL}data/epi-2026.json`)
    .then((r) => {
      if (!r.ok) throw new Error('Dati EPI non disponibili.');
      return r.json() as Promise<EpiFile>;
    })
    .catch((e) => {
      filePromise = null;
      throw e;
    });
  return filePromise;
}

type Kind = 'score' | 'chg' | 'rank';
function parseCode(code: string): { tla: string; kind: Kind } | null {
  const m = code.match(/^EPI2026\.([A-Z0-9]{3})(?:\.(CHG|RANK))?$/);
  if (!m) return null;
  return { tla: m[1], kind: m[2] === 'CHG' ? 'chg' : m[2] === 'RANK' ? 'rank' : 'score' };
}

function nameOf(c: Component, comps: Component[]): string {
  const it = IT[c.tla] ?? c.name;
  if (c.type === 'EPI') return `${it} 2026 — punteggio`;
  const parent = comps.find((p) => p.tla === c.parent);
  const ctx = c.type === 'Indicator' && parent ? ` (${IT[parent.tla] ?? parent.name})` : '';
  return `EPI 2026 — ${it}${ctx}`;
}

function metaFor(c: Component, comps: Component[], kind: Kind): IndicatorMeta {
  const base = nameOf(c, comps);
  const level = LEVEL[c.type];
  const desc =
    `Environmental Performance Index 2026, ${level} «${c.name}»` +
    (c.description && c.description !== c.name ? `: ${c.description}.` : '.') +
    (c.weightEpi != null ? ` Peso nell'indice complessivo: ${(c.weightEpi * 100).toLocaleString('it-CH', { maximumFractionDigits: 2 })}%.` : '');
  const code = `EPI2026.${c.tla}${kind === 'chg' ? '.CHG' : kind === 'rank' ? '.RANK' : ''}`;
  return {
    code,
    provider: 'epi',
    name: kind === 'chg' ? `${base} (variazione su 10 anni)` : kind === 'rank' ? `${base} (posizione in classifica)` : base,
    description:
      kind === 'chg'
        ? `Differenza tra il punteggio con i dati più recenti e quello con dati di circa 10 anni prima. ${desc}`
        : kind === 'rank'
          ? `Posizione tra i 177 paesi valutati (1 = migliore). ${desc}`
          : `Punteggio da 0 a 100: 100 = obiettivo ambientale raggiunto. ${desc}`,
    unit: kind === 'chg' ? 'punti (variazione del punteggio)' : kind === 'rank' ? 'posizione (1 = migliore)' : 'punteggio 0–100 (100 = migliore)',
    topics: ['Ambiente', 'Sostenibilità', c.type === 'Indicator' ? 'Indicatori EPI' : 'Indici sintetici EPI'],
    organization: 'Yale Center for Environmental Law & Policy; CIESIN, Columbia University',
    dataset: 'Environmental Performance Index 2026',
    url: HOME,
  };
}

/** Punteggio per tutti i 63 componenti; variazione decennale per indice, obiettivi e categorie; classifica per l'indice. */
function definitions(f: EpiFile): { comp: Component; kind: Kind }[] {
  const out: { comp: Component; kind: Kind }[] = [];
  for (const c of f.components) {
    out.push({ comp: c, kind: 'score' });
    if (c.type !== 'Indicator') out.push({ comp: c, kind: 'chg' });
    if (c.type === 'EPI') out.push({ comp: c, kind: 'rank' });
  }
  return out;
}

export const epiProvider: DataProvider = {
  id: 'epi',
  name: 'Yale University e Columbia University',
  shortName: 'EPI',
  datasetName: 'Environmental Performance Index 2026',
  homepage: HOME,

  async getCatalog() {
    const f = await load();
    return definitions(f).map((d) => metaFor(d.comp, f.components, d.kind));
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const f = await load();
    const p = parseCode(code);
    const c = p && f.components.find((x) => x.tla === p.tla);
    if (!p || !c) throw new Error(`Indicatore EPI ${code} sconosciuto.`);
    const years = c.recentYear
      ? ` Dati più recenti usati per questo indicatore: ${c.recentYear}${c.baselineYear && c.baselineYear !== c.recentYear ? `; confronto decennale con ${c.baselineYear}` : ''}.`
      : '';
    return {
      ...metaFor(c, f.components, p.kind),
      periodicity: 'Biennale (edizione 2026, pubblicata il 9 luglio 2026)',
      license: LICENSE,
      licenseUrl: LICENSE_URL,
      longDefinition: undefined,
      limitations:
        'I punteggi misurano la distanza da obiettivi fissati dagli autori (0 = peggiore, 100 = obiettivo raggiunto), non quantità fisiche. ' +
        'Ogni indicatore usa l\'anno di dati più recente disponibile, diverso da un indicatore all\'altro: l\'edizione 2026 non descrive l\'anno 2026.' +
        years +
        ' Gli autori ricalcolano le edizioni precedenti a ogni revisione del metodo: non confrontare con punteggi di altre edizioni pubblicati altrove. ' +
        (c.rawUnits ? `Dato di partenza: ${c.rawUnits}. ` : '') +
        'Per alcuni paesi certi indicatori non sono pertinenti (es. indicatori marini per paesi senza sbocco sul mare) e il dato manca. ' +
        'Il valore mondiale non è la media dei paesi: è calcolato dagli autori aggregando i dati di base.',
      methodology: `Citazione: ${CITATION} File di origine: ${f.sourceFile}.`,
      rawMetadata: {},
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const f = await load();
    const p = parseCode(code);
    if (!p || !f.values[p.tla]) throw new Error(`Indicatore EPI ${code} sconosciuto.`);
    const pos = p.kind === 'score' ? 0 : p.kind === 'chg' ? 1 : 2;
    const observations: Observation[] = Object.entries(f.values[p.tla]).map(([iso, v]) => ({
      geo: iso,
      geoNameSource: f.countries[iso] ?? iso,
      year: EDITION,
      value: v[pos],
    }));
    if (p.kind === 'score' && f.world[p.tla] != null)
      observations.push({ geo: 'WLD', geoNameSource: 'World', year: EDITION, value: f.world[p.tla] });
    return { provider: 'epi', code, observations, lastUpdated: RELEASED, retrievedAt: DOWNLOADED };
  },
};
