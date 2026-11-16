import type { IndicatorRef } from '../store/projects';

export type WidgetType =
  | 'cerca'
  | 'recenti'
  | 'gruppo'
  | 'temi'
  | 'raccolte'
  | 'ch-mondo'
  | 'ch-ticino'
  | 'ch-europa'
  | 'indicatore'
  | 'confronto'
  | 'visitati';

export interface Widget {
  id: string;
  type: WidgetType;
  indicator?: IndicatorRef;
  mode?: 'classifica' | 'andamento';
}

export interface WidgetInfo {
  type: WidgetType;
  label: string;
  description: string;
  group: 'Base' | 'Focus Svizzera' | 'Dati';
  /** Occupa tutta la larghezza. */
  wide?: boolean;
  /** Si può aggiungere più volte (con indicatori diversi). */
  multiple?: boolean;
}

export const WIDGETS: WidgetInfo[] = [
  { type: 'cerca', group: 'Base', label: 'Ricerca rapida', description: 'Campo di ricerca degli indicatori.', wide: true },
  { type: 'recenti', group: 'Base', label: 'I miei progetti recenti', description: 'Le ultime carte e gli ultimi grafici salvati.' },
  { type: 'gruppo', group: 'Base', label: 'Condivisi dal gruppo', description: 'Le carte e i grafici che i colleghi hanno condiviso.' },
  { type: 'temi', group: 'Base', label: 'Scorciatoie ai temi', description: 'I 13 temi geografici di Esplora dati.', wide: true },
  { type: 'raccolte', group: 'Base', label: 'Raccolta competitività', description: 'PIL, crescita, produttività, commercio, inflazione.' },
  { type: 'visitati', group: 'Base', label: 'I più visitati', description: 'Indicatori e progetti condivisi aperti più spesso dal gruppo, con il numero di aperture.' },
  { type: 'ch-mondo', group: 'Focus Svizzera', label: 'Svizzera nel mondo', description: 'Cifre chiave con anno, posizione mondiale e tendenza.', wide: true },
  { type: 'ch-ticino', group: 'Focus Svizzera', label: 'Ticino nella Svizzera', description: 'Cifre UST del Ticino confrontate con la Svizzera e posizione tra i 26 Cantoni.' },
  { type: 'ch-europa', group: 'Focus Svizzera', label: 'Svizzera in Europa', description: 'Svizzera e Ticino confrontati con la media dell\'UE (Eurostat).' },
  { type: 'indicatore', group: 'Dati', label: 'Indicatore in evidenza', description: 'Classifica dei primi 10 paesi o andamento della Svizzera per un indicatore a scelta.', multiple: true },
  { type: 'confronto', group: 'Dati', label: 'Confronto rapido', description: 'Svizzera, Italia, Germania, Francia e Austria su un indicatore a scelta.', multiple: true },
];

export const infoOf = (t: WidgetType) => WIDGETS.find((w) => w.type === t)!;

export const DEFAULT_LAYOUT: Widget[] = [
  { id: 'w-cerca', type: 'cerca' },
  { id: 'w-ch', type: 'ch-mondo' },
  { id: 'w-recenti', type: 'recenti' },
  { id: 'w-visitati', type: 'visitati' },
  { id: 'w-temi', type: 'temi' },
  { id: 'w-ticino', type: 'ch-ticino' },
  { id: 'w-europa', type: 'ch-europa' },
  { id: 'w-raccolte', type: 'raccolte' },
  { id: 'w-gruppo', type: 'gruppo' },
];

export const newId = () => 'w-' + Math.random().toString(36).slice(2, 9);
