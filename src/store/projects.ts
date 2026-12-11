import type { ClassMethod, PaletteId } from '../lib/classify';
import type { GeoLevel } from '../geo/levels';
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
export type MapRegion = 'mondo' | 'europa' | 'africa' | 'asia' | 'americhe' | 'nordamerica' | 'sudamerica' | 'oceania' | 'svizzera' | 'ticino';

export interface MapConfig {
  indicator: IndicatorRef;
  year: number | null;
  method: ClassMethod;
  classes: number;
  palette: PaletteId;
  reverse: boolean;
  projection: Projection;
  region: MapRegion;
  /** Livello geografico (assente nei progetti salvati prima del livello regionale = paesi). */
  level?: GeoLevel;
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
  /** Tabelle USTAT: livello territoriale della classifica (prefisso del codice, es. «ti-sub:»). */
  rankLevel?: string;
  title: string;
}

export type Visibility = 'privato' | 'gruppo';

interface ProjectBase {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  /** Solo nell'archivio online. */
  ownerUid?: string;
  ownerName?: string;
  visibility?: Visibility;
}

export type Project =
  | (ProjectBase & { type: 'carta'; config: MapConfig })
  | (ProjectBase & { type: 'grafico'; config: ChartConfig });

export type NewProject = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'ownerUid' | 'ownerName'> & { id?: string };

export interface ProjectStore {
  readonly label: string;
  /** Archivio condiviso con il gruppo (online) oppure solo locale. */
  readonly shared: boolean;
  /** Utente corrente (solo online): serve per sapere quali progetti si possono modificare. */
  readonly currentUid?: string;
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  /** Se il progetto appartiene a un altro utente ne salva una copia propria. */
  save(p: NewProject): Promise<Project>;
  remove(id: string): Promise<void>;
}

export function canEdit(p: Pick<Project, 'ownerUid'> | undefined, store: ProjectStore): boolean {
  return !p || !store.shared || !p.ownerUid || p.ownerUid === store.currentUid;
}

const KEY = 'geodata-studio:projects:v1';

function uid() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class LocalProjectStore implements ProjectStore {
  readonly label = 'Questo browser (archiviazione locale)';
  readonly shared = false;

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

export const localProjects = new LocalProjectStore();

/** Punto d'accesso unico: archivio locale finché non si accede, poi archivio online. */
class ProjectStoreFacade implements ProjectStore {
  private backend: ProjectStore = localProjects;
  setBackend(b: ProjectStore) {
    this.backend = b;
    window.dispatchEvent(new Event('geodata:projects'));
  }
  get label() { return this.backend.label; }
  get shared() { return this.backend.shared; }
  get currentUid() { return this.backend.currentUid; }
  list() { return this.backend.list(); }
  get(id: string) { return this.backend.get(id); }
  save(p: NewProject) { return this.backend.save(p); }
  remove(id: string) { return this.backend.remove(id); }

  async exportAll(): Promise<string> {
    const projects = (await this.list()).filter((p) => canEdit(p, this));
    return JSON.stringify({ app: 'GeoData Studio', version: 1, exportedAt: new Date().toISOString(), projects }, null, 2);
  }
  async importAll(json: string): Promise<number> {
    const data = JSON.parse(json) as { projects?: Project[] };
    if (!Array.isArray(data.projects)) throw new Error('File non valido: manca l\'elenco dei progetti.');
    const existing = new Set((await this.list()).map((p) => p.id));
    let n = 0;
    for (const p of data.projects) {
      if (!p || (p.type !== 'carta' && p.type !== 'grafico') || existing.has(p.id)) continue;
      const { id: _id, createdAt: _c, updatedAt: _u, ownerUid: _o, ownerName: _n, ...rest } = p;
      await this.save({ ...(rest as NewProject), visibility: 'privato' });
      n++;
    }
    return n;
  }
}

export const projectStore = new ProjectStoreFacade();
