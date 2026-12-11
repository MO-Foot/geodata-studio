import type { DataProvider, ProviderId } from './types';
import { epiProvider } from './epi/provider';
import { bfsProvider } from './bfs/provider';
import { sdgProvider } from './sdg/provider';
import { ustatProvider } from './ustat/provider';
import { faoProvider } from './fao/provider';
import { wppProvider } from './wpp/provider';
import { undataProvider } from './undata/provider';
import { oecdProvider } from './oecd/provider';
import { ustLingueProvider } from './ustlingue/provider';
import { eurostatProvider } from './eurostat/provider';
import { rsfProvider } from './rsf/provider';
import { worldBankProvider } from './worldbank/provider';

/** Fonti attualmente collegate. Per aggiungerne una: implementare DataProvider e registrarla qui. */
export const providers: Record<ProviderId, DataProvider> = {
  worldbank: worldBankProvider,
  rsf: rsfProvider,
  epi: epiProvider,
  eurostat: eurostatProvider,
  bfs: bfsProvider,
  sdg: sdgProvider,
  ustat: ustatProvider,
  fao: faoProvider,
  wpp: wppProvider,
  undata: undataProvider,
  oecd: oecdProvider,
  ustlingue: ustLingueProvider,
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
  /** Fonte senza API: i file vengono importati dall'utente. */
  importer?: 'rsf';
  notes?: string;
}

/** Schede descrittive per la sezione Fonti. Lo stato riflette cosa è davvero collegato. */
export const sourceCatalog: SourceInfo[] = [
  {
    id: 'worldbank',
    name: 'World Bank Open Data',
    organization: 'Banca Mondiale',
    scope: 'Cataloghi collegati: World Development Indicators (popolazione, economia, sviluppo, salute, ambiente), Education Statistics (istruzione, incl. PISA fino al 2018) e Worldwide Governance Indicators (qualità delle istituzioni). Copertura mondiale, dal 1960.',
    url: 'https://data.worldbank.org/',
    apiUrl: 'https://datahelpdesk.worldbank.org/knowledgebase/articles/889392',
    status: 'attiva',
    notes: 'API pubblica senza chiave. Gli aggregati (Mondo, regioni, gruppi di reddito) sono calcolati dalla World Bank.',
  },
  {
    id: 'rsf',
    name: 'Indice mondiale della libertà di stampa (RSF)',
    organization: 'Reporters sans frontières',
    scope: '180 paesi e territori, pubblicato ogni anno dal 2002. Punteggio 0–100 e cinque indicatori parziali.',
    url: 'https://rsf.org/en/index',
    status: 'attiva',
    importer: 'rsf',
    notes: 'Nessuna API: scarica il file dell\'anno dal pulsante «Download this index» e importalo qui. Le condizioni d\'uso di RSF vietano il riutilizzo dei dati senza autorizzazione: per uso personale in classe; chiedere a RSF prima di ripubblicarli.',
  },
  {
    id: 'epi',
    name: 'Environmental Performance Index (EPI)',
    organization: 'Yale University e Columbia University',
    scope: 'Erede dell\'Environmental Sustainability Index (2000–2005). Edizione 2026: 177 paesi; indice complessivo, 3 obiettivi, 12 categorie e 47 indicatori. Biennale.',
    url: 'https://epi.yale.edu/',
    status: 'attiva',
    notes: 'Dati dai file ufficiali di epi.yale.edu/downloads, inclusi nell\'app. Licenza CC BY-NC-SA 4.0: citare la fonte, uso non commerciale. Prossima edizione prevista nel 2028.',
  },
  {
    id: 'eurostat',
    name: 'Eurostat',
    organization: 'Ufficio statistico dell\'Unione europea',
    scope: 'Statistiche europee nazionali e regionali (NUTS), incluse Svizzera ed EFTA per molti temi.',
    url: 'https://ec.europa.eu/eurostat',
    status: 'attiva',
    notes: 'Collegata una raccolta di indicatori regionali (NUTS 0–3) su popolazione, età e migrazioni, economia e lavoro, territorio; per Paese anche le lingue straniere (conoscenza degli adulti, lingue studiate a scuola). Confini: GISCO, © EuroGeographics.',
  },
  {
    id: 'bfs',
    name: 'Ufficio federale di statistica (UST/BFS)',
    organization: 'Confederazione Svizzera',
    scope: 'Svizzera, Cantoni e Comuni.',
    url: 'https://www.bfs.admin.ch/',
    apiUrl: 'https://www.pxweb.bfs.admin.ch/',
    status: 'attiva',
    notes: 'Collegati indicatori per Cantoni e Comuni: popolazione, densità, superficie, stranieri, nati all\'estero, classi d\'età, impieghi per settore. Lingue: lingue principali per Cantone dal 2010 (rilevazione strutturale) e regioni linguistiche dei Comuni (2020). Confini: UST GEOSTAT 2026.',
  },
  {
    id: 'unsd',
    name: 'United Nations Statistics Division (UNdata)',
    organization: 'Nazioni Unite',
    scope: 'Dati demografici, economici e sociali.',
    url: 'https://data.un.org/',
    status: 'attiva',
    notes: 'Tabelle dello Statistical Yearbook (circa 140 serie): popolazione, migranti e rifugiati, PIL, istruzione, lavoro, energia, criminalità, salute, ricerca, ambiente, Internet, turismo, aiuto allo sviluppo. Solo alcuni anni di riferimento per serie. Dati preparati in anticipo dai file CSV ufficiali.',
  },
  {
    id: 'wpp',
    name: 'World Population Prospects 2024',
    organization: 'ONU, Divisione della popolazione',
    scope: 'Popolazione, natalità, fecondità, mortalità, speranza di vita, migrazioni: stime dal 1950 e proiezioni fino al 2100.',
    url: 'https://population.un.org/wpp/',
    status: 'attiva',
    notes: '54 indicatori per 237 Paesi e territori. Dal 2024 i valori sono proiezioni (variante media). Dati preparati in anticipo dal file ufficiale CSV.',
  },
  {
    id: 'sdg',
    name: 'UN SDG Global Database',
    organization: 'Nazioni Unite',
    scope: 'Indicatori degli Obiettivi di sviluppo sostenibile (Agenda 2030).',
    url: 'https://unstats.un.org/sdgs/dataportal',
    apiUrl: 'https://unstats.un.org/sdgapi/swagger/',
    status: 'attiva',
    notes: 'Tutte le serie della banca dati ONU, per paese. Se una serie è suddivisa per sesso, età o area, l\'app mostra una sola combinazione (di preferenza i totali) e lo dichiara nella scheda.',
  },
  { id: 'oecd', name: 'OECD Data Explorer', organization: 'OCSE', scope: 'Istruzione (Education at a Glance), ambiente, economia e società nei Paesi OCSE; statistiche regionali (in Svizzera grandi regioni e Cantoni).', url: 'https://data-explorer.oecd.org/', apiUrl: 'https://sdmx.oecd.org/public/rest/', status: 'attiva', notes: '28 tabelle scelte, lette direttamente dall’API SDMX dell’OCSE con le categorie da scegliere. I risultati PISA non sono nell’API OCSE: restano quelli della World Bank (fino al 2018). L’OCSE limita le richieste a circa 20 al minuto; i dati restano in memoria 7 giorni.' },
  { id: 'owid', name: 'Our World in Data', organization: 'Global Change Data Lab / Università di Oxford', scope: 'Raccolte tematiche con serie storiche lunghe.', url: 'https://ourworldindata.org/', status: 'da valutare' },
  { id: 'fao', name: 'FAOSTAT', organization: 'FAO', scope: 'Agricoltura, alimentazione, uso del suolo.', url: 'https://www.fao.org/faostat/', status: 'attiva', notes: 'Produzione agricola (260 prodotti, dal 1961), uso del suolo e foreste, sicurezza alimentare e nutrizione, commercio agricolo (150 prodotti principali). Nomi tradotti in italiano. Dati preparati in anticipo dai pacchetti completi FAOSTAT (l’API richiede un token): si aggiornano rilanciando la preparazione dei dati.' },
  { id: 'who', name: 'WHO Global Health Observatory', organization: 'Organizzazione mondiale della sanità', scope: 'Salute.', url: 'https://www.who.int/data/gho', status: 'da valutare' },
  { id: 'uis', name: 'UNESCO Institute for Statistics', organization: 'UNESCO', scope: 'Istruzione e alfabetizzazione.', url: 'https://uis.unesco.org/', status: 'da valutare' },
  { id: 'ilo', name: 'ILOSTAT', organization: 'Organizzazione internazionale del lavoro', scope: 'Lavoro e occupazione.', url: 'https://ilostat.ilo.org/', status: 'da valutare' },
  { id: 'unhcr', name: 'UNHCR Refugee Data Finder', organization: 'UNHCR', scope: 'Rifugiati e sfollati.', url: 'https://www.unhcr.org/refugee-statistics/', status: 'da valutare' },
  { id: 'cds', name: 'Copernicus Climate Data Store', organization: 'Copernicus / ECMWF', scope: 'Dati climatici (richiede registrazione).', url: 'https://cds.climate.copernicus.eu/', status: 'da valutare' },
  { id: 'meteoswiss', name: 'MeteoSvizzera', organization: 'Confederazione Svizzera', scope: 'Clima e meteorologia in Svizzera.', url: 'https://www.meteosvizzera.admin.ch/', status: 'da valutare' },
  { id: 'ustat', name: 'Ufficio di statistica del Cantone Ticino (USTAT)', organization: 'Cantone Ticino', scope: 'Dati cantonali, regionali e comunali.', url: 'https://www.ti.ch/ustat', status: 'attiva', notes: '3 tabelle dati sulla popolazione per regione, sub-regione, comprensorio, distretto e Comune, dal 2003 (nazionalità e sesso, classi d’età, sesso e popolazione a metà anno), con carte di regioni, sub-regioni e comprensori ricavate dai confini comunali; 30 tabelle interattive (cubi): popolazione per Comune dal 1981, scenari demografici, aziende e addetti per Comune, salari, commercio estero, edifici e abitazioni per Comune, allievi, diplomi, studenti, elezioni. Le categorie si scelgono nella scheda.' },
  { id: 'geoadmin', name: 'geo.admin.ch', organization: 'Confederazione Svizzera (swisstopo e uffici federali)', scope: 'Atlante Svizzera: sfondi swisstopo e 70 strati tematici (popolazione per ettaro, uso del suolo, clima, ghiacciai, pericoli naturali, aree protette, trasporti, energia, geologia, confini).', url: 'https://www.geo.admin.ch/', status: 'attiva', notes: 'Carte WMTS caricate direttamente dal servizio federale. Uso libero con citazione della fonte; alcuni dati (es. statistica della popolazione UST) richiedono autorizzazione per usi commerciali.' },
  { id: 'osm', name: 'OpenStreetMap', organization: 'OpenStreetMap Foundation', scope: 'Dati geografici collaborativi.', url: 'https://www.openstreetmap.org/', status: 'da valutare' },
];
