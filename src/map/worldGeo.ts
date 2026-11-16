import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import countries from 'i18n-iso-countries';

/**
 * Confini dei paesi: Natural Earth 1:50m (pubblico dominio) tramite il pacchetto world-atlas.
 * I codici numerici ISO 3166 vengono convertiti in ISO alpha-3, lo standard usato dalla World Bank.
 */
export interface CountryProps {
  iso3: string | null;
  name: string;
}
export type CountryFeature = Feature<Geometry, CountryProps>;

/** Territori senza codice ISO numerico nel dataset. */
const NAME_TO_ISO3: Record<string, string> = { Kosovo: 'XKX' };

let cache: Promise<CountryFeature[]> | null = null;

export function loadWorld(): Promise<CountryFeature[]> {
  cache ??= import('world-atlas/countries-50m.json').then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology;
    const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
    return fc.features
      .filter((f) => f.properties.name !== 'Antarctica')
      .map((f) => {
        const id = f.id != null ? String(f.id) : '';
        const iso3 = (id && countries.numericToAlpha3(id)) || NAME_TO_ISO3[f.properties.name] || null;
        return { ...f, properties: { iso3, name: f.properties.name } } as CountryFeature;
      });
  });
  return cache;
}

/** Estensioni geografiche [ovest, sud, est, nord] per le inquadrature predefinite. */
export const REGIONS = {
  mondo: { label: 'Mondo', bbox: [-180, -58, 180, 84] },
  europa: { label: 'Europa', bbox: [-25, 34, 45, 71.5] },
  africa: { label: 'Africa', bbox: [-19, -36, 53, 38] },
  asia: { label: 'Asia', bbox: [25, -11, 150, 56] },
  americhe: { label: 'Americhe', bbox: [-170, -56, -30, 74] },
  nordamerica: { label: 'America settentrionale e centrale', bbox: [-170, 7, -52, 74] },
  sudamerica: { label: 'America meridionale', bbox: [-82, -56, -34, 13] },
  oceania: { label: 'Oceania', bbox: [110, -48, 180, 0] },
} as const;
