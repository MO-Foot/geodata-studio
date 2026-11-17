// Scarica i cubi di dati USTAT in formato px (ZIP) per esaminarne la struttura; verifica le intestazioni CORS.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const CODES = 'SBA_01,SBA_02,SFPI_01,SEA_E_01,SEA_A_02,SEA_A_03,SEA_A_04,SEA_A_05,SEA_A_07,STATPOP_01,STATPOP_02,STATENT_01,STATENT_02,STATENT_03,STATENT_04,SHIS_01,SHIS_02,UDSC_01,UDSC_02,RSS_01,RSS_02,RSS_03,SDL_01,RIFOS_01,SCEN_01,RIFOS_02,POL_04,POL_03,POL_02,POL_01'.split(',');
mkdirSync('ustat', { recursive: true });
const report = [];
for (const c of CODES) {
  const url = `https://www3.ti.ch/DFE/DR/USTAT/allegati/cubo/cubi_${c}_px.zip`;
  try {
    const r = await fetch(url, { headers: { Origin: 'https://example.org' } });
    const buf = Buffer.from(await r.arrayBuffer());
    writeFileSync(`/tmp/${c}.zip`, buf);
    let files = '';
    try { files = execSync(`unzip -o -q /tmp/${c}.zip -d ustat/${c} && ls -la ustat/${c}`).toString(); } catch (e) { files = 'unzip fallito'; }
    report.push({ c, status: r.status, size: buf.length, acao: r.headers.get('access-control-allow-origin'), type: r.headers.get('content-type'), files });
  } catch (e) {
    report.push({ c, error: String(e) });
  }
}
writeFileSync('ustat/report.json', JSON.stringify(report, null, 1));
console.log(report.map((x) => `${x.c} ${x.status} ${x.size} cors=${x.acao}`).join('\n'));
