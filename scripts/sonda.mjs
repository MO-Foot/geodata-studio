// Sonda: pagine per trovare i download (UNdata POP lingue; tabelle UST lingue per Cantone; regioni linguistiche).
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('pagine', { recursive: true });
const pages = {
  undata: 'https://data.un.org/Data.aspx?d=POP&f=tableCode%3a27',
  ust_cantoni: 'https://www.bfs.admin.ch/asset/it/31085877',
  ust_cantoni2: 'https://www.bfs.admin.ch/asset/it/31085939',
  ust_lingue: 'https://www.bfs.admin.ch/bfs/it/home/statistiche/popolazione/lingue-religioni/lingue.assetdetail.html',
  ust_tema: 'https://www.bfs.admin.ch/bfs/it/home/statistiche/popolazione/lingue-religioni/lingue.html',
  dam: 'https://dam-api.bfs.admin.ch/hub/api/dam/assets?orderNr=su-i-40.02.01.08.07',
  dyb: 'https://unstats.un.org/unsd/demographic-social/products/dyb/dybcensusdata.cshtml',
};
const log = [];
for (const [k, u] of Object.entries(pages)) {
  try { const r = await fetch(u, { redirect: 'follow' }); const t = await r.text(); writeFileSync(`pagine/${k}.html`, t); log.push({ k, u, final: r.url, status: r.status, bytes: t.length }); }
  catch (e) { log.push({ k, u, error: String(e) }); }
}
writeFileSync('sonda.json', JSON.stringify(log, null, 1));
