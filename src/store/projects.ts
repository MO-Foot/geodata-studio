import type { ClassMethod, PaletteId } from '../lib/classify';
import type { ProviderId } from '../providers/types';

/**
 * Persistenza dei progetti. L'interfaccia ProjectStore è indipendente dal supporto:
 * oggi LocalProjectStore (browser), domani FirestoreProjectStore con la stessa firma.
 */

export interface IndicatorRef {
  provider: ProviderId;
  code: string;
  name: string;
}

export type Projection = 'equalEarth' | 'naturalEarth' | 'mercator';
export type MapRegion = 'mondo' | 'europa' | 'africa' | 'asia' | 'americhe' | 'nordamerica' | 'sudamerica' | 'oceania';

export interface MapConfig {
  indicator: IndicatorRef;
  year: number | null;
  method: ClassMethod;
  classes: number;
  palette: PaletteId;
  reverse: boolean;
  projection: Projection;
  region: MapRegion;
  title: string;
  subtitle: string;
}

export interface ChartConfig {
  indicator: IndicatorRef;
  kind: 'linea' | 'barre';
  territories: string[];
  fromYear: number | null;
  toYear: number | null;
  /** Per il grafico a barre: anno e numero di paesi in classifica. */
  year: number | null;
  topN: number;
  rankingMode: 'selezione' | 'primi' | 'ultimi';
  title: string;
}

export type Project =
  | { id: string; type: 'carta'; title: string; createdAt: string; updatedAt: string; config: MapConfig }
  | { id: string; type: 'grafico'; title: string; createdAt: string; updatedAt: string; config: ChartConfig };

export type NewProject = Omit<Project, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

export interface ProjectStore {
  readonly label: string;
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  save(p: NewProject): Promise<Project>;
  remove(id: string): Promise<void>;
}

const KEY = 'geodata-studio:projects:v1';

function uid() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class LocalProjectStore implements ProjectStore {
  readonly label = 'Questo browser (archiviazione locale)';

  private read(): Project[] {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Project[];
    } catch {
      return [];
    }
  }
  private write(list: Project[]) {
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('geodata:projects'));
  }

  async list() {
    return this.read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async get(id: string) {
    return this.read().find((p) => p.id === id);
  }
  async save(p: NewProject): Promise<Project> {
    const all = this.read();
    const now = new Date().toISOString();
    const existing = p.id ? all.find((x) => x.id === p.id) : undefined;
    const saved = { ...p, id: existing?.id ?? uid(), createdAt: existing?.createdAt ?? now, updatedAt: now } as Project;
    this.write(existing ? all.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...all]);
    return saved;
  }
  async remove(id: string) {
    this.write(this.read().filter((p) => p.id !== id));
  }

  /** Esporta/importa tutto l'archivio in JSON (backup e futura migrazione verso Firebase). */
  exportAll(): string {
    return JSON.stringify({ app: 'GeoData Studio', version: 1, exportedAt: new Date().toISOString(), projects: this.read() }, null, 2);
  }
  importAll(json: string): number {
    const data = JSON.parse(json) as { projects?: Project[] };
    if (!Array.isArray(data.projects)) throw new Error('File non valido: manca l\'elenco dei progetti.');
    const all = this.read();
    const ids = new Set(all.map((p) => p.id));
    const fresh = data.projects.filter((p) => p && p.id && !ids.has(p.id) && (p.type === 'carta' || p.type === 'grafico'));
    this.write([...fresh, ...all]);
    return fresh.length;
  }
}

export const projectStore = new LocalProjectStore();
