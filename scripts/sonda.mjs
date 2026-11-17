// Sonda: raggiungibilità, CORS e formato delle API candidate (GitHub Actions). Elenco OCSE incluso.
import { writeFileSync } from 'node:fs';
const SJ = 'application/vnd.sdmx.structure+json; version=1.0; charset=utf-8';
const PROBES = [
  { u: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=757&period=2023&partnerCode=0&cmdCode=TOTAL&flowCode=X', a: 'application/json' },
  { u: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=842&period=2022&partnerCode=0&cmdCode=TOTAL&flowCode=M&includeDesc=true', a: 'application/json' },
  { u: 'https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json', a: 'application/json' },
  { u: 'https://data.un.org/ws/rest/dataflow/all/all/latest', a: SJ },
  { u: 'https://data.un.org/ws/rest/dataflow/all/all/latest', a: 'application/json' },
  { u: 'https://sdmx.oecd.org/public/rest/dataflow/all', a: SJ },
  { u: 'https://sdmx.oecd.org/public/rest/data/OECD.CFE.EDS,DSD_REG_DEMO@DF_POP_5Y,/all?startPeriod=2020&dimensionAtObservation=AllDimensions&format=csvfilewithlabels', a: '*/*', n: 3000 },
  { u: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=756&period=2023&partnerCode=0&cmdCode=TOTAL&flowCode=X', a: 'application/json' },
  { u: 'https://comtradeapi.un.org/public/v1/getDA/C/A/HS?reporterCode=756', a: 'application/json' },
  { u: 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz', a: '*/*', n: 200, m: 'HEAD' },
  { u: 'https://population.un.org/wpp/downloads?folder=Standard%20Projections&group=CSV%20format', a: 'text/html', n: 20000 },
];
const out = [];
for (const p of PROBES) {
  try {
    const t0 = Date.now();
    const res = await fetch(p.u, { method: p.m ?? 'GET', headers: { Origin: 'https://example.org', Accept: p.a, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(90000) });
    const body = p.m === 'HEAD' ? '' : await res.text();
    out.push({ ...p, status: res.status, ms: Date.now() - t0, headers: Object.fromEntries(res.headers), bytes: body.length, head: body.slice(0, p.n ?? 1500), body: body.length < 4e6 && /dataflow/.test(p.u) ? body : undefined });
  } catch (e) { out.push({ ...p, error: String(e) }); }
  console.log(p.u, out.at(-1).status ?? out.at(-1).error);
}
// FAO: elenco dei pacchetti di dati
const fao = await (await fetch('https://bulks-faostat.fao.org/production/datasets_E.json')).json();
out.push({ u: 'fao-datasets', list: fao.Datasets.Dataset.map((d) => ({ code: d.DatasetCode, name: d.DatasetName, file: d.FileLocation, size: d.FileSize, upd: d.DateUpdate })) });
// OCSE: elenco compatto dei dataflow
try {
  const r = await fetch('https://sdmx.oecd.org/public/rest/dataflow/all', { headers: { Accept: SJ, 'Accept-Language': 'en' } });
  const j = await r.json();
  out.push({ u: 'oecd-dataflows', n: j.data.dataflows.length, keys: Object.keys(j.data), list: j.data.dataflows.map((d) => [d.agencyID, d.id, d.version, d.name, (d.annotations ?? []).map((a) => a.type + '=' + (a.text ?? '')).join(';').slice(0, 80)]) });
} catch (e) { out.push({ u: 'oecd-dataflows', error: String(e) }); }
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
