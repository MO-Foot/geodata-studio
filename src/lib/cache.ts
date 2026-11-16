import { get, set, del, keys, createStore } from 'idb-keyval';

/** Cache persistente nel browser (IndexedDB) per catalogo, metadati e serie. */
const store = createStore('geodata-studio-cache', 'entries');

interface Entry<T> {
  savedAt: number;
  value: T;
}

export const DAY = 24 * 60 * 60 * 1000;

export async function cached<T>(key: string, maxAgeMs: number, loader: () => Promise<T>): Promise<T> {
  try {
    const hit = await get<Entry<T>>(key, store);
    if (hit && Date.now() - hit.savedAt < maxAgeMs) return hit.value;
  } catch {
    /* IndexedDB non disponibile: si procede senza cache */
  }
  const value = await loader();
  try {
    await set(key, { savedAt: Date.now(), value } satisfies Entry<T>, store);
  } catch {
    /* ignora */
  }
  return value;
}

/** Legge dalla cache senza scaricare (undefined se assente o scaduto). */
export async function peek<T>(key: string, maxAgeMs: number): Promise<T | undefined> {
  try {
    const hit = await get<Entry<T>>(key, store);
    if (hit && Date.now() - hit.savedAt < maxAgeMs) return hit.value;
  } catch {
    /* ignora */
  }
  return undefined;
}

export async function clearCache(): Promise<number> {
  const all = await keys(store);
  await Promise.all(all.map((k) => del(k, store)));
  return all.length;
}

export async function cacheSize(): Promise<number> {
  return (await keys(store)).length;
}
