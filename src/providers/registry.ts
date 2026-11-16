import type { DataProvider, ProviderId } from './types';
import { worldBankProvider } from './worldbank/provider';

/** Fonti attualmente collegate. Per aggiungerne una: implementare DataProvider e registrarla qui. */
export const providers: Record<ProviderId, DataProvider> = {
  worldbank: worldBankProvider,
};

export const activeProviders = Object.values(providers);

export function getProvider(id: ProviderId): DataProvider {
  return providers[id];
}

export interface SourceInfo {
  id: string;
  name: string;
  organization: string;
  scope: string;
  url: string;
  apiUrl?: string;
  status: 'attiva' | 'prevista' | 'da valutare';
  notes?: string;
}

/** Schede descrittive per la sezione Fonti. Lo stato riflette cosa è davvero collegato. */
export const sourceCatalog: SourceInfo[] = [
  {
    id: 'worldbank',
    name: 'World Bank Open Data — World Development Indicators',
    organization: 'Banca Mondiale',
    scope: 'Popolazione, economia, sviluppo, istruzione, salute, ambiente. Copertura mondiale, paesi e aggregati regionali, dal 1960.',
    url: 'https://data.worldbank.org/',
    apiUrl: 'https://datahelpdesk.worldbank.org/knowledgebase/articles/889392',
    status: 'attiva',
    notes: 'API pubblica senza chiave. Gli aggregati (Mondo, regioni, gruppi di reddito) sono calcolati dalla World Bank.',
  },
  {
    id: 'eurostat',
    name: 'Eurostat',
    organization: 'Ufficio statistico dell\'Unione europea',
    scope: 'Statistiche europee nazionali e regionali (NUTS), incluse Svizzera ed EFTA per molti temi.',
    url: 'https://ec.europa.eu/eurostat',
    status: 'prevista',
  },
  {
    id: 'bfs',
    name: 'Ufficio federale di statistica (UST/BFS)',
    organization: 'Confederazione Svizzera',
    scope: 'Svizzera, Cantoni e Comuni.',
    url: 'https://www.bfs.admin.ch/',
    apiUrl: 'https://www.pxweb.bfs.admin.ch/',
    status: 'prevista',
  },
  {
    id: 'unsd',
    name: 'United Nations Statistics Division (UNdata)',
    organization: 'Nazioni Unite',
    scope: 'Dati demografici, economici e sociali.',
    url: 'https://unstats.un.org/',
    status: 'prevista',
  },
  {
    id: 'sdg',
    name: 'UN SDG Global Database',
    organization: 'Nazioni Unite',
    scope: 'Indicatori degli Obiettivi di sviluppo sostenibile (Agenda 2030).',
    url: 'https://unstats.un.org/sdgs/dataportal',
    apiUrl: 'https://unstats.un.org/sdgapi/swagger/',
    status: 'prevista',
  },
  { id: 'oecd', name: 'OECD Data Explorer', organization: 'OCSE', scope: 'Economia, società, ambiente nei paesi OCSE.', url: 'https://data-explorer.oecd.org/', status: 'da valutare' },
  { id: 'owid', name: 'Our World in Data', organization: 'Global Change Data Lab / Università di Oxford', scope: 'Raccolte tematiche con serie storiche lunghe.', url: 'https://ourworldindata.org/', status: 'da valutare' },
  { id: 'fao', name: 'FAOSTAT', organization: 'FAO', scope: 'Agricoltura, alimentazione, uso del suolo.', url: 'https://www.fao.org/faostat/', status: 'da valutare' },
  { id: 'who', name: 'WHO Global Health Observatory', organization: 'Organizzazione mondiale della sanità', scope: 'Salute.', url: 'https://www.who.int/data/gho', status: 'da valutare' },
  { id: 'uis', name: 'UNESCO Institute for Statistics', organization: 'UNESCO', scope: 'Istruzione e alfabetizzazione.', url: 'https://uis.unesco.org/', status: 'da valutare' },
  { id: 'ilo', name: 'ILOSTAT', organization: 'Organizzazione internazionale del lavoro', scope: 'Lavoro e occupazione.', url: 'https://ilostat.ilo.org/', status: 'da valutare' },
  { id: 'unhcr', name: 'UNHCR Refugee Data Finder', organization: 'UNHCR', scope: 'Rifugiati e sfollati.', url: 'https://www.unhcr.org/refugee-statistics/', status: 'da valutare' },
  { id: 'cds', name: 'Copernicus Climate Data Store', organization: 'Copernicus / ECMWF', scope: 'Dati climatici (richiede registrazione).', url: 'https://cds.climate.copernicus.eu/', status: 'da valutare' },
  { id: 'meteoswiss', name: 'MeteoSvizzera', organization: 'Confederazione Svizzera', scope: 'Clima e meteorologia in Svizzera.', url: 'https://www.meteosvizzera.admin.ch/', status: 'da valutare' },
  { id: 'ustat', name: 'Ufficio di statistica del Cantone Ticino (USTAT)', organization: 'Cantone Ticino', scope: 'Dati cantonali, regionali e comunali.', url: 'https://www4.ti.ch/dfe/dr/ustat/', status: 'da valutare' },
  { id: 'geoadmin', name: 'geo.admin.ch', organization: 'Confederazione Svizzera (swisstopo)', scope: 'Geodati federali, confini amministrativi.', url: 'https://www.geo.admin.ch/', status: 'da valutare' },
  { id: 'osm', name: 'OpenStreetMap', organization: 'OpenStreetMap Foundation', scope: 'Dati geografici collaborativi.', url: 'https://www.openstreetmap.org/', status: 'da valutare' },
];
