import { strFromU8, unzipSync } from 'fflate';

/** Lettore minimo di file Excel (.xlsx): fogli come righe di celle (testo o numero), senza formattazione. */
export type Cell = string | number | null;
export interface Sheet { name: string; rows: Cell[][] }

const unxml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

/** Testo di un elemento con eventuali «run» di formattazione (<r><t>…</t></r>). */
const textOf = (xml: string) => unxml([...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => m[1]).join(''));

function colIndex(ref: string) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function readXlsx(data: Uint8Array): Sheet[] {
  const files = unzipSync(data);
  const get = (p: string) => (files[p] ? strFromU8(files[p]) : '');
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  // nomi dei fogli e relativi file
  const rels = new Map([...get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)].map((m) => {
    const id = m[0].match(/Id="([^"]+)"/)?.[1] ?? '';
    const target = m[0].match(/Target="([^"]+)"/)?.[1] ?? '';
    return [id, target.replace(/^\/?(xl\/)?/, 'xl/')];
  }));
  const sheets: Sheet[] = [];
  for (const m of get('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)) {
    const name = unxml(m[0].match(/name="([^"]*)"/)?.[1] ?? '');
    const rid = m[0].match(/r:id="([^"]+)"/)?.[1] ?? '';
    const xml = get(rels.get(rid) ?? '');
    const rows: Cell[][] = [];
    for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ri = Number(r[1].match(/r="(\d+)"/)?.[1] ?? rows.length + 1) - 1;
      const row: Cell[] = [];
      for (const c of (r[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1];
        const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1];
        if (!ref || !c[2]) continue;
        const t = attrs.match(/t="([^"]+)"/)?.[1];
        const v = c[2].match(/<v>([^<]*)<\/v>/)?.[1];
        let val: Cell = null;
        if (t === 's') val = v != null ? shared[Number(v)] ?? null : null;
        else if (t === 'inlineStr') val = textOf(c[2]);
        else if (t === 'str' || t === 'e') val = v != null ? unxml(v) : null;
        else if (t === 'b') val = v != null ? Number(v) : null;
        else if (v != null && v !== '') val = Number(v);
        if (typeof val === 'number' && !Number.isFinite(val)) val = null;
        row[colIndex(ref)] = val;
      }
      rows[ri] = row;
    }
    for (let i = 0; i < rows.length; i++) rows[i] ??= [];
    sheets.push({ name, rows });
  }
  return sheets;
}
