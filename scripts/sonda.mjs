// Sonda: tabelle USTAT «Regioni e comuni» (popolazione) e definizione di regioni, sub-regioni e comprensori.
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = 'https://www3.ti.ch/DFE/DR/USTAT/';
mkdirSync('pagine', { recursive: true });
const out = [];
for (const t of ['T_010202_020', 'T_010202_030', 'T_010202_040']) {
  const r = await fetch(`${BASE}allegati/tabella/${t}.xlsx`);
  const b = Buffer.from(await r.arrayBuffer());
  writeFileSync(`pagine/${t}.xlsx`, b);
  out.push({ t, status: r.status, bytes: b.length, cors: r.headers.get('access-control-allow-origin') });
}
for (const reg of [1, 2, 3, 4, 5]) {
  const r = await fetch(`${BASE}index.php?fuseaction=definizioni.comuni-regioni&regione=${reg}`);
  const h = await r.text();
  writeFileSync(`pagine/regione_${reg}.html`, h);
  out.push({ reg, status: r.status, bytes: h.length });
}
// pagina con l'elenco delle tabelle (per trovare altre tabelle «Regioni e comuni»)
for (const [p2, p3, pro] of [[61, 65, 64], [61, 66, 65], [62, 68, 67]]) {
  const r = await fetch(`${BASE}index.php?fuseaction=temi.dati&p1=33&p2=${p2}&p3=${p3}&proId=${pro}&t=1`);
  writeFileSync(`pagine/temi_${p2}_${p3}_${pro}.html`, await r.text());
}
writeFileSync('sonda.json', JSON.stringify(out, null, 1));
