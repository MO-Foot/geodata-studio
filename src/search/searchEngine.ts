import type { IndicatorMeta } from '../providers/types';
import { DICTIONARY, STOPWORDS } from './dictionary-it';

/** Indicatori di riferimento: ricevono una leggera precedenza SE presenti nel catalogo. */
export const CORE_CODES = [
  'SP.POP.TOTL', 'SP.POP.GROW', 'EN.POP.DNST', 'SP.URB.TOTL.IN.ZS', 'SP.RUR.TOTL.ZS', 'SP.DYN.TFRT.IN',
  'SP.DYN.LE00.IN', 'SP.DYN.CBRT.IN', 'SP.DYN.CDRT.IN', 'SP.DYN.IMRT.IN', 'SP.POP.65UP.TO.ZS', 'SP.POP.0014.TO.ZS',
  'NY.GDP.MKTP.CD', 'NY.GDP.PCAP.CD', 'NY.GDP.PCAP.PP.CD', 'NY.GNP.PCAP.CD', 'NY.GDP.MKTP.KD.ZG', 'SI.POV.GINI',
  'SI.POV.DDAY', 'SL.UEM.TOTL.ZS', 'NV.AGR.TOTL.ZS', 'NV.IND.TOTL.ZS', 'NV.SRV.TOTL.ZS', 'SL.AGR.EMPL.ZS',
  'NE.EXP.GNFS.ZS', 'NE.IMP.GNFS.ZS', 'NE.TRD.GNFS.ZS', 'EG.ELC.ACCS.ZS', 'EG.FEC.RNEW.ZS', 'EG.USE.PCAP.KG.OE',
  'AG.LND.FRST.ZS', 'AG.LND.ARBL.ZS', 'SE.ADT.LITR.ZS', 'SE.PRM.ENRR', 'SE.SEC.ENRR', 'SH.DYN.MORT',
  'IT.NET.USER.ZS', 'SM.POP.NETM', 'SM.POP.REFG', 'SM.POP.TOTL.ZS', 'SH.H2O.BASW.ZS', 'SH.STA.BASS.ZS',
];
const CORE = new Set(CORE_CODES);

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%&.\- ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Prepara il testo per la ricerca per "inizio di parola". */
function prep(s: string): string {
  return ' ' + normalize(s).replace(/[.\-]/g, ' ') + ' ';
}

interface Term {
  text: string;
  weight: number;
}
export interface Concept {
  label: string;
  terms: Term[];
}

export interface IndexedIndicator {
  meta: IndicatorMeta;
  /** Nome senza le parti tra parentesi (di solito l'unità di misura). */
  core: string;
  name: string;
  topics: string;
  desc: string;
}

export function buildIndex(catalog: IndicatorMeta[]): IndexedIndicator[] {
  return catalog.map((meta) => ({
    meta,
    core: prep(meta.name.replace(/\([^)]*\)/g, ' ')),
    name: prep(meta.name),
    topics: prep([...meta.topics, ...(meta.keywords ?? [])].join(' ')),
    desc: prep(meta.description),
  }));
}

/** Trasforma la query in "concetti": ciascuno è soddisfatto da uno qualsiasi dei suoi termini. */
export function parseQuery(query: string): Concept[] {
  let q = ' ' + normalize(query) + ' ';
  const concepts: Concept[] = [];

  // 1. Espressioni di più parole del dizionario (es. "pro capite", "gas serra")
  for (const e of DICTIONARY) {
    for (const stem of e.it.filter((s) => s.includes(' '))) {
      const re = new RegExp(` ${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\S*`);
      if (re.test(q)) {
        concepts.push(toConcept(stem, e));
        q = q.replace(re, ' ');
      }
    }
  }

  // 2. Parole singole
  const tokens = q.split(' ').filter((t) => t && !STOPWORDS.has(t));
  for (const tok of tokens) {
    const entries = DICTIONARY.filter((e) => e.it.some((stem) => !stem.includes(' ') && tok.startsWith(stem)));
    const concept: Concept = { label: tok, terms: [] };
    for (const e of entries) concept.terms.push(...toConcept(tok, e).terms);
    // La parola stessa (utile per query in inglese o sigle come "gdp", "co2")
    if (tok.length >= 2) concept.terms.push({ text: tok.replace(/[.\-]/g, ' '), weight: 1 });
    concepts.push(concept);
  }
  return concepts;
}

function toConcept(label: string, e: (typeof DICTIONARY)[number]): Concept {
  return {
    label,
    terms: [
      ...e.en.map((t) => ({ text: normalize(t).replace(/[.\-]/g, ' '), weight: 1 })),
      ...(e.related ?? []).map((t) => ({ text: normalize(t).replace(/[.\-]/g, ' '), weight: 0.35 })),
    ],
  };
}

function scoreConcept(item: IndexedIndicator, c: Concept): number {
  let best = 0;
  for (const t of c.terms) {
    const needle = ' ' + t.text;
    let s = 0;
    if (item.core.includes(needle)) s = 10;
    else if (item.name.includes(needle)) s = 3.5;
    else if (item.topics.includes(needle)) s = 3;
    else if (item.desc.includes(needle)) s = 1.5;
    best = Math.max(best, s * t.weight);
  }
  return best;
}

export interface SearchHit {
  meta: IndicatorMeta;
  score: number;
  matched: number;
  total: number;
}

const CODE_RE = /^[a-z0-9]{2,}(\.[a-z0-9]+)+$/i;

export function search(index: IndexedIndicator[], query: string, limit = 200): SearchHit[] {
  const raw = query.trim();
  if (!raw) return [];

  // Ricerca per codice esatto o prefisso (es. "SP.POP")
  if (CODE_RE.test(raw)) {
    const up = raw.toUpperCase();
    const byCode = index
      .filter((i) => i.meta.code.toUpperCase().startsWith(up))
      .map((i) => ({ meta: i.meta, score: i.meta.code.toUpperCase() === up ? 1000 : 500, matched: 1, total: 1 }));
    if (byCode.length) return byCode.sort((a, b) => b.score - a.score || a.meta.code.localeCompare(b.meta.code)).slice(0, limit);
  }

  const concepts = parseQuery(raw);
  if (!concepts.length) return [];

  const hits: SearchHit[] = [];
  for (const item of index) {
    let score = 0;
    let matched = 0;
    for (const c of concepts) {
      const s = scoreConcept(item, c);
      if (s > 0) matched++;
      score += s;
    }
    if (!matched) continue;
    if (CORE.has(item.meta.code)) score += 6;
    score -= item.meta.name.length / 60; // a parità di pertinenza, prima i nomi più semplici
    hits.push({ meta: item.meta, score, matched, total: concepts.length });
  }
  hits.sort((a, b) => b.matched - a.matched || b.score - a.score);

  // Se esistono risultati che soddisfano tutti i concetti, si mostrano solo quelli
  const full = hits.filter((h) => h.matched === h.total);
  return (full.length >= 3 ? full : hits).slice(0, limit);
}
