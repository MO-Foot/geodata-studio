import { cached, DAY } from '../../lib/cache';
import { parseCsv } from '../../lib/csv';
import { geoName } from '../staticData';
import type { DataProvider, DimSpec, IndicatorDetails, IndicatorMeta, Observation, SeriesData } from '../types';
import { CODE_IT, DIM_IT, OECD_FLOWS, type OecdFlow } from './flows';

/**
 * OCSE (OECD Data Explorer), API SDMX pubblica con CORS. Una chiamata per la struttura del
 * dataflow (in cache 30 giorni) e una per ogni combinazione di categorie (in cache 7 giorni).
 * Codice: «<ALIAS>~DIM=VAL.DIM=VAL». Limite OCSE: circa 20 richieste al minuto.
 */
const B = 'https://sdmx.oecd.org/public/rest';
const SJ = 'application/vnd.sdmx.structure+json; version=1.0; charset=utf-8';
const NOT_FREE = new Set(['REF_AREA', 'TIME_PERIOD', 'TERRITORIAL_LEVEL']);
/** Struttura in memoria per `dims.set` (sincrono). */
const structMemo = new Map<string, Structure>();

interface Dim { id: string; name: string; values: { id: string; name: string }[] }
interface Structure { name: string; descr: string; dims: Dim[]; areaNames: Record<string, string> }

function flowOf(alias: string): OecdFlow {
  const f = OECD_FLOWS.find((x) => x.alias === alias);
  if (!f) throw new Error(`Dataflow OCSE ${alias} sconosciuto.`);
  return f;
}

export function parseOecd(code: string): { alias: string; sel: Record<string, string> } {
  const [alias, s = ''] = code.split('~');
  const sel: Record<string, string> = {};
  for (const p of s.split('.').filter(Boolean)) {
    const [k, v] = p.split('=');
    if (k && v != null) sel[k] = v;
  }
  return { alias, sel };
}
export const makeOecd = (alias: string, sel: Record<string, string>) =>
  Object.keys(sel).length ? `${alias}~${Object.entries(sel).map(([k, v]) => `${k}=${v}`).join('.')}` : alias;

async function oecdFetch(url: string, accept: string): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, { headers: { Accept: accept, 'Accept-Language': 'en' } });
  } catch {
    throw new Error('Il servizio dati dell’OCSE non è raggiungibile. Riprova più tardi.');
  }
  if (r.status === 429) throw new Error('L’OCSE limita le richieste (circa 20 al minuto): attendi un minuto e riprova.');
  if (r.status === 404) throw new Error('NODATA');
  if (!r.ok) throw new Error(`OCSE: risposta HTTP ${r.status}.`);
  return r;
}

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function loadStructure(f: OecdFlow): Promise<Structure> {
  return cached(`oecd:struct:${f.ref}`, 30 * DAY, async () => {
    const [a, id, v] = f.ref.split(',');
    const r = await oecdFetch(`${B}/dataflow/${a}/${id}/${v}?references=all&detail=referencepartial`, SJ);
    const j = (await r.json()).data;
    const dsd = j.dataStructures[0];
    const concepts: Record<string, string> = Object.fromEntries((j.conceptSchemes ?? []).flatMap((c: { concepts?: { id: string; name: string }[] }) => c.concepts ?? []).map((c: { id: string; name: string }) => [c.id, c.name]));
    const cls: Record<string, Record<string, string>> = Object.fromEntries((j.codelists ?? []).map((c: { id: string; codes?: { id: string; name: string }[] }) => [c.id, Object.fromEntries((c.codes ?? []).map((k) => [k.id, k.name]))]));
    const actual = (j.contentConstraints ?? []).find((c: { type: string }) => c.type === 'Actual');
    const avail: Record<string, string[]> = Object.fromEntries((actual?.cubeRegions?.[0]?.keyValues ?? []).map((k: { id: string; values?: string[] }) => [k.id, k.values ?? []]));
    let areaNames: Record<string, string> = {};
    const dims: Dim[] = dsd.dataStructureComponents.dimensionList.dimensions
      .sort((x: { position: number }, y: { position: number }) => x.position - y.position)
      .map((d: { id: string; localRepresentation?: { enumeration?: string } }) => {
        const cl = d.localRepresentation?.enumeration?.match(/Codelist=[^:]+:([^(]+)/)?.[1] ?? '';
        const names = cls[cl] ?? {};
        if (d.id === 'REF_AREA') areaNames = names;
        const ids = d.id === 'REF_AREA' ? [] : (avail[d.id] ?? Object.keys(names));
        return { id: d.id, name: concepts[d.id] ?? d.id, values: ids.map((x) => ({ id: x, name: names[x] ?? x })) };
      });
    return { name: j.dataflows?.[0]?.name ?? f.alias, descr: stripHtml(j.dataflows?.[0]?.description ?? '').slice(0, 900), dims, areaNames };
  });
}

/** Categoria predefinita di una dimensione: quella scelta da GeoData Studio, poi «Totale». */
function defaultValue(f: OecdFlow, d: Dim): string {
  const ids = d.values.map((v) => v.id);
  const pref = f.defaults[d.id];
  if (pref && ids.includes(pref)) return pref;
  for (const c of ['_T', 'A', '_Z']) if (ids.includes(c)) return c;
  return d.values.find((v) => /total/i.test(v.name))?.id ?? ids[0] ?? '';
}

async function resolve(code: string) {
  const { alias, sel } = parseOecd(code);
  const f = flowOf(alias);
  const s = await loadStructure(f);
  structMemo.set(f.ref, s);
  const chosen: Record<string, string> = {};
  for (const d of s.dims) {
    if (NOT_FREE.has(d.id)) continue;
    const v = sel[d.id];
    chosen[d.id] = v && d.values.some((x) => x.id === v) ? v : defaultValue(f, d);
  }
  return { f, s, chosen };
}

const label = (dimId: string, v: { id: string; name: string }) =>
  (dimId === 'SEX' && (v.id === 'F' || v.id === 'M')) || v.id === '_T' || v.id === '_Z' ? CODE_IT[v.id] : v.name;

function describe(r: Awaited<ReturnType<typeof resolve>>) {
  const parts: string[] = [];
  let unit = '';
  for (const d of r.s.dims) {
    if (NOT_FREE.has(d.id) || d.values.length < 2) continue;
    const v = d.values.find((x) => x.id === r.chosen[d.id]);
    if (!v) continue;
    if (d.id === 'UNIT_MEASURE') { unit = v.name; continue; }
    if (v.id === '_T' || v.id === '_Z' || d.id === 'FREQ' || d.id === 'STATISTICAL_OPERATION') continue;
    parts.push(label(d.id, v));
  }
  if (!unit) unit = r.s.dims.find((d) => d.id === 'UNIT_MEASURE')?.values.find((v) => v.id === r.chosen.UNIT_MEASURE)?.name ?? '';
  return { parts, unit };
}

function meta(f: OecdFlow, code = f.alias): IndicatorMeta {
  return {
    code,
    provider: 'oecd',
    name: f.it,
    description: `${f.descr} OCSE, dataflow ${f.ref.split(',')[1]}.`,
    topics: f.topics,
    keywords: ['OCSE', 'OECD', f.ref.split(',')[1]],
    organization: 'OCSE (Organizzazione per la cooperazione e lo sviluppo economico)',
    dataset: `OECD Data Explorer — ${f.ref.split(',')[1]}`,
    datasetId: f.ref,
    url: `https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=${encodeURIComponent(f.ref.split(',')[1])}&df[ag]=${f.ref.split(',')[0]}`,
    levels: f.regional ? ['nuts2', 'nuts3', 'paesi'] : undefined,
  };
}

export const oecdProvider: DataProvider = {
  id: 'oecd',
  name: 'OCSE — OECD Data Explorer',
  shortName: 'OCSE',
  datasetName: 'OECD Data Explorer (SDMX)',
  homepage: 'https://data-explorer.oecd.org/',

  async getCatalog() {
    return OECD_FLOWS.map((f) => meta(f));
  },

  async getDetails(code: string): Promise<IndicatorDetails> {
    const r = await resolve(code);
    const d = describe(r);
    return {
      ...meta(r.f, code),
      name: d.parts.length ? `${r.f.it} — ${d.parts.join(', ')}` : r.f.it,
      description: `${r.f.descr} ${r.s.name}: ${r.s.descr}`.trim(),
      unit: d.unit || undefined,
      periodicity: 'Annual',
      license: 'Condizioni d’uso OCSE (uso libero con citazione)',
      licenseUrl: 'https://www.oecd.org/en/about/terms-conditions.html',
      limitations: [
        r.f.regional ? 'Regioni OCSE: TL2 = grandi regioni (in Svizzera le 7 grandi regioni), TL3 = piccole regioni (in Svizzera i Cantoni); sulla carta si usano i confini NUTS europei.' : 'Dati soprattutto per i 38 Paesi membri dell’OCSE e alcuni partner.',
        'Alcune combinazioni di categorie non hanno dati: in quel caso cambia una categoria.',
      ].join(' '),
      rawMetadata: Object.fromEntries(Object.entries(r.chosen).map(([k, v]) => [DIM_IT[k] ?? k, v])),
    };
  },

  async getData(code: string): Promise<SeriesData> {
    const r = await resolve(code);
    const key = r.s.dims.map((d) => (NOT_FREE.has(d.id) ? '' : r.chosen[d.id] ?? '')).join('.');
    const url = `${B}/data/${r.f.ref}/${key}?startPeriod=${r.f.regional ? 2000 : 1990}&dimensionAtObservation=AllDimensions&format=csvfile`;
    const res = await cached(`oecd:data:${url}`, 7 * DAY, async () => {
      let text = '';
      try {
        text = await (await oecdFetch(url, 'application/vnd.sdmx.data+csv; charset=utf-8')).text();
      } catch (e) {
        if ((e as Error).message === 'NODATA') return { obs: [] as Observation[] };
        throw e;
      }
      const { head, rows } = parseCsv(text);
      const ix = (h: string) => head.indexOf(h);
      const iA = ix('REF_AREA'), iT = ix('TIME_PERIOD'), iV = ix('OBS_VALUE'), iM = ix('UNIT_MULT');
      const obs: Observation[] = [];
      for (const row of rows) {
        const y = row[iT];
        if (!/^\d{4}$/.test(y) || row[iV] === '' || row[iV] == null) continue;
        const v = Number(row[iV]);
        if (!Number.isFinite(v)) continue;
        const g = row[iA];
        // UNIT_MULT (es. 6 = milioni): valori riportati in unità intere, coerenti con l'unità indicata
        const m = iM >= 0 && row[iM] ? Number(row[iM]) : 0;
        obs.push({ geo: g, geoNameSource: /^[A-Z]{3}$/.test(g) ? geoName(g) : r.s.areaNames[g] ?? g, year: Number(y), value: m ? v * 10 ** m : v });
      }
      return { obs };
    });
    return { provider: 'oecd', code, observations: res.obs, retrievedAt: new Date().toISOString() };
  },

  dims: {
    async load(code: string): Promise<DimSpec[]> {
      const r = await resolve(code);
      return r.s.dims
        .filter((d) => !NOT_FREE.has(d.id) && d.values.length > 1)
        .map((d) => ({
          label: DIM_IT[d.id] ?? d.name,
          value: r.chosen[d.id],
          options: d.values.map((v) => ({ value: v.id, label: label(d.id, v) })),
        }));
    },
    set(code: string, index: number, value: string) {
      const { alias, sel } = parseOecd(code);
      const f = flowOf(alias);
      const s = structMemo.get(f.ref);
      const free = s ? s.dims.filter((d) => !NOT_FREE.has(d.id) && d.values.length > 1) : [];
      const dim = free[index]?.id;
      if (!dim) return code;
      const next = { ...sel, [dim]: value };
      // misura cambiata: unità adatta (le altre combinazioni spesso non hanno dati)
      if (dim === 'MEASURE' && f.unitFor?.[value]) next.UNIT_MEASURE = f.unitFor[value];
      return makeOecd(alias, next);
    },
  },
};

