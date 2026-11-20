// Sonda: fonti sulle lingue (BFS, ONU, Eurostat).
import { writeFileSync } from 'node:fs';
const out = [];
async function probe(u, opts = {}, n = 3000) {
  try {
    const t0 = Date.now();
    const r = await fetch(u, opts);
    const buf = Buffer.from(await r.arrayBuffer());
    out.push({ u, status: r.status, ms: Date.now() - t0, type: r.headers.get('content-type'), cors: r.headers.get('access-control-allow-origin'), bytes: buf.length, head: buf.subarray(0, n).toString('utf8') });
    return buf;
  } catch (e) { out.push({ u, error: String(e) }); }
}
const PX = 'https://www.pxweb.bfs.admin.ch/api/v1/';
for (const q of ['it/?query=lingua', 'de/?query=Hauptsprache', 'de/?query=Sprache', 'fr/?query=langue']) await probe(PX + q, { headers: { Origin: 'https://example.org' } }, 6000);
await probe('https://www.agvchapp.bfs.admin.ch/api/communes/levels?date=01-01-2025', {}, 3000);
await probe('https://www.agvchapp.bfs.admin.ch/api/communes/levels?date=01-01-2025&format=csv', {}, 3000);
const zip = await probe('https://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=tableCode:27&DataMartId=POP&Format=csv', {}, 300);
if (zip) writeFileSync('/tmp/unpop.zip', zip);
for (const ds of ['edat_aes_l21', 'edat_aes_l22', 'educ_uoe_lang01', 'educ_uoe_lang02'])
  await probe(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${ds}?geo=CH&geo=IT&lang=en`, { headers: { Origin: 'https://example.org' } }, 3000);
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
