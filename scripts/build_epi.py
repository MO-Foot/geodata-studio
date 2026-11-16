"""
Converte i file ufficiali dell'Environmental Performance Index 2026 (epi.yale.edu/downloads)
nel JSON usato da GeoData Studio (public/data/epi-2026.json).

Uso: python3 scripts/build_epi.py <epi2026results*.xlsx> <epi2026methods.xlsx>
Licenza dei dati: CC BY-NC-SA 4.0 — Wendling, Z. A., Emerson, J. W., Esty, D. C., de Sherbinin, A., Block, S., et al. (2026).
2026 Environmental Performance Index. New Haven, CT: Yale Center for Environmental Law & Policy. epi.yale.edu
"""
import json, sys, openpyxl

results, methods = sys.argv[1], sys.argv[2]
mw = openpyxl.load_workbook(methods, read_only=True, data_only=True)
weights = list(mw['Weights'].iter_rows(values_only=True))[1:]
var = {r[0]: r for r in list(mw['Variable attributes'].iter_rows(values_only=True))[1:] if r[0]}

components = []
for typ, tla, name, parent, _ic, _po, w_level, w_epi in weights:
    v = var.get(tla)
    components.append({
        'tla': tla, 'type': typ, 'name': name, 'parent': parent,
        'weightEpi': w_epi, 'weightLevel': w_level,
        'description': (v[3] if v else None),
        'rawUnits': (v[4] if v else None),
        'recentYear': (str(v[15]) if v and v[15] is not None else None),
        'baselineYear': (str(v[16]) if v and v[16] is not None else None),
    })

rw = openpyxl.load_workbook(results, read_only=True, data_only=True)
rows = list(rw['data'].iter_rows(values_only=True))
h = rows[0]
idx = {c: i for i, c in enumerate(h)}
def num(x):
    return round(float(x), 2) if isinstance(x, (int, float)) else None

values, names, world = {}, {}, {}
for c in components:
    t = c['tla']
    values[t] = {}
    for r in rows[1:]:
        iso = r[idx['iso']]
        names[iso] = r[idx['country']]
        new, chg, rank = (num(r[idx[f'{t}.{s}']]) for s in ('new', 'chg', 'rank'))
        if new is None and chg is None:
            continue
        values[t][iso] = [new, chg, int(rank) if rank is not None else None]
    wm = num(rows[1][idx[f'{t}.wld.mean']])
    if wm is not None:
        world[t] = wm

out = {
    'edition': 2026,
    'sourceFile': results.split('/')[-1],
    'countries': names,
    'components': components,
    'values': values,
    'world': world,
}
json.dump(out, open('public/data/epi-2026.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(names), 'paesi,', len(components), 'componenti')
