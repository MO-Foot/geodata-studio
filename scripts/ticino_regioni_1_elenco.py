# Legge le pagine USTAT delle regioni (scaricate dalla sonda) e la tabella T_010202_030; scrive /tmp/gen/ti.json
import re,html,json,sys,openpyxl
P='/tmp/sonda/pagine/'
REG={1:'Tre Valli',2:'Bellinzonese',3:'Locarnese e Vallemaggia',4:'Luganese',5:'Mendrisiotto'}
mun={}  # id -> dict
for r,rname in REG.items():
    h=open(f'{P}regione_{r}.html',encoding='utf-8',errors='replace').read()
    t=re.sub(r'<script.*?</script>','',h,flags=re.S); t=html.unescape(re.sub(r'<[^>]+>','\n',t))
    L=[l.strip() for l in t.split('\n') if l.strip()]
    i=next(k for k,l in enumerate(L) if 'comuni nella regione' in l)
    j=next(k for k in range(i,len(L)) if L[k].startswith('Aggregati il') or L[k]=='Altre informazioni')
    sub=comp=None
    for l in L[i+1:j]:
        m=re.match(r'^Sub-regione: (.+)$',l)
        if m: sub=m.group(1); comp=None; continue
        if l=='Comprensori' or l.startswith('('): continue
        m=re.match(r'^(\d{4}) (.+)$',l)
        if m: mun[int(m.group(1))]=dict(name=m.group(2),reg=rname,sub=sub,comp=comp); continue
        comp=l
wb=openpyxl.load_workbook(P+'T_010202_030.xlsx',data_only=True); ws=wb['2025']
dist=None; pop={}; agg={}
for row in ws.iter_rows(values_only=True):
    a,b,c=row[0],row[1],row[2]
    if isinstance(a,str) and a.startswith('Distretto di '): dist=a[13:]; continue
    if isinstance(a,str):
        m=re.match(r'^(\d{4}) (.+)$',a)
        if m and dist:
            k=int(m.group(1)); pop[k]=c
            if k not in mun: print('MANCA nel elenco regioni',k,a,file=sys.stderr); continue
            mun[k]['dist']=dist; continue
        if a.startswith(('Regione ','Sub-Regione ','Distretto')) or a=='Ticino': agg[a]=c
    if isinstance(b,str) and b.startswith('Compr. '): agg[b]=c
    if isinstance(a,str) and not a[0].isdigit(): dist = dist if a.startswith('Distretto') else (None if a in ('Distretti',) else dist)
print(len(mun),'comuni; con distretto:',sum('dist' in v for v in mun.values()),file=sys.stderr)
json.dump(dict(mun=mun,pop=pop,agg=agg),open('/tmp/gen/ti.json','w'),ensure_ascii=False,indent=0)
