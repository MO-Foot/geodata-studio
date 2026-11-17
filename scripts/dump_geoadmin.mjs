// Scarica l'elenco degli strati di geo.admin.ch (API REST + capacità WMTS) in geoadmin-layers.json.
import { writeFileSync } from 'node:fs';
const api = await (await fetch('https://api3.geo.admin.ch/rest/services/api/MapServer?lang=it')).json();
const layers = (api.layers ?? []).map((l) => ({
  id: l.layerBodId, name: l.fullName ?? l.name, type: l.type,
  owner: l.attributes?.dataOwner, abstract: (l.attributes?.abstract ?? '').slice(0, 400),
  inspire: l.attributes?.inspireName, scale: l.attributes?.scaleLimit,
}));
const xml = await (await fetch('https://wmts.geo.admin.ch/EPSG/3857/1.0.0/WMTSCapabilities.xml?lang=it')).text();
const wmts = {};
for (const m of xml.matchAll(/<Layer>([\s\S]*?)<\/Layer>/g)) {
  const b = m[1];
  const id = b.match(/<ows:Identifier>([^<]+)<\/ows:Identifier>/)?.[1];
  if (!id) continue;
  wmts[id] = {
    title: b.match(/<ows:Title>([^<]+)<\/ows:Title>/)?.[1],
    format: b.match(/<Format>([^<]+)<\/Format>/)?.[1],
    times: [...b.matchAll(/<Value>([^<]+)<\/Value>/g)].map((x) => x[1]).slice(0, 30),
    template: b.match(/template="([^"]+)"/)?.[1],
  };
}
// prova CORS e una tessera
const t = await fetch('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/8/133/90.jpeg', { headers: { Origin: 'https://example.org' } });
const cors = { status: t.status, acao: t.headers.get('access-control-allow-origin'), type: t.headers.get('content-type') };
writeFileSync('geoadmin-layers.json', JSON.stringify({ count: layers.length, layers, wmts, cors }, null, 0));
console.log('strati API', layers.length, 'WMTS', Object.keys(wmts).length, 'CORS', JSON.stringify(cors));
