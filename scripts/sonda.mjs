// Sonda: tabelle BFS sulle lingue, ONU (lingue nei censimenti), dimensioni Eurostat.
import { writeFileSync } from 'node:fs';
const out = { bfs: [], un: [], es: [] };
const PX = 'https://www.pxweb.bfs.admin.ch/api/v1/it/';
const list = await (await fetch(PX)).json();
const ids = list.map((x) => x.dbid).filter((id) => /^px-x-01(02|03|05|06|09|10)/.test(id) || /^px-x-15/.test(id));
for (const id of ids) {
  try {
    const r = await fetch(`${PX}${id}/${id}.px`);
    const j = await r.json();
    const t = j.title ?? '';
    out.bfs.push({ id, t, vars: /lingu/i.test(t) ? j.variables.map((v) => ({ code: v.code, text: v.text, n: v.values.length, vals: v.valueTexts.slice(0, 25) })) : undefined });
  } catch (e) { out.bfs.push({ id, error: String(e) }); }
  await new Promise((r) => setTimeout(r, 350));
}
for (const u of [
  'http://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=tableCode:27&DataMartId=POP&Format=csv&c=2,3,6,8,10,12,14,16,17,18&s=_countryEnglishNameOrderBy:asc,refYear:desc,areaCode:asc',
  'https://data.un.org/Handlers/DownloadHandler.ashx?DataFilter=tableCode%3a27&DataMartId=POP&Format=csv',
  'https://data.un.org/Data.aspx?d=POP&f=tableCode%3a27',
]) {
  try { const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer()); out.un.push({ u, status: r.status, type: r.headers.get('content-type'), bytes: b.length, head: b.subarray(0, 600).toString('latin1'), links: [...b.toString('utf8').matchAll(/href="([^"]*(?:Download|csv|xml)[^"]*)"/gi)].map((m) => m[1]).slice(0, 20) }); if (r.headers.get('content-type')?.includes('zip') || b[0] === 0x50) writeFileSync('/tmp/unpop.zip', b); }
  catch (e) { out.un.push({ u, error: String(e) }); }
}
for (const ds of ['edat_aes_l21', 'edat_aes_l22', 'edat_aes_l23', 'educ_uoe_lang01', 'educ_uoe_lang02', 'educ_uoe_lang03', 'educ_uoe_lang04']) {
  try {
    const j = await (await fetch(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${ds}?geo=CH&lang=en`)).json();
    out.es.push({ ds, label: j.label, dims: j.id?.map((d) => ({ d, n: j.size[j.id.indexOf(d)], cats: Object.entries(j.dimension[d].category.label).slice(0, 40) })), err: j.error });
  } catch (e) { out.es.push({ ds, error: String(e) }); }
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
