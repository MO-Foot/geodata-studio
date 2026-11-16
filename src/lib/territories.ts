import countries from 'i18n-iso-countries';
import type { Territory } from '../providers/types';

const display = (() => {
  try {
    return new Intl.DisplayNames(['it'], { type: 'region' });
  } catch {
    return null;
  }
})();

/** Nomi italiani per gli aggregati World Bank più usati (traduzione dei nomi ufficiali). */
const AGGREGATES_IT: Record<string, string> = {
  WLD: 'Mondo',
  EUU: 'Unione europea',
  EMU: 'Area euro',
  ECS: 'Europa e Asia centrale',
  EAS: 'Asia orientale e Pacifico',
  LCN: 'America latina e Caraibi',
  NAC: 'America del Nord',
  SAS: 'Asia meridionale',
  SSF: 'Africa subsahariana',
  HIC: 'Paesi a reddito alto',
  UMC: 'Paesi a reddito medio-alto',
  LMC: 'Paesi a reddito medio-basso',
  LIC: 'Paesi a reddito basso',
  MIC: 'Paesi a reddito medio',
  LDC: 'Paesi meno sviluppati (ONU)',
  OED: 'Membri OCSE',
};

/** Nome italiano del territorio; se non disponibile, nome ufficiale della fonte. */
export function nameIt(t: Pick<Territory, 'code' | 'iso2' | 'nameSource' | 'isAggregate'>): string {
  if (t.isAggregate) return AGGREGATES_IT[t.code] ?? t.nameSource;
  if (t.code === 'XKX') return 'Kosovo';
  if (display && t.iso2 && /^[A-Z]{2}$/.test(t.iso2)) {
    const n = display.of(t.iso2);
    if (n && n !== t.iso2) return n;
  }
  return t.nameSource;
}

export interface TerritoryIndex {
  list: Territory[];
  byCode: Map<string, Territory & { nameIt: string }>;
  countries: (Territory & { nameIt: string })[];
  aggregates: (Territory & { nameIt: string })[];
}

export function indexTerritories(list: Territory[]): TerritoryIndex {
  const enriched = list.map((t) => ({ ...t, nameIt: nameIt(t) }));
  const byCode = new Map(enriched.map((t) => [t.code, t]));
  const sorter = (a: { nameIt: string }, b: { nameIt: string }) => a.nameIt.localeCompare(b.nameIt, 'it');
  return {
    list,
    byCode,
    countries: enriched.filter((t) => !t.isAggregate).sort(sorter),
    aggregates: enriched.filter((t) => t.isAggregate).sort(sorter),
  };
}

/** Gruppi di paesi usati da fonti diverse dalla World Bank (es. RSF). */
const EXTRA_GROUPS = new Set(['OECS', 'WLD']);
const EXTRA_NAMES: Record<string, string> = {
  OECS: 'Organizzazione degli Stati dei Caraibi orientali',
  CTU: 'Cipro del Nord',
  XKX: 'Kosovo',
};

/** Vero se il codice è un aggregato (Mondo, regioni, gruppi): escluso da carte e conteggi dei paesi. */
export function isAggregateCode(code: string, t: TerritoryIndex): boolean {
  const known = t.byCode.get(code);
  if (known) return known.isAggregate;
  return EXTRA_GROUPS.has(code);
}

/** Nome italiano per qualsiasi codice: World Bank, ISO 3166 o, in ultima istanza, il nome dato dalla fonte. */
export function territoryName(code: string, t: TerritoryIndex | undefined, fallback?: string): string {
  const known = t?.byCode.get(code);
  if (known) return known.nameIt;
  if (EXTRA_NAMES[code]) return EXTRA_NAMES[code];
  const a2 = countries.alpha3ToAlpha2(code);
  if (a2 && display) {
    const n = display.of(a2);
    if (n && n !== a2) return n;
  }
  return fallback ?? code;
}
