import { loadTitles, translateMeta } from './titlesIt';
import { useEffect, useMemo, useState } from 'react';
import { activeProviders, getProvider } from '../providers/registry';
import type { IndicatorDetails, IndicatorMeta, Observation, ProviderId, SeriesData } from '../providers/types';
import { buildIndex, type IndexedIndicator } from '../search/searchEngine';
import { indexTerritories, isAggregateCode, type TerritoryIndex } from './territories';

export interface AsyncState<T> {
  data?: T;
  error?: string;
  loading: boolean;
}

export function useAsync<T>(fn: (() => Promise<T>) | null, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ loading: !!fn });
  useEffect(() => {
    if (!fn) {
      setState({ loading: false });
      return;
    }
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    fn().then(
      (data) => alive && setState({ data, loading: false }),
      (e: unknown) => alive && setState({ error: e instanceof Error ? e.message : String(e), loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Catalogo unificato di tutte le fonti collegate, indicizzato per la ricerca. */
let catalogPromise: Promise<{ catalog: IndicatorMeta[]; index: IndexedIndicator[] }> | null = null;
export function loadCatalog() {
  catalogPromise ??= Promise.all(
    activeProviders.map((p) =>
      p.getCatalog().catch((e) => {
        // la World Bank è indispensabile; le altre fonti possono mancare
        if (p.id === 'worldbank') throw e;
        return [] as IndicatorMeta[];
      }),
    ),
  )
    .then(async (lists) => {
      const titles = await loadTitles();
      const catalog = lists.flat().map((m) => translateMeta(m, titles));
      return { catalog, index: buildIndex(catalog) };
    })
    .catch((e) => {
      catalogPromise = null;
      throw e;
    });
  return catalogPromise;
}
export function useCatalog() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const onChange = () => {
      catalogPromise = null;
      setVersion((v) => v + 1);
    };
    window.addEventListener('geodata:catalog', onChange);
    return () => window.removeEventListener('geodata:catalog', onChange);
  }, []);
  return useAsync(loadCatalog, [version]);
}

let territoriesPromise: Promise<TerritoryIndex> | null = null;
export function loadTerritories() {
  territoriesPromise ??= getProvider('worldbank')
    .getTerritories!()
    .then(indexTerritories)
    .catch((e) => {
      territoriesPromise = null;
      throw e;
    });
  return territoriesPromise;
}
export function useTerritories() {
  return useAsync(loadTerritories, []);
}

export function useDetails(provider: ProviderId | undefined, code: string | undefined) {
  return useAsync<IndicatorDetails>(
    provider && code ? async () => translateMeta(await getProvider(provider).getDetails(code), await loadTitles()) : null,
    [provider, code],
  );
}

export function useSeries(provider: ProviderId | undefined, code: string | undefined) {
  return useAsync<SeriesData>(provider && code ? () => getProvider(provider).getData(code) : null, [provider, code]);
}

export interface SeriesStats {
  firstYear?: number;
  lastYear?: number;
  years: number[];
  /** Numero di paesi (aggregati esclusi) con un valore per anno. */
  countriesPerYear: Map<number, number>;
  countriesWithData: number;
  /** Anno più recente con una copertura almeno pari all'80% del massimo. */
  suggestedYear?: number;
}

/** `projectionFrom`: dal quell'anno i valori sono proiezioni; l'anno suggerito resta prima. */
export function computeStats(obs: Observation[], territories?: TerritoryIndex, projectionFrom?: number): SeriesStats {
  const perYear = new Map<number, number>();
  const geos = new Set<string>();
  let first: number | undefined;
  let last: number | undefined;
  for (const o of obs) {
    if (o.value == null) continue;
    first = first == null ? o.year : Math.min(first, o.year);
    last = last == null ? o.year : Math.max(last, o.year);
    if (territories && isAggregateCode(o.geo, territories)) continue;
    perYear.set(o.year, (perYear.get(o.year) ?? 0) + 1);
    geos.add(o.geo);
  }
  const years = [...perYear.keys()].sort((a, b) => a - b);
  const max = Math.max(0, ...perYear.values());
  const suggestedYear = [...years].reverse().find((y) => (projectionFrom == null || y < projectionFrom) && (perYear.get(y) ?? 0) >= max * 0.8);
  return { firstYear: first, lastYear: last, years, countriesPerYear: perYear, countriesWithData: geos.size, suggestedYear };
}

export function useSeriesStats(series: SeriesData | undefined, territories: TerritoryIndex | undefined) {
  return useMemo(() => (series ? computeStats(series.observations, territories, series.projectionFrom) : undefined), [series, territories]);
}
