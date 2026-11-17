// Scarica i titoli dei cataloghi World Bank (WDI, EdStats, WGI) e ONU-SDG in catalog-titles.json (per le traduzioni).
import { writeFileSync } from 'node:fs';
const out = {};
for (const src of [2, 3, 12]) {
  const r = await fetch(`https://api.worldbank.org/v2/source/${src}/indicator?format=json&per_page=30000`);
  const j = await r.json();
  for (const i of j[1] ?? []) out[i.id] ??= { name: i.name, src: `wb${src}` };
  console.log('WB', src, (j[1] ?? []).length);
}
const s = await (await fetch('https://unstats.un.org/SDGAPI/v1/sdg/Series/List?allreleases=false')).json();
for (const x of s) out['sdg:' + x.code] ??= { name: x.description, src: 'sdg' };
console.log('SDG', s.length);
writeFileSync('catalog-titles.json', JSON.stringify(out));
console.log('Totale', Object.keys(out).length, 'titoli unici', new Set(Object.values(out).map((v) => v.name)).size);
