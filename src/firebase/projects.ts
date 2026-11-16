import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, type DocumentData, type Firestore,
} from 'firebase/firestore';
import type { NewProject, Project, ProjectStore } from '../store/projects';

/** Archivio progetti su Cloud Firestore: progetti propri + progetti condivisi con il gruppo. */
export class FirestoreProjectStore implements ProjectStore {
  readonly label = 'Archivio online del gruppo (Firebase)';
  readonly shared = true;
  private db: Firestore;
  readonly currentUid: string;
  private ownerName: string;
  constructor(db: Firestore, currentUid: string, ownerName: string) {
    this.db = db;
    this.currentUid = currentUid;
    this.ownerName = ownerName;
  }

  private col() {
    return collection(this.db, 'projects');
  }

  private fromDoc(id: string, d: DocumentData): Project {
    const ts = (v: unknown) =>
      v && typeof (v as { toDate?: () => Date }).toDate === 'function' ? (v as { toDate: () => Date }).toDate().toISOString() : (v as string) ?? new Date().toISOString();
    return { ...(d as Project), id, createdAt: ts(d.createdAt), updatedAt: ts(d.updatedAt) };
  }

  async list(): Promise<Project[]> {
    const [own, group] = await Promise.all([
      getDocs(query(this.col(), where('ownerUid', '==', this.currentUid))),
      getDocs(query(this.col(), where('visibility', '==', 'gruppo'))),
    ]);
    const map = new Map<string, Project>();
    for (const d of [...own.docs, ...group.docs]) map.set(d.id, this.fromDoc(d.id, d.data()));
    return [...map.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<Project | undefined> {
    const snap = await getDoc(doc(this.db, 'projects', id));
    return snap.exists() ? this.fromDoc(snap.id, snap.data()) : undefined;
  }

  async save(p: NewProject): Promise<Project> {
    const { id, ...data } = p;
    const existing = id ? await this.get(id).catch(() => undefined) : undefined;
    const mine = existing && existing.ownerUid === this.currentUid;
    const payload = {
      ...data,
      visibility: data.visibility ?? (mine ? existing!.visibility : undefined) ?? 'privato',
      ownerUid: this.currentUid,
      ownerName: this.ownerName,
      updatedAt: serverTimestamp(),
    };
    if (mine) {
      await setDoc(doc(this.db, 'projects', id!), { ...payload, createdAt: existing!.createdAt });
      const saved = (await this.get(id!))!;
      window.dispatchEvent(new Event('geodata:projects'));
      return saved;
    }
    // Progetto nuovo, oppure copia di un progetto di un collega
    const ref = await addDoc(this.col(), { ...payload, createdAt: serverTimestamp() });
    const saved = (await this.get(ref.id))!;
    window.dispatchEvent(new Event('geodata:projects'));
    return saved;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(this.db, 'projects', id));
    window.dispatchEvent(new Event('geodata:projects'));
  }
}
