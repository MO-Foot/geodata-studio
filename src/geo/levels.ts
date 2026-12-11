import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature, merge } from 'topojson-client';
import { TI_UNITS, type TiLevel } from './ticino-units';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { cached, DAY } from '../lib/cache';
import { loadWorld } from '../map/worldGeo';

/**
 * Livelli geografici disponibili per le carte.
 * paesi: Natural Earth; nuts0–3: regioni europee Eurostat/GISCO; cantoni e comuni: UST/BFS GEOSTAT (swiss-maps).
 */
export type GeoLevel = 'paesi' | 'nuts0' | 'nuts1' | 'nuts2' | 'nuts3' | 'cantoni' | 'comuni' | 'ti-reg' | 'ti-sub' | 'ti-comp' | 'ti-dist';

export const LEVEL_LABELS: Record<GeoLevel, string> = {
  paesi: 'Paesi del mondo',
  nuts0: 'Europa: Stati (NUTS 0)',
  nuts1: 'Europa: grandi regioni (NUTS 1)',
  nuts2: 'Europa: regioni (NUTS 2)',
  nuts3: 'Europa: province e Cantoni (NUTS 3)',
  cantoni: 'Svizzera: Cantoni',
  comuni: 'Svizzera: Comuni',
  'ti-reg': 'Ticino: regioni',
  'ti-sub': 'Ticino: sub-regioni',
  'ti-comp': 'Ticino: comprensori',
  'ti-dist': 'Ticino: distretti',
};

export type MapFeature = Feature<Geometry, { key: string; name: string }>;

export interface LevelGeometry {
  features: MapFeature[];
  /** Laghi (solo carte svizzere), disegnati sopra le aree. */
  lakes?: Feature<Geometry>[];
  attribution: string;
}

/** Inquadrature: estensione [ovest, sud, est, nord] oppure globo intero. */
export interface Frame {
  id: string;
  label: string;
  bbox: [number, number, number, number] | null;
}

export const FRAMES: Record<'mondo' | 'europa' | 'svizzera' | 'ticino', Frame> = {
  mondo: { id: 'mondo', label: 'Mondo', bbox: null },
  europa: { id: 'europa', label: 'Europa', bbox: [-25, 34, 45, 71.5] },
  svizzera: { id: 'svizzera', label: 'Svizzera', bbox: [5.95, 45.82, 10.5, 47.81] },
  ticino: { id: 'ticino', label: 'Ticino', bbox: [8.38, 45.81, 9.17, 46.64] },
};

export function framesFor(level: GeoLevel): Frame[] {
  if (level === 'paesi') return [];
  if (level === 'cantoni') return [FRAMES.svizzera];
  if (level === 'comuni') return [FRAMES.svizzera, FRAMES.ticino];
  if (level.startsWith('ti-')) return [FRAMES.ticino];
  return [FRAMES.europa, FRAMES.svizzera];
}

/** Nomi italiani dei Cantoni secondo il numero UST. */
export const CANTONS: Record<number, [string, string]> = {
  1: ['ZH', 'Zurigo'], 2: ['BE', 'Berna'], 3: ['LU', 'Lucerna'], 4: ['UR', 'Uri'], 5: ['SZ', 'Svitto'], 6: ['OW', 'Obvaldo'],
  7: ['NW', 'Nidvaldo'], 8: ['GL', 'Glarona'], 9: ['ZG', 'Zugo'], 10: ['FR', 'Friburgo'], 11: ['SO', 'Soletta'],
  12: ['BS', 'Basilea Città'], 13: ['BL', 'Basilea Campagna'], 14: ['SH', 'Sciaffusa'], 15: ['AR', 'Appenzello Esterno'],
  16: ['AI', 'Appenzello Interno'], 17: ['SG', 'San Gallo'], 18: ['GR', 'Grigioni'], 19: ['AG', 'Argovia'], 20: ['TG', 'Turgovia'],
  21: ['TI', 'Ticino'], 22: ['VD', 'Vaud'], 23: ['VS', 'Vallese'], 24: ['NE', 'Neuchâtel'], 25: ['GE', 'Ginevra'], 26: ['JU', 'Giura'],
};

/** Comunanze ticinesi (numero UST). */
const TI_COMUNANZE: [number, string][] = [[5391, 'Comunanza Cadenazzo/Monteceneri'], [5394, 'Comunanza Capriasca/Lugano']];

let swissPromise: Promise<Topology> | null = null;
function loadSwiss(): Promise<Topology> {
  swissPromise ??= fetch(`${import.meta.env.BASE_URL}data/ch-2026.json`).then((r) => {
    if (!r.ok) throw new Error('Confini svizzeri non disponibili.');
    return r.json() as Promise<Topology>;
  });
  return swissPromise;
}

const SWISS_ATTR = 'Confini: Ufficio federale di statistica (UST), GEOSTAT, stato 2026.';
const NUTS_ATTR = 'Confini: © EuroGeographics per i confini amministrativi (Eurostat GISCO, NUTS 2024).';
const WORLD_ATTR = 'Confini: Natural Earth (pubblico dominio). La rappresentazione dei confini non implica alcuna presa di posizione.';

export async function loadLevel(level: GeoLevel): Promise<LevelGeometry> {
  if (level === 'paesi') {
    const world = await loadWorld();
    return {
      features: world.filter((f) => f.properties.iso3).map((f) => ({ ...f, properties: { key: f.properties.iso3!, name: f.properties.name } })),
      attribution: WORLD_ATTR,
    };
  }
  if (level === 'cantoni' || level === 'comuni') {
    const topo = await loadSwiss();
    const obj = level === 'cantoni' ? topo.objects.cantons : topo.objects.municipalities;
    const fc = feature(topo, obj) as unknown as FeatureCollection<Geometry>;
    const lakes = (feature(topo, topo.objects.lakes) as unknown as FeatureCollection<Geometry>).features;
    return {
      features: fc.features.map((f) => {
        const id = Number(f.id);
        const key = level === 'cantoni' ? `ct:${id}` : `mun:${id}`;
        const name = level === 'cantoni' ? CANTONS[id]?.[1] ?? String(id) : String(id);
        return { ...f, properties: { key, name } } as MapFeature;
      }),
      lakes,
      attribution: SWISS_ATTR,
    };
  }
  if (level.startsWith('ti-')) {
    // regioni, sub-regioni, comprensori e distretti ticinesi: unione dei poligoni comunali
    const topo = await loadSwiss();
    const munObj = topo.objects.municipalities as GeometryCollection;
    const byId = new Map(munObj.geometries.map((g) => [Number(g.id), g]));
    const lakes = (feature(topo, topo.objects.lakes) as unknown as FeatureCollection<Geometry>).features;
    const units = TI_UNITS[level.slice(3) as TiLevel];
    const features: MapFeature[] = units.map((u) => ({
      type: 'Feature',
      id: u.key,
      geometry: merge(topo, u.communes.map((c) => byId.get(c)).filter(Boolean) as never) as Geometry,
      properties: { key: u.key, name: u.name },
    }));
    // comunanze (territori comuni a più Comuni, senza abitanti): restano grigie
    for (const [id, name] of TI_COMUNANZE) {
      const g = byId.get(id);
      if (g) features.push({ type: 'Feature', id: `ti-com:${id}`, geometry: merge(topo, [g] as never) as Geometry, properties: { key: `ti-com:${id}`, name } });
    }
    return { features, lakes, attribution: `${SWISS_ATTR} Regioni, sub-regioni e comprensori: USTAT (stato 06.04.2025).` };
  }
  const lv = level.slice(4);
  const topo = await cached<Topology>(`gisco:nuts2024:20M:${lv}`, 60 * DAY, async () => {
    const r = await fetch(`https://gisco-services.ec.europa.eu/distribution/v2/nuts/topojson/NUTS_RG_20M_2024_4326_LEVL_${lv}.json`);
    if (!r.ok) throw new Error('Confini europei (GISCO) non disponibili al momento.');
    return r.json();
  });
  const key = Object.keys(topo.objects)[0];
  const fc = feature(topo, topo.objects[key]) as unknown as FeatureCollection<Geometry, { NUTS_ID: string; NAME_LATN: string }>;
  return {
    features: fc.features.map((f) => ({ ...f, properties: { key: f.properties.NUTS_ID, name: f.properties.NAME_LATN } })),
    attribution: NUTS_ATTR,
  };
}

/** Livello NUTS di un codice regionale (CH0 → 1, CH01 → 2, CH011 → 3). */
export function nutsLevelOf(code: string): number {
  return Math.max(0, code.length - 2);
}
