"""Dati UST sulle lingue (eseguito da GitHub Actions, niente CORS sui siti UST):
- lingue principali per Cantone (rilevazione strutturale, tabella Excel della serie annuale);
- regioni linguistiche dei Comuni (Raumgliederungen UST, colonna SPRGEB2020).
Uscita: dati/ustlingue/{catalog.json, L<n>.json, regioni.json}."""
import io, json, os, re, csv, urllib.request
import openpyxl

OUT = 'dati/ustlingue'
os.makedirs(OUT, exist_ok=True)
DAM = 'https://dam-api.bfs.admin.ch/hub/api/dam/assets'
SERIES_ID = 36399479  # «Lingue principali secondo la Grande Regione e il Cantone», serie dal 2010

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'GeoDataStudio/1.0', 'Accept': 'application/json, */*'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()

# versione attuale della serie (se l'UST ne pubblica una più recente con lo stesso numero d'ordine)
asset_id = SERIES_ID
try:
    meta = json.loads(get(f'{DAM}/{SERIES_ID}'))
    order = (meta.get('shop') or {}).get('orderNr')
    if order:
        base = re.sub(r'-\d{4}(-\d{4})?$', '', order)
        found = json.loads(get(f'{DAM}?orderNr={base}'))
        cur = [x for x in found.get('data', []) if x['bfs']['lifecycle']['code'] == 'CURRENT']
        if cur:
            asset_id = cur[0]['ids']['damId']
    print('serie', order, '→ asset', asset_id)
except Exception as e:
    print('metadati DAM non disponibili:', e)

CANTONS = ['Zürich', 'Bern', 'Luzern', 'Uri', 'Schwyz', 'Obwalden', 'Nidwalden', 'Glarus', 'Zug', 'Fribourg', 'Solothurn',
           'Basel-Stadt', 'Basel-Landschaft', 'Schaffhausen', 'Appenzell Ausserrhoden', 'Appenzell Innerrhoden', 'St. Gallen',
           'Graubünden', 'Aargau', 'Thurgau', 'Ticino', 'Vaud', 'Valais', 'Neuchâtel', 'Genève', 'Jura']
def geo_of(name):
    n = name.strip()
    if n == 'Totale':
        return 'CH'
    for i, c in enumerate(CANTONS):
        if n == c or n.startswith(c + ' /') or n.startswith(c + ' '):
            return f'ct:{i + 1}'
    return None

def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().strip('()')
    try:
        return float(s.replace("'", '').replace(' ', ''))
    except ValueError:
        return None  # «X»: stima basata su troppo poche osservazioni

wb = openpyxl.load_workbook(io.BytesIO(get(f'{DAM}/{asset_id}/master')), data_only=True, read_only=True)
langs = {}          # nome → indice
data = {}           # indice → misura → geo → anno → valore
for ws in wb.worksheets:
    if not re.fullmatch(r'\d{4}', ws.title.strip()):
        continue
    year = int(ws.title)
    rows = list(ws.iter_rows(values_only=True))
    head = next(i for i, r in enumerate(rows) if r and r[1] and 'Popolazione totale' in str(r[1]))
    names = rows[head]
    cols = [(c, str(names[c]).strip()) for c in range(2, len(names)) if names[c]]
    for r in rows[head + 2:]:
        if not r or not r[0]:
            continue
        g = geo_of(str(r[0]))
        if not g:
            continue
        tot = num(r[1])
        for c, lname in cols:
            k = langs.setdefault(lname, len(langs))
            n = num(r[c])
            d = data.setdefault(k, {'n': {}, 'pct': {}})
            if n is not None:
                d['n'].setdefault(g, {})[year] = round(n)
                if tot:
                    d['pct'].setdefault(g, {})[year] = round(n / tot * 100, 2)

def compact(m):
    out = {}
    for g, by in m.items():
        ys = sorted(by)
        out[g] = [ys[0]] + [by.get(y) for y in range(ys[0], ys[-1] + 1)]
    return out

catalog = []
for lname, k in langs.items():
    d = data.get(k, {'n': {}, 'pct': {}})
    with open(f'{OUT}/L{k}.json', 'w') as f:
        json.dump({'pct': compact(d['pct']), 'n': compact(d['n'])}, f, separators=(',', ':'))
    yrs = sorted({y for by in d['n'].values() for y in by})
    catalog.append({'code': f'L{k}', 'name': lname, 'years': [yrs[0], yrs[-1]] if yrs else None})
with open(f'{OUT}/catalog.json', 'w') as f:
    json.dump({'asset': asset_id, 'languages': catalog}, f, ensure_ascii=False)
print('lingue', len(catalog), [c['name'][:20] for c in catalog])

# regioni linguistiche dei Comuni
text = get('https://www.agvchapp.bfs.admin.ch/api/communes/levels?date=01-01-2025').decode('utf-8-sig')
geo = {}
for row in csv.DictReader(io.StringIO(text)):
    v = row.get('SPRGEB2020')
    if v and v.isdigit():
        geo[f"mun:{int(row['BfsCode'])}"] = int(v)
with open(f'{OUT}/regioni.json', 'w') as f:
    json.dump({'geo': geo}, f, separators=(',', ':'))
from collections import Counter
print('regioni linguistiche', len(geo), Counter(geo.values()))
