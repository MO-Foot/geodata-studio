// Sonda: struttura e dati di alcuni dataflow OCSE (GitHub Actions).
import { writeFileSync } from 'node:fs';
const SJ = 'application/vnd.sdmx.structure+json; version=1.0; charset=utf-8';
const B = 'https://sdmx.oecd.org/public/rest';
const FLOWS = ['OECD.ENV.EPI,DSD_MUNW@DF_MUNW,1.0', 'OECD.CFE.EDS,DSD_REG_DEMO@DF_DENSITY,2.4', 'OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0', 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_CLS,1.1'];
const out = [];
async function get(u, accept) {
  const t0 = Date.now();
  const r = await fetch(u, { headers: { Accept: accept, 'Accept-Language': 'en', Origin: 'https://example.org' } });
  const text = await r.text();
  return { u, status: r.status, ms: Date.now() - t0, cors: r.headers.get('access-control-allow-origin'), bytes: text.length, text };
}
for (const f of FLOWS) {
  const [a, id, v] = f.split(',');
  const s = await get(`${B}/dataflow/${a}/${id}/${v}?references=all&detail=referencepartial`, SJ);
  let cond = null;
  try {
    const j = JSON.parse(s.text).data;
    const dsd = j.dataStructures[0];
    cond = {
      keys: Object.keys(j),
      dims: dsd.dataStructureComponents.dimensionList.dimensions.map((d) => ({ id: d.id, pos: d.position, enum: d.localRepresentation?.enumeration, name: d.name })),
      time: dsd.dataStructureComponents.dimensionList.timeDimensions?.map((d) => d.id),
      attrs: dsd.dataStructureComponents.attributeList?.attributes?.map((x) => x.id),
      codelists: (j.codelists ?? []).map((c) => ({ id: c.id, agency: c.agencyID, n: c.codes?.length, sample: c.codes?.slice(0, 6).map((k) => [k.id, k.name]) })),
      constraints: (j.contentConstraints ?? []).map((c) => ({ id: c.id, type: c.type, regions: c.cubeRegions?.map((r) => r.keyValues?.map((k) => [k.id, k.values?.length, k.values?.slice(0, 8)])) })),
      flowName: j.dataflows?.[0]?.name, flowDesc: (j.dataflows?.[0]?.description ?? '').slice(0, 300),
    };
  } catch (e) { cond = { error: String(e), head: s.text.slice(0, 500) }; }
  out.push({ flow: f, structure: { status: s.status, ms: s.ms, bytes: s.bytes, cors: s.cors }, cond });
  const d = await get(`${B}/data/${f}/all?startPeriod=2022&dimensionAtObservation=AllDimensions&format=csvfile`, '*/*');
  out.push({ flow: f, data: { status: d.status, ms: d.ms, bytes: d.bytes, cors: d.cors, head: d.text.slice(0, 1500) } });
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out).slice(0, 2000));
