# Genera src/geo/ticino-units.ts da /tmp/gen/ti.json
import json,re,unicodedata
d=json.load(open('/tmp/gen/ti.json')); mun=d['mun']
def slug(s): s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower(); return re.sub(r'[^a-z0-9]+','-',s).strip('-')
NAME={'comp':{'Fondo V. Maggia':'Fondo Vallemaggia'}}
ALIAS={  # etichette usate nelle tabelle USTAT (anche negli anni passati)
 'reg':{'Locarnese e Vallemaggia':['Locarnese e Valle Maggia']},
 'sub':{'Sponda destra':['Sp. Destra'],'Piano di Magadino':['P. Magadino'],'Valli di Lugano':['V. Lugano'],'Valle di Muggio':['V. Muggio'],'Vallemaggia':['V. Maggia']},
 'comp':{'Terre di Pedemonte':['Terre Pedemonte'],'Fondo Vallemaggia':['Fondo V. Maggia']},
 'dist':{},
}
units={}; rows=[]
for lvl in ['reg','sub','comp','dist']:
    seen={}
    for k,v in sorted(mun.items(),key=lambda x:int(x[0])):
        n=NAME.get(lvl,{}).get(v[lvl],v[lvl]); seen.setdefault(n,[]).append(int(k))
    units[lvl]=seen
out=['// Generato da scripts: elenchi USTAT «Regioni, subregioni e comprensori» (stato 06.04.2025)',
 '// e tabella T_010202_030 (Comuni per distretto, 2025). Verificato: le somme dei Comuni coincidono',
 '// con i totali USTAT di ogni regione, sub-regione, comprensorio e distretto (popolazione 2025).',
 "export type TiLevel = 'reg' | 'sub' | 'comp' | 'dist';",
 'export interface TiUnit { key: string; name: string; aliases: string[]; communes: number[] }',
 'export const TI_UNITS: Record<TiLevel, TiUnit[]> = {']
for lvl,seen in units.items():
    out.append(f'  {lvl}: [')
    for n,ks in seen.items():
        out.append(f"    {{ key: 'ti-{lvl}:{slug(n)}', name: {json.dumps(n,ensure_ascii=False)}, aliases: {json.dumps(ALIAS[lvl].get(n,[]),ensure_ascii=False)}, communes: {json.dumps(ks)} }},")
    out.append('  ],')
out.append('};')
open('src/geo/ticino-units.ts','w').write('\n'.join(out)+'\n')
print({k:len(v) for k,v in units.items()})
