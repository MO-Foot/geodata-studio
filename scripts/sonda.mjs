// Sonda: verifica degli indicatori Eurostat sulle lingue (stessa richiesta dell'app).
import { writeFileSync } from 'node:fs';
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
const DEFS = [
  ['ES.LANG0', 'edat_aes_l21', { n_lang: '0', sex: 'T', age: 'Y25-64', unit: 'PC' }],
  ['ES.LANG3', 'edat_aes_l21', { n_lang: 'GE3', sex: 'T', age: 'Y25-64', unit: 'PC' }],
  ['ES.LANGAVG2', 'educ_uoe_lang03', { isced11: 'ED2', unit: 'NR' }],
  ['ES.LANG.ENG', 'educ_uoe_lang01', { language: 'ENG', isced11: 'ED2', unit: 'PC' }],
  ['ES.LANG.ITA', 'educ_uoe_lang01', { language: 'ITA', isced11: 'ED2', unit: 'PC' }],
];
const out = [];
for (const [code, ds, f] of DEFS) {
  const q = new URLSearchParams({ format: 'JSON', lang: 'EN', sinceTimePeriod: '2000' });
  for (const [k, v] of Object.entries(f)) q.append(k, v);
  const r = await fetch(`${API}${ds}?${q}`);
  const j = await r.json();
  if (j.error) { out.push({ code, error: j.error }); continue; }
  const geos = Object.keys(j.dimension.geo.category.index);
  const times = Object.keys(j.dimension.time.category.index);
  const size = j.size; const ids = j.id;
  const gi = ids.indexOf('geo'), ti = ids.indexOf('time');
  const stride = (k) => size.slice(k + 1).reduce((a, b) => a * b, 1);
  const val = (g, t) => j.value[String(j.dimension.geo.category.index[g] * stride(gi) + j.dimension.time.category.index[t] * stride(ti))];
  const last = times.at(-1);
  const pick = ['CH', 'IT', 'DE', 'FR', 'AT', 'LU'].map((g) => [g, geos.includes(g) ? times.map((t) => val(g, t)).filter((v) => v != null).slice(-2) : 'n.d.']);
  out.push({ code, n: Object.keys(j.value).length, geos: geos.length, times, last, pick });
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
