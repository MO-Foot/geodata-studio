// Sonda: script UNdata per il download; file Excel UST sulle lingue.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('pagine', { recursive: true });
const get = async (u, f) => { try { const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer()); writeFileSync(f, b); return { u, f, status: r.status, bytes: b.length, type: r.headers.get('content-type') }; } catch (e) { return { u, error: String(e) }; } };
const log = [];
for (const s of ['SeriesActions.js', 'DataCommon.js', 'PopupLibrary.js', 'Data.js']) log.push(await get(`https://data.un.org/_Scripts/${s}`, `pagine/${s}`));
log.push(await get('https://dam-api.bfs.admin.ch/hub/api/dam/assets/36399479/master', '/tmp/serie.xlsx'));
log.push(await get('https://dam-api.bfs.admin.ch/hub/api/dam/assets/36399527/master', '/tmp/anno.xlsx'));
log.push(await get('https://dam-api.bfs.admin.ch/hub/api/dam/assets/36399479', 'pagine/serie.json'));
writeFileSync('sonda.json', JSON.stringify(log, null, 1));
