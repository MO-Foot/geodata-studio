// Sonda: registra le risposte OCSE (struttura e dati con le categorie predefinite) per le prove locali.
import { mkdirSync, writeFileSync } from 'node:fs';
const SJ = 'application/vnd.sdmx.structure+json; version=1.0; charset=utf-8';
const B = 'https://sdmx.oecd.org/public/rest';
const T = [
  ['MUNW', 'OECD.ENV.EPI,DSD_MUNW@DF_MUNW,1.0', { MEASURE: 'MUNICIPAL', UNIT_MEASURE: 'KG_PS' }],
  ['LFS', 'OECD.ELS.SAE,DSD_LFS@DF_LFS_INDIC,1.1', { MEASURE: 'UNE_RATE', UNIT_MEASURE: 'PT_LF_SUB', SEX: '_T', AGE: 'Y15T64', LABOUR_FORCE_STATUS: 'UNE' }],
  ['REG_DENS', 'OECD.CFE.EDS,DSD_REG_DEMO@DF_DENSITY,2.4', { MEASURE: 'POP', UNIT_MEASURE: 'PS_KM2', AGE: '_T', SEX: '_T' }],
  ['EAG_CLASS', 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_CLS,1.1', { EDUCATION_LEV: 'ISCED11_2', INST_TYPE_EDU: 'INST_EDU' }],
  ['GHG', 'OECD.ENV.EPI,DSD_AIR_GHG@DF_AIR_GHG,1.0', { POLLUTANT: 'GHG', MEASURE: '_T', UNIT_MEASURE: 'KG_CO2E_PS' }],
];
mkdirSync('oecd', { recursive: true });
const log = [];
for (const [alias, ref, def] of T) {
  const [a, id, v] = ref.split(',');
  const sr = await fetch(`${B}/dataflow/${a}/${id}/${v}?references=all&detail=referencepartial`, { headers: { Accept: SJ, 'Accept-Language': 'en' } });
  const stext = await sr.text();
  writeFileSync(`oecd/${alias}.structure.json`, stext);
  const j = JSON.parse(stext).data;
  const actual = (j.contentConstraints ?? []).find((c) => c.type === 'Actual');
  const avail = Object.fromEntries((actual?.cubeRegions?.[0]?.keyValues ?? []).map((k) => [k.id, k.values ?? []]));
  const dims = j.dataStructures[0].dataStructureComponents.dimensionList.dimensions.sort((x, y) => x.position - y.position);
  const key = dims.map((d) => {
    if (['REF_AREA', 'TIME_PERIOD', 'TERRITORIAL_LEVEL'].includes(d.id)) return '';
    const ids = avail[d.id] ?? [];
    if (def[d.id] && ids.includes(def[d.id])) return def[d.id];
    for (const c of ['_T', 'A', '_Z']) if (ids.includes(c)) return c;
    return ids[0] ?? '';
  }).join('.');
  const url = `${B}/data/${ref}/${key}?startPeriod=1990&dimensionAtObservation=AllDimensions&format=csvfile`;
  const dr = await fetch(url, { headers: { Accept: 'application/vnd.sdmx.data+csv; charset=utf-8', 'Accept-Language': 'en' } });
  const dtext = await dr.text();
  writeFileSync(`oecd/${alias}.data.csv`, dtext);
  log.push({ alias, key, url, status: dr.status, bytes: dtext.length, sstatus: sr.status, sbytes: stext.length });
  await new Promise((r) => setTimeout(r, 4000));
}
writeFileSync('oecd/log.json', JSON.stringify(log, null, 1));
writeFileSync('sonda.json', JSON.stringify(log, null, 1));
