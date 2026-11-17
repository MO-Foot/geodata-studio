// Unisce i titoli inglesi (batches/bNN.json) e le traduzioni (tNN.txt, una riga per titolo, stesso ordine)
// in public/data/titoli-it.json. Si usano solo i blocchi già tradotti.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url).pathname;
const map = {};
for (const f of readdirSync(`${dir}batches`).sort()) {
  const n = f.match(/^b(\d+)\.json$/)?.[1];
  if (!n || !existsSync(`${dir}t${n}.txt`)) continue;
  const en = JSON.parse(readFileSync(`${dir}batches/${f}`, 'utf8'));
  const it = readFileSync(`${dir}t${n}.txt`, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  if (en.length !== it.length) throw new Error(`Blocco ${n}: ${en.length} titoli, ${it.length} traduzioni`);
  en.forEach((t, i) => (map[t] = it[i].trim()));
}
writeFileSync(new URL('../../public/data/titoli-it.json', import.meta.url), JSON.stringify(map));
console.log(Object.keys(map).length, 'titoli tradotti');
