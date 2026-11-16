import type { NewProject, Project, ProjectStore } from '../store/projects';
import { api } from './api';

/** Archivio dei progetti sul server proprio (stesse regole dell'archivio Firebase). */
export class ServerProjectStore implements ProjectStore {
  readonly label = 'Archivio online del gruppo (server)';
  readonly shared = true;
  readonly currentUid: string;
  constructor(uid: string) {
    this.currentUid = uid;
  }
  list() {
    return api<Project[]>('GET', '/projects');
  }
  async get(id: string) {
    return api<Project>('GET', `/projects/${encodeURIComponent(id)}`).catch(() => undefined);
  }
  async save(p: NewProject) {
    const saved = await api<Project>('POST', '/projects', p);
    window.dispatchEvent(new Event('geodata:projects'));
    return saved;
  }
  async remove(id: string) {
    await api('DELETE', `/projects/${encodeURIComponent(id)}`);
    window.dispatchEvent(new Event('geodata:projects'));
  }
}
