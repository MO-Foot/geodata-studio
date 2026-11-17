import { expand, loadStatic, type CompactSeries } from '../staticData';
import type { DataProvider, DimSpec, IndicatorDetails, IndicatorMeta, SeriesData } from '../types';
import { FAO_ELEMENTS_IT, itemIt, unitIt } from './names-it';

/**
 * FAOSTAT (FAO): pacchetti completi preparati da GitHub Actions (scripts/build_data.mjs), perché
 * l'API FAOSTAT richiede un token e i pacchetti non sono leggibili dal browser.
 * Codice: «<dataset>~<elemento>~<prodotto>»; elemento o prodotto vuoti = predefiniti.
 */
interface FaoCatalog {
  ds: string; by: 'element' | 'item'; theme: string; name: string; description: string; updated: string;
  years: [number, number];
  elements: { code: string; name: string; unit: string; items: number }[];
  items: { code: string; name: string; elements: string[] }[];
}
type FaoFile = Record<string, { unit: string; geo: CompactSeries }>;

const DS_IT: Record<string, { name: string; topics: string[] }> = {
  QCL: { name: 'Produzione agricola: colture e allevamento', topics: ['Agricoltura', 'Produzione agricola'] },
  RL: { name: 'Uso del suolo', topics: ['Territorio', 'Uso del suolo', 'Agricoltura'] },
  FS: { name: 'Sicurezza alimentare e nutrizione', topics: ['Alimentazione', 'Sicurezza alimentare', 'Salute'] },
  TCL: { name: 'Commercio agricolo: colture e prodotti animali', topics: ['Commercio internazionale', 'Agricoltura'] },
};
const DEFAULT_ITEM = '15'; // frumento

const catalogP = () => loadStatic<FaoCatalog[]>('fao/catalog.json');

export function parseFao(code: string) {
  const [ds, el = '', item = ''] = code.split('~');
  return { ds, el, item };
}

async function resolve(code: string) {
  const { ds, el, item } = parseFao(code);
  const cat = (await catalogP()).find((c) => c.ds === ds);
  if (!cat) throw new Error(`Dataset FAO ${ds} sconosciuto.`);
  let it = item;
  let e = el;
  if (cat.by === 'element') {
    const ok = cat.items.filter((i) => i.elements.includes(e));
    if (!ok.some((i) => i.code === it)) it = ok.find((i) => i.code === DEFAULT_ITEM)?.code ?? ok[0]?.code ?? '';
  } else {
    const i = cat.items.find((x) => x.code === it) ?? cat.items[0];
    it = i.code;
    if (!i.elements.includes(e)) e = i.elements[0];
  }
  return { cat, ds, el: e, item: it, itemName: cat.items.find((i) => i.code === it)?.name ?? it, element: cat.elements.find((x) => x.code === e) };
}

const label = (en: string) => {
  const it = itemIt(en);
  return it === en ? en : `${it} (${en})`;
};

function nameOf(r: Awaited<ReturnType<typeof resolve>>) {
  const elIt = FAO_ELEMENTS_IT[r.el] ?? r.element?.name ?? r.el;
  const itemName = itemIt(r.itemName);
  if (r.cat.by === 'element') return `${elIt}: ${itemName}`;
  return elIt === 'Valore' ? itemName : `${itemName} — ${elIt}`;
}

export const faoProvider: DataProvider = {
  id: 'fao',
  name: 'Organizzazione delle Nazioni Unite per l’alimentazione e l’agricoltura (FAO)',
  shortName: 'FAO',
  datasetName: 'FAOSTAT',
  homepage: 'https://www.fao.org/faostat/',

  async getCatalog(): Promise<IndicatorMeta[]> {
    const out: IndicatorMeta[] = [];
    for (const c of await catalogP()) {
      const ds = DS_IT[c.ds];
      const base = { provider: 'fao' as const, organization: 'FAO', dataset: `FAOSTAT — ${ds?.name ?? c.name}`, datasetId: c.ds, url: `https://www.fao.org/faostat/en/#data/${c.ds}` };
      if (c.by === 'element') {
        for (const e of c.elements.filter((x) => x.items >= 5)) {
          const items = c.items.filter((i) => i.elements.includes(e.code));
          out.push({
            ...base,
            code: `${c.ds}~${e.code}`,
            name: `${FAO_ELEMENTS_IT[e.code] ?? e.name} (${unitIt(e.unit)}) — ${ds?.name ?? c.name}`,
            description: `${ds?.name ?? c.name}, dati FAOSTAT ${c.years[0]}–${c.years[1]}. Si sceglie il prodotto (${items.length} disponibili, ad esempio ${items.slice(0, 6).map((i) => itemIt(i.name)).join(', ')}…).`,
            unit: unitIt(e.unit),
            topics: ds?.topics ?? [c.theme],
            keywords: items.flatMap((i) => [i.name, itemIt(i.name)]),
          });
        }
      } else {
        for (const i of c.items) {
          const e = c.elements.find((x) => x.code === i.elements[0]);
          out.push({
            ...base,
            code: `${c.ds}~~${i.code}`,
            name: itemIt(i.name),
            description: `${i.name}. ${ds?.name ?? c.name}, dati FAOSTAT.`,
            unit: e ? unitIt(e.unit) : undefined,
            topics: ds?.topics ?? [c.theme],
          });
        }
      }
    }
    return out;
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const r = await resolve(code);
    const ds = DS_IT[r.ds];
    const notes: string[] = [];
    if (r.ds === 'FS' && /3-year/.test(r.itemName)) notes.push('Medie triennali: l’anno indicato è quello centrale (es. 2021 = media 2020–2022).');
    if (r.ds === 'TCL') notes.push('Sono inclusi i 150 prodotti più scambiati al mondo (valore delle esportazioni 2019–2023).');
    notes.push('Paesi con confini cambiati (ex URSS, ex Jugoslavia, Sudan…) hanno serie separate prima e dopo la divisione.');
    return {
      code,
      provider: 'fao',
      name: nameOf(r),
      description: `${label(r.itemName)}. ${ds?.name ?? r.cat.name}. ${r.cat.description?.slice(0, 600) ?? ''}`,
      unit: r.element ? unitIt(r.element.unit) : undefined,
      topics: ds?.topics ?? [r.cat.theme],
      organization: 'FAO',
      dataset: `FAOSTAT — ${ds?.name ?? r.cat.name} (${r.ds})`,
      datasetId: r.ds,
      url: `https://www.fao.org/faostat/en/#data/${r.ds}`,
      periodicity: 'Annual',
      license: 'CC BY 4.0 (condizioni d’uso delle banche dati FAO)',
      licenseUrl: 'https://www.fao.org/contact-us/terms/db-terms-of-use/en/',
      limitations: notes.join(' '),
      rawMetadata: { 'Codice FAO': `${r.ds} · elemento ${r.el} · prodotto ${r.item}`, 'Aggiornamento FAO': r.cat.updated },
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const r = await resolve(code);
    const file = await loadStatic<FaoFile>(`fao/${r.ds}/${r.item}.json`);
    const s = file[r.el];
    return { provider: 'fao', code, observations: s ? expand(s.geo) : [], lastUpdated: r.cat.updated?.slice(0, 10), retrievedAt: new Date().toISOString() };
  },

  dims: {
    async load(code: string): Promise<DimSpec[]> {
      const r = await resolve(code);
      if (r.cat.by === 'element') {
        const items = r.cat.items.filter((i) => i.elements.includes(r.el)).map((i) => ({ value: i.code, label: label(i.name) })).sort((a, b) => a.label.localeCompare(b.label, 'it'));
        return [{ label: 'Prodotto', value: r.item, options: items }];
      }
      const item = r.cat.items.find((i) => i.code === r.item)!;
      if (item.elements.length < 2) return [];
      return [{ label: 'Misura', value: r.el, options: item.elements.map((e) => {
        const el = r.cat.elements.find((x) => x.code === e);
        return { value: e, label: `${FAO_ELEMENTS_IT[e] ?? el?.name ?? e} (${unitIt(el?.unit ?? '')})` };
      }) }];
    },
    set(code: string, _index: number, value: string) {
      const { ds, el, item } = parseFao(code);
      // per i dataset «per elemento» si sceglie il prodotto, altrimenti la misura
      return ['QCL', 'TCL'].includes(ds) ? `${ds}~${el}~${value}` : `${ds}~${value}~${item}`;
    },
  },
};
