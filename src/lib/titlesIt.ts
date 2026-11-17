import type { IndicatorMeta } from '../providers/types';

/** Traduzioni italiane dei titoli World Bank e ONU-SDG (public/data/titoli-it.json). Il titolo inglese resta in `nameEn`. */
let mapP: Promise<Record<string, string>> | null = null;
export function loadTitles(): Promise<Record<string, string>> {
  mapP ??= fetch(`${import.meta.env.BASE_URL}data/titoli-it.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  return mapP;
}

export function translateMeta<T extends IndicatorMeta>(m: T, map: Record<string, string>): T {
  if (m.provider !== 'worldbank' && m.provider !== 'sdg') return m;
  const it = map[m.name];
  if (!it || it === m.name) return m;
  // unità ricavata dal nome: si prende dalla traduzione (ultimo testo tra parentesi)
  const unitIt = m.unitFromName ? it.match(/\(([^()]*)\)\s*$/)?.[1] : undefined;
  return { ...m, name: it, nameEn: m.name, keywords: [...(m.keywords ?? []), m.name], ...(unitIt ? { unitFromName: unitIt } : {}) };
}
