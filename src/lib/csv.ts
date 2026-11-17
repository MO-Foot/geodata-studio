/** Una riga CSV (virgole, campi tra virgolette con "" come virgoletta). */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Testo CSV → intestazione e righe. */
export function parseCsv(text: string): { head: string[]; rows: string[][] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.length);
  return { head: parseCsvLine(lines[0] ?? ''), rows: lines.slice(1).map(parseCsvLine) };
}
