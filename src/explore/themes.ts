import type { IndicatorMeta, ProviderId } from '../providers/types';
import { GOALS_IT } from '../providers/sdg/parse';
import { search, type IndexedIndicator } from '../search/searchEngine';

/**
 * Mattonelle di Esplora dati. Gli indicatori «di base» sono riferimenti a codici reali delle fonti:
 * se un codice non è presente nel catalogo caricato non viene mostrato (nessun indicatore inventato).
 */
export type TileGroup = 'temi' | 'agenda' | 'scala';

export interface Tile {
  id: string;
  group: TileGroup;
  label: string;
  hint: string;
  /** «provider:codice» oppure codice World Bank. */
  featured: string[];
  /** Ricerche (con il motore e il dizionario dell'app) che definiscono tutti gli indicatori del tema. */
  queries?: string[];
  /** In alternativa: filtro diretto sul catalogo. */
  filter?: (m: IndicatorMeta) => boolean;
  /** Numero dell'obiettivo (solo Agenda 2030), per il colore ufficiale. */
  goal?: number;
}

export const THEME_TILES: Tile[] = [
  { id: 'lingue', group: 'temi', label: 'Lingue', hint: 'Lingue in Svizzera, lingue straniere in Europa',
    featured: ['ustlingue:REGIONI', 'ustlingue:L0~pct', 'ustlingue:L1~pct', 'ustlingue:L2~pct', 'ustlingue:L3~pct', 'ustlingue:L4~pct', 'eurostat:ES.LANG0', 'eurostat:ES.LANG3', 'eurostat:ES.LANG.ENG', 'eurostat:ES.LANGAVG2'],
    filter: (m) => m.topics.includes('Lingue') },
  { id: 'popolazione', group: 'temi', label: 'Popolazione e demografia', hint: 'Abitanti, crescita, fecondità, età',
    featured: ['SP.POP.TOTL', 'SP.POP.GROW', 'EN.POP.DNST', 'SP.DYN.TFRT.IN', 'SP.DYN.LE00.IN', 'SP.POP.65UP.TO.ZS', 'SP.POP.0014.TO.ZS', 'SP.DYN.CBRT.IN', 'SP.DYN.CDRT.IN', 'eurostat:ES.DENS', 'bfs:BFS.POP', 'bfs:BFS.Y65', 'wpp:TPopulation1July', 'wpp:TFR', 'wpp:MedianAgePop', 'wpp:LEx'],
    queries: ['popolazione', 'natalità', 'mortalità', 'fecondità', 'età'] },
  { id: 'migrazioni', group: 'temi', label: 'Migrazioni e urbanizzazione', hint: 'Migranti, rifugiati, città',
    featured: ['SM.POP.NETM', 'SM.POP.TOTL.ZS', 'SM.POP.REFG', 'SP.URB.TOTL.IN.ZS', 'SP.URB.GROW', 'EN.URB.LCTY.UR.ZS', 'EN.POP.SLUM.UR.ZS', 'eurostat:ES.MIGRT', 'eurostat:ES.FORBORN', 'bfs:BFS.FOREIGN', 'bfs:BFS.BORNABROAD', 'wpp:NetMigrations', 'wpp:CNMR'],
    queries: ['migrazione', 'rifugiati', 'popolazione urbana', 'città', 'stranieri'] },
  { id: 'economia', group: 'temi', label: 'Economia e sviluppo', hint: 'PIL, crescita, inflazione, lavoro',
    featured: ['NY.GDP.MKTP.CD', 'NY.GDP.PCAP.CD', 'NY.GDP.PCAP.PP.CD', 'NY.GNP.PCAP.CD', 'NY.GDP.MKTP.KD.ZG', 'SL.GDP.PCAP.EM.KD', 'FP.CPI.TOTL.ZG', 'SL.UEM.TOTL.ZS', 'eurostat:ES.GDPPPS', 'eurostat:ES.UNEMP', 'oecd:WAGES', 'oecd:LFS', 'oecd:GDP_PC'],
    queries: ['PIL', 'reddito', 'crescita economica', 'inflazione', 'disoccupazione', 'occupazione'] },
  { id: 'settori', group: 'temi', label: 'Agricoltura, industria e servizi', hint: 'Settori economici, occupati, rese',
    featured: ['NV.AGR.TOTL.ZS', 'NV.IND.TOTL.ZS', 'NV.SRV.TOTL.ZS', 'SL.AGR.EMPL.ZS', 'SL.IND.EMPL.ZS', 'SL.SRV.EMPL.ZS', 'AG.LND.AGRI.ZS', 'AG.YLD.CREL.KG', 'eurostat:ES.EMPAGR', 'eurostat:ES.EMPSER', 'bfs:BFS.JOBS1', 'bfs:BFS.JOBS3', 'fao:QCL~5510', 'fao:QCL~5412', 'fao:QCL~5312', 'fao:QCL~5111', 'fao:RL~~6610'],
    queries: ['agricoltura', 'industria', 'servizi', 'manifattura', 'settore'] },
  { id: 'commercio', group: 'temi', label: 'Commercio internazionale', hint: 'Esportazioni, importazioni, investimenti',
    featured: ['NE.TRD.GNFS.ZS', 'NE.EXP.GNFS.ZS', 'NE.IMP.GNFS.ZS', 'TX.VAL.MRCH.CD.WT', 'TM.VAL.MRCH.CD.WT', 'BX.KLT.DINV.WD.GD.ZS', 'TX.VAL.TECH.MF.ZS', 'BX.TRF.PWKR.DT.GD.ZS', 'fao:TCL~5922', 'fao:TCL~5622'],
    queries: ['commercio', 'esportazioni', 'importazioni', 'investimenti esteri', 'rimesse'] },
  { id: 'energia', group: 'temi', label: 'Energia e risorse naturali', hint: 'Consumi, rinnovabili, elettricità, acqua',
    featured: ['EG.USE.PCAP.KG.OE', 'EG.FEC.RNEW.ZS', 'EG.ELC.ACCS.ZS', 'EG.ELC.RNEW.ZS', 'EG.IMP.CONS.ZS', 'NY.GDP.TOTL.RT.ZS', 'ER.H2O.INTR.PC', 'sdg:EG_ACS_ELEC'],
    queries: ['energia', 'elettricità', 'rinnovabili', 'petrolio', 'risorse naturali', 'acqua dolce'] },
  { id: 'clima', group: 'temi', label: 'Clima e ambiente', hint: 'Emissioni, foreste, inquinamento, EPI',
    featured: ['EN.GHG.CO2.PC.CE.AR5', 'EN.ATM.CO2E.PC', 'EN.GHG.ALL.MT.CE.AR5', 'AG.LND.FRST.ZS', 'EN.ATM.PM25.MC.M3', 'ER.PTD.TOTL.ZS', 'epi:EPI2026.EPI', 'eurostat:ES.LCWOOD', 'fao:RL~~6714', 'oecd:GHG', 'oecd:MUNW'],
    queries: ['emissioni', 'CO2', 'clima', 'foreste', 'inquinamento', 'aree protette', 'ambiente'] },
  { id: 'istruzione', group: 'temi', label: 'Istruzione e alfabetizzazione', hint: 'Scolarizzazione, alfabetizzazione, PISA',
    featured: ['SE.ADT.LITR.ZS', 'SE.ADT.1524.LT.ZS', 'SE.PRM.ENRR', 'SE.SEC.ENRR', 'SE.TER.ENRR', 'SE.PRM.CMPT.ZS', 'SE.XPD.TOTL.GD.ZS', 'LO.PISA.MAT', 'LO.PISA.REA', 'LO.PISA.SCI', 'oecd:EAG_CLASS', 'oecd:EAG_STR', 'oecd:EAG_FIN_GDP', 'oecd:EAG_SAL', 'oecd:EAG_ATTAIN', 'oecd:EAG_NEET'],
    queries: ['alfabetizzazione', 'scuola', 'istruzione', 'PISA'] },
  { id: 'salute', group: 'temi', label: 'Salute e qualità della vita', hint: 'Speranza di vita, mortalità, servizi',
    featured: ['SP.DYN.LE00.IN', 'SH.DYN.MORT', 'SP.DYN.IMRT.IN', 'SH.STA.MMRT', 'SH.XPD.CHEX.PC.CD', 'SH.MED.PHYS.ZS', 'SH.H2O.BASW.ZS', 'SH.STA.BASS.ZS', 'SN.ITK.DEFC.ZS', 'fao:FS~~210041', 'fao:FS~~210091', 'fao:FS~~21042', 'fao:FS~~21025'],
    queries: ['salute', 'speranza di vita', 'mortalità infantile', 'denutrizione', 'medici', 'acqua potabile'] },
  { id: 'disuguaglianze', group: 'temi', label: 'Disuguaglianze economiche e sociali', hint: 'Povertà, Gini, genere, diritti',
    featured: ['SI.POV.GINI', 'SI.POV.DDAY', 'SI.DST.10TH.10', 'SI.DST.FRST.20', 'SG.GEN.PARL.ZS', 'SL.TLF.CACT.FE.ZS', 'rsf:RSF.SCORE', 'VA.EST', 'oecd:IDD', 'oecd:WAGE_GAP'],
    queries: ['povertà', 'disuguaglianza', 'Gini', 'donne', 'genere', 'libertà di stampa'] },
  { id: 'territorio', group: 'temi', label: 'Territorio e organizzazione dello spazio', hint: 'Superficie, uso del suolo, densità',
    featured: ['AG.LND.TOTL.K2', 'AG.SRF.TOTL.K2', 'EN.POP.DNST', 'AG.LND.ARBL.ZS', 'AG.LND.AGRI.ZS', 'eurostat:ES.AREA', 'eurostat:ES.LCART', 'bfs:BFS.AREA', 'bfs:BFS.DENS', 'fao:RL~~6620', 'fao:RL~~6646', 'fao:RL~~6655'],
    queries: ['superficie', 'suolo', 'densità', 'terra arabile'] },
  { id: 'trasporti', group: 'temi', label: 'Trasporti e mobilità', hint: 'Aerei, ferrovie, porti, comunicazioni',
    featured: ['IS.AIR.PSGR', 'IS.AIR.GOOD.MT.K1', 'IS.RRS.TOTL.KM', 'IS.SHP.GOOD.TU', 'IT.NET.USER.ZS', 'IT.CEL.SETS.P2'],
    queries: ['trasporti', 'ferrovie', 'aereo', 'porti', 'strade', 'internet'] },
  { id: 'sostenibile', group: 'temi', label: 'Sviluppo sostenibile', hint: 'Indicatori trasversali e Agenda 2030',
    featured: ['SI.POV.DDAY', 'EG.FEC.RNEW.ZS', 'epi:EPI2026.EPI', 'NY.ADJ.SVNG.GN.ZS', 'sdg:EG_ACS_ELEC', 'SH.H2O.SMDW.ZS', 'AG.LND.FRST.ZS'],
    queries: ['sostenibile', 'rinnovabili', 'povertà', 'aree protette'] },
];

export const AGENDA_TILES: Tile[] = Object.entries(GOALS_IT).map(([n, label]) => ({
  id: `sdg${n}`,
  group: 'agenda' as TileGroup,
  label: `${n}. ${label}`,
  hint: '',
  goal: Number(n),
  featured: [],
  filter: (m: IndicatorMeta) => m.provider === 'sdg' && m.topics.some((t) => t.startsWith(`SDG ${n} —`)),
}));

const levels = (m: IndicatorMeta) => m.levels ?? ['paesi'];
export const SCALE_TILES: Tile[] = [
  { id: 'mondo', group: 'scala', label: 'Mondo', hint: 'Indicatori per paese: World Bank, ONU, EPI, RSF', featured: [],
    filter: (m) => levels(m).includes('paesi') },
  { id: 'europa', group: 'scala', label: 'Europa', hint: 'Regioni NUTS (Eurostat) e regioni OCSE', featured: ['oecd:REG_DENS', 'oecd:REG_GDP', 'oecd:REG_LAB', 'oecd:REG_EDU', 'oecd:REG_GHG'],
    filter: (m) => levels(m).some((l) => l.startsWith('nuts')) },
  { id: 'svizzera', group: 'scala', label: 'Svizzera', hint: 'Cantoni e Comuni (UST)', featured: ['ustlingue:REGIONI', 'ustlingue:L2~pct'],
    filter: (m) => levels(m).includes('cantoni') || levels(m).includes('comuni') },
  { id: 'ticino', group: 'scala', label: 'Ticino', hint: 'Tabelle USTAT: regioni, comprensori e Comuni',
    featured: ['ustat:T_010202_030~stranieri~pct', 'ustat:T_010202_020~65_e_più~pct', 'ustat:T_010202_040~totale~n', 'ustat:STATPOP_01', 'ustat:SCEN_01', 'ustat:STATENT_02', 'ustat:SEA_A_02', 'ustat:RSS_01', 'ustat:SDL_01', 'ustat:UDSC_02', 'ustat:POL_01'],
    filter: (m) => m.provider === 'ustat' || levels(m).includes('comuni') },
];

export const ALL_TILES = [...THEME_TILES, ...AGENDA_TILES, ...SCALE_TILES];

/** Colori ufficiali dei 17 obiettivi ONU. */
export const SDG_COLORS = ['#E5243B', '#DDA63A', '#4C9F38', '#C5192D', '#FF3A21', '#26BDE2', '#FCC30B', '#A21942', '#FD6925', '#DD1367', '#FD9D24', '#BF8B2E', '#3F7E44', '#0A97D9', '#56C02B', '#00689D', '#19486A'];

const refKey = (r: string) => (r.includes(':') ? r : `worldbank:${r}`);
export const metaKey = (m: IndicatorMeta) => `${m.provider}:${m.code}`;

export interface TileContent {
  featured: IndicatorMeta[];
  others: IndicatorMeta[];
  total: number;
}

/** Cache dei contenuti delle mattonelle: la ricerca su tutto il catalogo è costosa, si calcola una volta sola. */
const contentCache = new WeakMap<IndicatorMeta[], Map<string, TileContent>>();

export function tileContent(tile: Tile, catalog: IndicatorMeta[], index: IndexedIndicator[]): TileContent {
  let byTile = contentCache.get(catalog);
  if (!byTile) contentCache.set(catalog, (byTile = new Map()));
  const hit = byTile.get(tile.id);
  if (hit) return hit;
  const c = computeTileContent(tile, catalog, index);
  byTile.set(tile.id, c);
  return c;
}

function computeTileContent(tile: Tile, catalog: IndicatorMeta[], index: IndexedIndicator[]): TileContent {
  const byKey = new Map(catalog.map((m) => [metaKey(m), m]));
  const featured = tile.featured.map((r) => byKey.get(refKey(r))).filter((m): m is IndicatorMeta => !!m);
  const seen = new Set(featured.map(metaKey));
  const others: IndicatorMeta[] = [];
  const add = (m: IndicatorMeta) => { const k = metaKey(m); if (!seen.has(k)) { seen.add(k); others.push(m); } };
  if (tile.filter) catalog.filter(tile.filter).forEach(add);
  for (const q of tile.queries ?? []) search(index, q, 150).forEach((h) => add(h.meta));
  return { featured, others, total: featured.length + others.length };
}

export const PROVIDER_ORDER: ProviderId[] = ['worldbank', 'sdg', 'wpp', 'undata', 'oecd', 'fao', 'eurostat', 'bfs', 'ustlingue', 'ustat', 'epi', 'rsf'];
