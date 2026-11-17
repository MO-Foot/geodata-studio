// Sonda: dimensioni disponibili dei dataflow OCSE scelti (GitHub Actions).
import { writeFileSync } from 'node:fs';
const SJ = 'application/vnd.sdmx.structure+json; version=1.0; charset=utf-8';
const B = 'https://sdmx.oecd.org/public/rest';
const FLOWS = `OECD.EDU.IMEP,DSD_EAG_UOE_FIN@DF_UOE_INDIC_FIN_GDP,1.0
OECD.EDU.IMEP,DSD_EAG_UOE_FIN@DF_UOE_INDIC_FIN_PERSTUD,3.2
OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_CLS,1.1
OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_STR,1.1
OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_AGE,1.1
OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_STUD@DF_UOE_NF_ENRL_RATE,1.1
OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_STUD@DF_UOE_NF_SHARE_MOB,1.1
OECD.EDU.IMEP,DSD_EAG_LSO_EA@DF_LSO_NEAC_DISTR_EA,1.0
OECD.EDU.IMEP,DSD_EAG_LSO_EA@DF_LSO_TRANS,1.0
OECD.EDU.IMEP,DSD_EAG_SAL_ACT@DF_TCH,2.1
OECD.EDU.IMEP,DSD_EAG_IT@DF_EAG_IT_ISCED,1.1
OECD.EDU.ECS,DSD_TALIS@DF_TALIS,1.0
OECD.ENV.EPI,DSD_AIR_GHG@DF_AIR_GHG,1.0
OECD.ENV.EPI,DSD_MUNW@DF_MUNW,1.0
OECD.ENV.EPI,DSD_GG@DF_GREEN_GROWTH,1.2
OECD.ENV.EPI,DSD_EWASTE@DF_EWASTE,1.0
OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0
OECD.ELS.SAE,DSD_EARNINGS@GENDER_WAGE_GAP,1.1
OECD.ELS.SAE,DSD_LFS@DF_LFS_INDIC,1.1
OECD.SDD.NAD,DSD_NAMAIN10@DF_TABLE1_EXPENDITURE_HCPC,2.0
OECD.WISE.INE,DSD_WISE_IDD@DF_IDD,1.0
OECD.ELS.HD,DSD_HEALTH_STAT@DF_LE,1.1
OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0
OECD.CFE.EDS,DSD_REG_DEMO@DF_POP_BROAD,2.4
OECD.CFE.EDS,DSD_REG_DEMO@DF_DENSITY,2.4
OECD.CFE.EDS,DSD_REG_DEMO@DF_LIFE_EXP,2.4
OECD.CFE.EDS,DSD_REG_DEMO@DF_FERTILITY,2.4
OECD.CFE.EDS,DSD_REG_MIGRANT@DF_MIGR_STOCK,1.0
OECD.CFE.EDS,DSD_REG_ECO@DF_GDP,2.4
OECD.CFE.EDS,DSD_REG_LAB@DF_RATES,2.4
OECD.CFE.EDS,DSD_REG_EDU@DF_ATTAIN,2.5
OECD.CFE.EDS,DSD_REG_TOUR@DF_TOUR_NIGHT,1.1
OECD.CFE.EDS,DSD_REG_SOC@DF_VEH,2.4
OECD.CFE.EDS,DSD_REG_SOC@DF_BROADBAND,2.4
OECD.CFE.EDS,DSD_REG_ENV@DF_AIR_POLLUT,3.0
OECD.CFE.EDS,DSD_REG_CLIM@DF_GHG,2.4
OECD.CFE.EDS,DSD_REG_CLIM@DF_AIR_TEMP,2.5`.split('\n');
const out = [];
for (const f of FLOWS) {
  const [a, id, v] = f.split(',');
  try {
    const r = await fetch(`${B}/dataflow/${a}/${id}/${v}?references=all&detail=referencepartial`, { headers: { Accept: SJ, 'Accept-Language': 'en' } });
    const j = (await r.json()).data;
    const dsd = j.dataStructures[0];
    const concepts = Object.fromEntries((j.conceptSchemes ?? []).flatMap((c) => c.concepts ?? []).map((c) => [c.id, c.name]));
    const cls = Object.fromEntries((j.codelists ?? []).map((c) => [c.id, Object.fromEntries((c.codes ?? []).map((k) => [k.id, k.name]))]));
    const actual = (j.contentConstraints ?? []).find((c) => c.type === 'Actual');
    const avail = Object.fromEntries((actual?.cubeRegions?.[0]?.keyValues ?? []).map((k) => [k.id, k.values]));
    const dims = dsd.dataStructureComponents.dimensionList.dimensions.map((d) => {
      const cl = d.localRepresentation?.enumeration?.match(/Codelist=[^:]+:([^(]+)/)?.[1];
      const vals = avail[d.id] ?? [];
      return { id: d.id, concept: concepts[d.id], n: vals.length, values: d.id === 'REF_AREA' ? vals.slice(0, 5) : vals.slice(0, 40).map((x) => [x, cls[cl]?.[x]]) };
    });
    const tp = actual?.cubeRegions?.[0]?.keyValues?.find((k) => k.id === 'TIME_PERIOD');
    out.push({ f, name: j.dataflows?.[0]?.name, dims, time: tp?.timeRange ?? null, est: dims.filter((d) => d.id !== 'REF_AREA').reduce((p, d) => p * Math.max(1, d.n), 1) });
  } catch (e) { out.push({ f, error: String(e) }); }
  await new Promise((res) => setTimeout(res, 1500));
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
