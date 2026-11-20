# Stampa le prime righe dei fogli Excel scaricati dalla sonda.
import openpyxl, sys
out = open('pagine/xlsx.txt', 'w')
for f in ['/tmp/serie.xlsx', '/tmp/anno.xlsx']:
    try:
        wb = openpyxl.load_workbook(f, data_only=True, read_only=True)
    except Exception as e:
        out.write(f'{f} ERR {e}\n'); continue
    for ws in wb.worksheets[:6]:
        out.write(f'===== {f} :: {ws.title}\n')
        for i, row in enumerate(ws.iter_rows(values_only=True)):
            if i > 45: break
            out.write(' | '.join('' if v is None else str(v)[:28] for v in row[:16]) + '\n')
