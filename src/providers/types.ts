/**
 * Contratto comune per tutte le fonti statistiche.
 * Ogni nuova banca dati (Eurostat, UST/BFS, UNSD, SDG…) implementa DataProvider
 * e viene registrata in providers/registry.ts.
 */

import type { GeoLevel } from '../geo/levels';

export type ProviderId = 'worldbank' | 'rsf' | 'epi' | 'eurostat' | 'bfs' | 'sdg' | 'ustat' | 'fao' | 'wpp' | 'undata' | 'oecd' | 'ustlingue';

/** Voce del catalogo: ciò che la fonte dichiara di avere. Nessun dato inventato. */
export interface IndicatorMeta {
  /** Codice ufficiale dell'indicatore presso la fonte (es. SP.POP.TOTL). */
  code: string;
  provider: ProviderId;
  /** Nome ufficiale, nella lingua della fonte (o la traduzione italiana di GeoData Studio). */
  name: string;
  /** Nome originale inglese, quando `name` è una traduzione. */
  nameEn?: string;
  /** Descrizione ufficiale (sourceNote per la World Bank). */
  description: string;
  /** Unità dichiarata dalla fonte, se presente. */
  unit?: string;
  /** Unità ricavata dal nome ufficiale (testo tra parentesi), se la fonte non la dichiara. */
  unitFromName?: string;
  topics: string[];
  /** Parole utili alla ricerca, non mostrate (es. i prodotti selezionabili di una tabella FAO). */
  keywords?: string[];
  /** Organizzazione che produce il dato originale. */
  organization?: string;
  /** Banca dati / dataset di appartenenza. */
  dataset: string;
  /** Identificativo del dataset presso la fonte (es. "2" = WDI, "12" = Education Statistics). */
  datasetId?: string;
  /** Pagina ufficiale dell'indicatore. */
  url: string;
  /** Livelli geografici disponibili (assente = solo paesi del mondo). */
  levels?: GeoLevel[];
}

/** Metadati estesi, letti dalle API di metadati della fonte. */
export interface IndicatorDetails extends IndicatorMeta {
  /** Dati per categoria (codici numerici con etichetta e colore): la carta usa questi al posto delle classi. */
  categories?: { value: number; label: string; color: string }[];
  periodicity?: string;
  limitations?: string;
  longDefinition?: string;
  methodology?: string;
  license?: string;
  licenseUrl?: string;
  aggregationMethod?: string;
  /** Tutti i campi di metadati ricevuti, così come forniti dalla fonte. */
  rawMetadata: Record<string, string>;
}

export interface Observation {
  /** Codice ISO 3166-1 alpha-3 (o codice aggregato della fonte, es. WLD). */
  geo: string;
  /** Nome del territorio fornito dalla fonte. */
  geoNameSource: string;
  year: number;
  value: number | null;
}

export interface SeriesData {
  provider: ProviderId;
  code: string;
  observations: Observation[];
  /** Data di aggiornamento dichiarata dalla fonte. */
  lastUpdated?: string;
  /** Primo anno di proiezione (i valori da quell'anno non sono osservazioni). */
  projectionFrom?: number;
  /** Momento in cui GeoData Studio ha scaricato i dati (ISO). */
  retrievedAt: string;
}

export interface Territory {
  /** ISO alpha-3 o codice aggregato. */
  code: string;
  iso2?: string;
  nameSource: string;
  isAggregate: boolean;
  region?: string;
  incomeLevel?: string;
}

export interface DataProvider {
  id: ProviderId;
  name: string;
  shortName: string;
  datasetName: string;
  homepage: string;
  /** Catalogo completo degli indicatori disponibili (con cache). */
  getCatalog(): Promise<IndicatorMeta[]>;
  getDetails(code: string): Promise<IndicatorDetails>;
  getData(code: string): Promise<SeriesData>;
  /** Solo alcuni territori: più rapido quando non serve la serie completa. */
  getDataFor?(code: string, geos: string[]): Promise<SeriesData>;
  getTerritories?(): Promise<Territory[]>;
  /** Categorie da scegliere (tabelle multidimensionali: USTAT, FAO, OCSE…). */
  dims?: {
    load(code: string): Promise<DimSpec[]>;
    /** Nuovo codice dopo aver scelto `value` per la dimensione `index`. */
    set(code: string, index: number, value: string): string;
  };
}

export interface DimSpec {
  label: string;
  value: string;
  options: { value: string; label: string }[];
}
