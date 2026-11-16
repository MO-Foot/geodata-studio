import type { IndicatorMeta } from '../providers/types';

/**
 * Siti istituzionali segnalati dal gruppo di materia (esperti di geografia, Canton Ticino).
 * Sono siti di pubblicazioni e approfondimenti, non banche dati: non alimentano carte e grafici,
 * ma vengono proposti accanto agli indicatori dei temi corrispondenti.
 */
export type ExpertTheme = 'territorio' | 'ambiente' | 'energia' | 'trasporti' | 'sostenibilita' | 'popolazione' | 'economia' | 'attualita';

export const THEME_LABELS: Record<ExpertTheme, string> = {
  territorio: 'Territorio',
  ambiente: 'Ambiente e clima',
  energia: 'Energia',
  trasporti: 'Trasporti e comunicazioni',
  sostenibilita: 'Agenda 2030',
  popolazione: 'Popolazione e società',
  economia: 'Economia',
  attualita: 'Attualità svizzera',
};

export interface ExpertLink {
  id: string;
  organization: string;
  title: string;
  url: string;
  scope: 'Ticino' | 'Svizzera' | 'Europa' | 'Mondo';
  description: string;
  themes: ExpertTheme[];
}

export const EXPERT_LINKS: ExpertLink[] = [
  {
    id: 'ti-dt',
    organization: 'Cantone Ticino — Dipartimento del territorio',
    title: 'Pubblicazioni del Dipartimento del territorio',
    url: 'https://www4.ti.ch/dt/cosa-facciamo/pubblicazioni/',
    scope: 'Ticino',
    description: 'Rapporti e opuscoli cantonali su pianificazione, ambiente, mobilità e paesaggio del Ticino.',
    themes: ['territorio', 'ambiente', 'trasporti'],
  },
  {
    id: 'datec',
    organization: 'Confederazione — DATEC',
    title: "Dipartimento federale dell'ambiente, dei trasporti, dell'energia e delle comunicazioni",
    url: 'https://www.uvek.admin.ch/uvek/it/home.html',
    scope: 'Svizzera',
    description: 'Comunicati, dossier e rapporti federali su ambiente, trasporti, energia e comunicazioni.',
    themes: ['ambiente', 'energia', 'trasporti', 'territorio'],
  },
  {
    id: 'dfae-agenda2030',
    organization: 'Confederazione — DFAE',
    title: "I 17 obiettivi dell'Agenda 2030",
    url: 'https://www.eda.admin.ch/agenda2030/it/home/agenda-2030/die-17-ziele-fuer-eine-nachhaltige-entwicklung.html',
    scope: 'Svizzera',
    description: "Presentazione dei 17 obiettivi di sviluppo sostenibile e dell'impegno della Svizzera.",
    themes: ['sostenibilita'],
  },
  {
    id: 'swissinfo',
    organization: 'SSR — SWI swissinfo.ch',
    title: 'swissinfo.ch in italiano',
    url: 'https://www.swissinfo.ch/ita',
    scope: 'Svizzera',
    description: 'Servizio giornalistico multimediale della SSR sulla realtà svizzera: articoli, grafici e reportage di attualità.',
    themes: ['attualita', 'popolazione', 'economia'],
  },
  {
    id: 'ue-temi',
    organization: 'Unione europea',
    title: "Temi dell'Unione europea",
    url: 'https://europa.eu/european-union/topics_it',
    scope: 'Europa',
    description: "Panoramica delle politiche dell'UE per tema (ambiente, energia, trasporti, regioni, economia…).",
    themes: ['ambiente', 'energia', 'trasporti', 'economia', 'territorio'],
  },
  {
    id: 'eurostat-pub',
    organization: 'Unione europea — Eurostat',
    title: 'Pubblicazioni di Eurostat',
    url: 'https://ec.europa.eu/eurostat/fr/web/main/publications/all-publications',
    scope: 'Europa',
    description: "Pubblicazioni statistiche dell'Ufficio statistico europeo (annuari regionali, rapporti tematici). Il sito è in inglese, francese e tedesco.",
    themes: ['popolazione', 'economia', 'ambiente', 'energia', 'territorio'],
  },
  {
    id: 'unric-agenda2030',
    organization: 'ONU — UNRIC',
    title: "Agenda 2030 (Centro regionale d'informazione delle Nazioni Unite)",
    url: 'https://www.unric.org/it/agenda-2030',
    scope: 'Mondo',
    description: "I 17 obiettivi dell'Agenda 2030 spiegati in italiano dalle Nazioni Unite.",
    themes: ['sostenibilita'],
  },
];

/** Parole chiave (in italiano e inglese) che collegano un indicatore a un tema. */
const THEME_PATTERNS: Record<ExpertTheme, RegExp> = {
  territorio: /\b(land|area|territor|suol|superfic|urban|rural|densit|regional|nuts|canton|comun)/i,
  ambiente: /\b(environment|ambient|climat|clima|co2|emission|forest|foresta|bosc|biodivers|pollut|inquin|water|acqua|epi)/i,
  energia: /\b(energ|electric|elettric|renewable|rinnovabil|fuel|combustib)/i,
  trasporti: /\b(transport|trasport|road|strad|rail|ferrov|mobilit|internet|communicat|comunicaz)/i,
  sostenibilita: /\b(sdg|sustainab|sostenib|agenda 2030|poverty|povert|inequal|disugua|gini)/i,
  popolazione: /\b(population|popolaz|migra|stranier|birth|nasci|fertil|life expect|speranza|age|et[aà]|educat|istruz|health|salut)/i,
  economia: /\b(gdp|pil|economy|econom|trade|commerc|inflation|inflaz|employ|occupaz|impieg|unemploy|disoccup|income|reddit)/i,
  attualita: /\b(svizzera|switzerland|swiss)\b/i,
};

/** Siti degli esperti pertinenti per un indicatore (in base a nome, argomenti e territorio). */
export function linksForIndicator(meta: Pick<IndicatorMeta, 'name' | 'topics' | 'provider'>): ExpertLink[] {
  const text = `${meta.name} ${meta.topics.join(' ')}`;
  const themes = (Object.keys(THEME_PATTERNS) as ExpertTheme[]).filter((t) => THEME_PATTERNS[t].test(text));
  if (meta.provider === 'bfs') themes.push('attualita');
  const scored = EXPERT_LINKS.map((l) => {
    let s = l.themes.filter((t) => themes.includes(t)).length;
    // pertinenza geografica
    if (meta.provider === 'bfs' && l.scope === 'Ticino') s += 1;
    else if (meta.provider === 'bfs' && l.scope === 'Svizzera') s += 0.5;
    if (meta.provider === 'eurostat' && l.scope === 'Europa') s += 0.5;
    return { l, s };
  }).filter((x) => x.s >= 1);
  return scored.sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.l);
}
