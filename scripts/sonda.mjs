// Sonda: raggiungibilità, CORS e formato delle API candidate (eseguita da GitHub Actions).
import { writeFileSync } from 'node:fs';
const URLS = (process.argv[2] ? process.argv.slice(2) : [
  'https://fenixservices.fao.org/faostat/api/v1/en/groupsanddomains',
  'https://fenixservices.fao.org/faostat/api/v1/en/data/QCL?area=5&element=5510&item=15&year=2020&area_cs=ISO3',
  'https://faostatservices.fao.org/api/v1/en/groupsanddomains',
  'https://faostatservices.fao.org/api/v1/en/data/QCL?area=5&element=5510&item=15&year=2020',
  'https://bulks-faostat.fao.org/production/datasets_E.json',
  'https://population.un.org/dataportalapi/api/v1/indicators?pageSize=5',
  'https://population.un.org/dataportalapi/api/v1/data/indicators/49/locations/756/start/2020/end/2022?pageSize=5',
  'https://data.un.org/ws/rest/dataflow/all/all/latest',
  'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=756&period=2023&partnerCode=0&cmdCode=TOTAL&flowCode=X',
  'https://comtradeapi.un.org/files/v1/app/reference/Reporters.json',
  'https://sdmx.oecd.org/public/rest/dataflow/all?detail=allstubs',
  'https://sdmx.oecd.org/public/rest/dataflow/all',
]);
const out = [];
for (const u of URLS) {
  const r = { url: u };
  for (const accept of ['application/json', 'application/vnd.sdmx.structure+json;version=1.0', 'application/vnd.sdmx.data+csv;version=1.0.0']) {
    if (accept !== 'application/json' && !u.includes('oecd') && !u.includes('data.un.org')) continue;
    try {
      const t0 = Date.now();
      const res = await fetch(u, { headers: { Origin: 'https://example.org', Accept: accept }, signal: AbortSignal.timeout(60000) });
      const body = await res.text();
      r[accept] = { status: res.status, ms: Date.now() - t0, cors: res.headers.get('access-control-allow-origin'), type: res.headers.get('content-type'), bytes: body.length, head: body.slice(0, 1500) };
    } catch (e) { r[accept] = { error: String(e) }; }
  }
  out.push(r);
  console.log(u, JSON.stringify(Object.values(r).slice(1).map((x) => x.status ?? x.error)));
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
