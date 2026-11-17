// Prepara i dati statici FAO (FAOSTAT, pacchetti completi) e ONU-WPP per l'app.
// Eseguito da GitHub Actions: i siti non permettono la lettura diretta dal browser (niente CORS)
// o richiedono un token. Uscita: cartella «dati/» (fao/, wpp/) con un catalogo e un file per voce.
import { execSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import countries from 'i18n-iso-countries';

const OUT = 'dati';
const only = (process.argv[2] ?? 'fao,wpp,syb').split(',');

/** Codice M49 ("'004", "4") → ISO3; aggregati principali con codici WB. */
const AGG = { '001': 'WLD' };
function m49(code) {
  const c = String(code).replace(/'/g, '').padStart(3, '0');
  if (AGG[c]) return AGG[c];
  return countries.numericToAlpha3(c) ?? null;
}
/** 4 cifre significative bastano per carte e grafici. */
const round = (v) => (v === 0 || !Number.isFinite(v) ? v : Number(v.toPrecision(4)));

function parseCsvLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur); return out;
}

async function download(url, file) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(file));
}

/** Serie compatte: { geo:{ ISO3:[primo anno, valore, valore|null, …] } } (anni consecutivi). */
function compact(map) {
  const geo = {};
  for (const [g, byY] of Object.entries(map)) {
    const ys = Object.keys(byY).map(Number).sort((a, b) => a - b);
    if (!ys.length) continue;
    const arr = [ys[0]];
    for (let y = ys[0]; y <= ys.at(-1); y++) arr.push(byY[y] ?? null);
    geo[g] = arr;
  }
  return { geo };
}

// ---------------- FAO ----------------
// by: 'element' → una voce di catalogo per elemento, si sceglie il prodotto; 'item' → una voce per item, si sceglie l'elemento.
const FAO = [
  { ds: 'QCL', file: 'Production_Crops_Livestock_E_All_Data_(Normalized).zip', by: 'element', theme: 'Agricoltura' },
  { ds: 'RL', file: 'Inputs_LandUse_E_All_Data_(Normalized).zip', by: 'item', theme: 'Territorio' },
  { ds: 'FS', file: 'Food_Security_Data_E_All_Data_(Normalized).zip', by: 'item', theme: 'Sicurezza alimentare' },
  // commercio: solo i prodotti più scambiati (valore delle esportazioni mondiali 2019-2023), per contenere il volume
  { ds: 'TCL', file: 'Trade_CropsLivestock_E_All_Data_(Normalized).zip', by: 'element', theme: 'Commercio agricolo', top: { element: '5922', n: 150 } },
];

async function fao() {
  const list = (await (await fetch('https://bulks-faostat.fao.org/production/datasets_E.json')).json()).Datasets.Dataset;
  const catalog = [];
  for (const cfg of FAO) {
    const meta = list.find((d) => d.DatasetCode === cfg.ds);
    const zip = `/tmp/${cfg.ds}.zip`;
    console.log('FAO', cfg.ds, meta?.FileSize);
    await download(meta?.FileLocation ?? `https://bulks-faostat.fao.org/production/${cfg.file}`, zip);
    const names = execSync(`unzip -Z1 ${zip}`).toString().split('\n');
    const main = names.find((n) => /All_Data_\(Normalized\)\.csv$/.test(n));
    const proc = spawn('unzip', ['-p', zip, main]);
    const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
    let head = null; const ix = {};
    // item → element → geo → year → value
    const data = new Map(); const items = new Map(); const elements = new Map();
    for await (const raw of rl) {
      const line = raw.replace(/^﻿/, '');
      if (!head) { head = parseCsvLine(line); head.forEach((h, i) => (ix[h] = i)); continue; }
      const f = parseCsvLine(line);
      const geo = m49(f[ix['Area Code (M49)']]);
      if (!geo) continue;
      const v = Number(f[ix['Value']]);
      if (f[ix['Value']] === '' || !Number.isFinite(v)) continue;
      const yRaw = f[ix['Year']];
      // medie triennali «2000-2002» → anno centrale
      const yr = /^\d{4}$/.test(yRaw) ? Number(yRaw) : /^(\d{4})-(\d{4})$/.test(yRaw) ? (Number(yRaw.slice(0, 4)) + Number(yRaw.slice(5))) / 2 : NaN;
      if (!Number.isFinite(yr)) continue;
      const it = f[ix['Item Code']]; const el = f[ix['Element Code']];
      items.set(it, f[ix['Item']]);
      const unit = f[ix['Unit']];
      if (!elements.has(el)) elements.set(el, { name: f[ix['Element']], units: new Set() });
      elements.get(el).units.add(unit);
      let a = data.get(it); if (!a) data.set(it, (a = new Map()));
      let b = a.get(el); if (!b) a.set(el, (b = { unit, geo: {} }));
      (b.geo[geo] ??= {})[yr] = round(v);
    }
    const dir = `${OUT}/fao/${cfg.ds}`; mkdirSync(dir, { recursive: true });
    const itemList = []; const pairs = {};
    let keep = null;
    if (cfg.top) {
      const score = [];
      for (const [it, byEl] of data) {
        const g = byEl.get(cfg.top.element)?.geo.WLD ?? {};
        score.push([it, [2019, 2020, 2021, 2022, 2023].reduce((s, y) => s + (g[y] ?? 0), 0)]);
      }
      keep = new Set(score.sort((a, b) => b[1] - a[1]).slice(0, cfg.top.n).map((x) => x[0]));
    }
    for (const [it, byEl] of data) {
      if (keep && !keep.has(it)) continue;
      const out = {}; let ok = false;
      for (const [el, b] of byEl) {
        if (Object.keys(b.geo).length < 15) continue; // poche nazioni: non serve per le carte
        out[el] = { unit: b.unit, ...compact(b.geo) }; ok = true;
        (pairs[el] ??= []).push(it);
      }
      if (!ok) continue;
      writeFileSync(`${dir}/${it}.json`, JSON.stringify(out));
      itemList.push({ code: it, name: items.get(it), elements: Object.keys(out) });
    }
    let yMin = Infinity, yMax = -Infinity;
    for (const byEl of data.values()) for (const b of byEl.values()) for (const g of Object.values(b.geo)) for (const y of Object.keys(g)) { yMin = Math.min(yMin, +y); yMax = Math.max(yMax, +y); }
    catalog.push({
      ds: cfg.ds, by: cfg.by, theme: cfg.theme, name: meta?.DatasetName, description: meta?.DatasetDescription, updated: meta?.DateUpdate,
      years: [yMin, yMax],
      elements: [...elements].filter(([c]) => pairs[c]).map(([code, e]) => ({ code, name: e.name, unit: [...e.units].join(' / '), items: pairs[code].length })),
      items: itemList.sort((a, b) => a.name.localeCompare(b.name)),
    });
    console.log(' ', cfg.ds, itemList.length, 'voci');
  }
  writeFileSync(`${OUT}/fao/catalog.json`, JSON.stringify(catalog));
}

// ---------------- ONU WPP ----------------
const WPP_URL = 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz';
async function wpp() {
  await download(WPP_URL, '/tmp/wpp.csv.gz');
  const proc = spawn('gunzip', ['-c', '/tmp/wpp.csv.gz']);
  const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
  let head = null; const ix = {}; const cols = []; const data = {}; const names = {};
  for await (const raw of rl) {
    const line = raw.replace(/^﻿/, '');
    if (!head) { head = parseCsvLine(line); head.forEach((h, i) => (ix[h] = i)); cols.push(...head.slice(ix['Time'] + 1)); continue; }
    const f = parseCsvLine(line);
    const iso = f[ix['ISO3_code']] || (f[ix['LocID']] === '900' ? 'WLD' : '');
    if (!iso) continue;
    names[iso] = f[ix['Location']];
    const y = Number(f[ix['Time']]);
    for (const c of cols) {
      const s = f[ix[c]]; if (s === '' || s == null) continue;
      const v = Number(s); if (!Number.isFinite(v)) continue;
      ((data[c] ??= {})[iso] ??= {})[y] = round(v);
    }
  }
  mkdirSync(`${OUT}/wpp`, { recursive: true });
  for (const c of cols) if (data[c]) writeFileSync(`${OUT}/wpp/${c}.json`, JSON.stringify(compact(data[c])));
  writeFileSync(`${OUT}/wpp/catalog.json`, JSON.stringify({ source: WPP_URL, columns: cols.filter((c) => data[c]) }));
  console.log('WPP', cols.length, 'colonne');
}

// ---------------- UNdata: tabelle dello Statistical Yearbook (CSV) ----------------
// Formato: riga titolo, poi intestazione «Region/Country/Area,,Year,Series,Value,Footnotes,Source».
async function syb() {
  const dir = `${OUT}/syb`; mkdirSync(dir, { recursive: true });
  const links = new Set();
  for (const p of ['https://data.un.org/legacy/', 'https://data.un.org/Default.aspx', 'https://data.un.org/']) {
    try {
      const h = await (await fetch(p)).text();
      for (const m of h.matchAll(/href="([^"]+\.csv)"/gi)) links.add(new URL(m[1].replace(/&amp;/g, '&'), p).href);
    } catch (e) { console.log('SYB pagina', p, String(e)); }
  }
  console.log('SYB', links.size, 'file CSV');
  const catalog = [];
  const series = new Map(); // nome serie → { table, unitHint, geo:{iso:{y:v}} }
  for (const url of links) {
    let text;
    try { const r = await fetch(url); if (!r.ok) { console.log('  ', r.status, url); continue; } text = await r.text(); } catch (e) { console.log('  ERR', url); continue; }
    const lines = text.replace(/^﻿/, '').split(/\r?\n/);
    const table = parseCsvLine(lines[0])[1] || parseCsvLine(lines[0])[0];
    const head = parseCsvLine(lines[1]);
    const iYear = head.findIndex((h) => /^year$/i.test(h.trim()));
    const iSeries = head.findIndex((h) => /^series$/i.test(h.trim()));
    const iValue = head.findIndex((h) => /^value$/i.test(h.trim()));
    const iSource = head.findIndex((h) => /^source$/i.test(h.trim()));
    if (iYear < 0 || iSeries < 0 || iValue < 0) { console.log('  formato?', url, head.join('|')); continue; }
    let n = 0;
    for (const line of lines.slice(2)) {
      if (!line.trim()) continue;
      const f = parseCsvLine(line);
      const geo = m49(f[0]);
      if (!geo) continue;
      const v = Number(String(f[iValue]).replace(/,/g, ''));
      const y = Number(f[iYear]);
      if (!Number.isFinite(v) || !Number.isFinite(y) || f[iValue] === '' || f[iValue] === '...') continue;
      const name = f[iSeries].trim();
      let s = series.get(name);
      if (!s) series.set(name, (s = { table, url, source: new Set(), geo: {} }));
      if (iSource >= 0 && f[iSource]) s.source.add(f[iSource].trim());
      (s.geo[geo] ??= {})[y] = round(v); n++;
    }
    console.log('  ', table, n);
  }
  for (const [name, s] of series) {
    const geos = Object.keys(s.geo).length;
    // i «principali partner commerciali» sono quote senza il nome del partner: non utili su una carta
    if (geos < 20 || /^Major trading partner/.test(name)) continue;
    // codice stabile ricavato dal nome della serie (FNV-1a)
    let h = 0x811c9dc5;
    for (const ch of name) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    const code = `U${h.toString(16).padStart(8, '0')}`;
    const years = [...new Set(Object.values(s.geo).flatMap((g) => Object.keys(g).map(Number)))].sort((a, b) => a - b);
    // anni sparsi (es. 2010, 2015, 2022): si salvano come elenco esplicito
    writeFileSync(`${dir}/${code}.json`, JSON.stringify({ years, geo: Object.fromEntries(Object.entries(s.geo).map(([g, byY]) => [g, years.map((y) => byY[y] ?? null)])) }));
    catalog.push({ code, name, table: s.table, url: s.url, sources: [...s.source].slice(0, 3), years: [years[0], years.at(-1)], nYears: years.length, geos });
  }
  writeFileSync(`${dir}/catalog.json`, JSON.stringify(catalog));
  console.log('SYB serie', catalog.length);
}

if (only.includes('fao')) await fao();
if (only.includes('wpp')) await wpp();
if (only.includes('syb')) await syb();
execSync(`du -sh ${OUT}/* ${OUT}/fao/* && find ${OUT} -type f | wc -l`, { stdio: 'inherit' });
