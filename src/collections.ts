import type { ProviderId } from './providers/types';

/** Raccolte tematiche: gruppi di indicatori da consultare e confrontare insieme. */
export interface CollectionIndicator {
  provider: ProviderId;
  code: string;
  /** Etichetta breve in italiano (traduzione del nome ufficiale). */
  label: string;
  /** Unità breve per gli assi. */
  unit: string;
}
export interface Collection {
  id: string;
  name: string;
  description: string;
  indicators: CollectionIndicator[];
  defaultTerritories: string[];
}

export const COLLECTIONS: Collection[] = [
  {
    id: 'competitivita',
    name: 'Competitività',
    description: 'Dimensione dell\'economia, crescita, produttività del lavoro, apertura commerciale e stabilità dei prezzi.',
    indicators: [
      { provider: 'worldbank', code: 'NY.GDP.MKTP.CD', label: 'PIL', unit: 'US$ correnti' },
      { provider: 'worldbank', code: 'NY.GDP.MKTP.KD.ZG', label: 'Crescita del PIL', unit: '% annua, prezzi costanti' },
      { provider: 'worldbank', code: 'SL.GDP.PCAP.EM.KD', label: 'Produttività: PIL per occupato', unit: '$ PPA 2021, prezzi costanti' },
      { provider: 'worldbank', code: 'NE.TRD.GNFS.ZS', label: 'Commercio: esportazioni + importazioni', unit: '% del PIL' },
      { provider: 'worldbank', code: 'FP.CPI.TOTL.ZG', label: 'Inflazione (prezzi al consumo)', unit: '% annua' },
    ],
    defaultTerritories: ['CHE', 'ITA', 'DEU', 'FRA', 'USA', 'CHN'],
  },
];

export function getCollection(id: string | null | undefined): Collection {
  return COLLECTIONS.find((c) => c.id === id) ?? COLLECTIONS[0];
}
