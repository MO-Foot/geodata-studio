import { useEffect } from 'react';
import type { IndicatorDetails } from '../providers/types';
import type { Project } from './projects';
import { collection, doc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { fb, firebaseEnabled } from '../firebase/app';
import { projectStore } from './projects';
import { api, serverMode } from '../server/api';

/**
 * Contatore delle aperture di indicatori e progetti condivisi, comune a tutto il gruppo (stats/{chiave}).
 * I progetti privati non vengono contati, per non mostrarne il titolo ai colleghi.
 * Senza account il contatore resta nel browser.
 */
export interface ViewStat {
  key: string;
  kind: 'indicatore' | 'progetto';
  /** «provider:codice» per gli indicatori, id per i progetti. */
  ref: string;
  title: string;
  /** Solo per i progetti: carta o grafico. */
  type?: 'carta' | 'grafico';
  count: number;
}

const LOCAL = 'geodata-studio:stats:v1';
const recent = new Map<string, number>();

const safeKey = (s: string) => s.replace(/[^A-Za-z0-9_.:-]/g, '_').replace(/:/g, '~').slice(0, 300);

export function trackView(v: Omit<ViewStat, 'key' | 'count'>) {
  const key = safeKey(`${v.kind}_${v.ref}`);
  // la stessa voce non viene contata più di una volta ogni 10 minuti
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - 10 * 60_000) return;
  recent.set(key, now);
  if (serverMode && projectStore.currentUid) {
    void api('POST', '/stats/view', { kind: v.kind, ref: v.ref, title: v.title, type: v.type }).catch(() => undefined);
    return;
  }
  if (firebaseEnabled && projectStore.currentUid) {
    void setDoc(doc(fb().db, 'stats', key), { kind: v.kind, ref: v.ref, title: v.title, ...(v.type ? { type: v.type } : {}), count: increment(1), lastAt: serverTimestamp() }, { merge: true }).catch(() => undefined);
    return;
  }
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL) ?? '{}') as Record<string, ViewStat>;
    const prev = all[key];
    all[key] = { ...v, key, count: (prev?.count ?? 0) + 1 };
    localStorage.setItem(LOCAL, JSON.stringify(all));
  } catch {
    /* ignorato */
  }
}

export async function topViewed(n = 10): Promise<ViewStat[]> {
  if (serverMode && projectStore.currentUid) return api<ViewStat[]>('GET', `/stats/top?n=${n}`);
  if (firebaseEnabled && projectStore.currentUid) {
    const snap = await getDocs(query(collection(fb().db, 'stats'), orderBy('count', 'desc'), limit(n)));
    return snap.docs.map((d) => ({ key: d.id, ...(d.data() as Omit<ViewStat, 'key'>) }));
  }
  try {
    return Object.values(JSON.parse(localStorage.getItem(LOCAL) ?? '{}') as Record<string, ViewStat>).sort((a, b) => b.count - a.count).slice(0, n);
  } catch {
    return [];
  }
}

/** Conta l'apertura di un indicatore (una volta per indicatore). */
export function useTrackIndicator(d: IndicatorDetails | undefined) {
  useEffect(() => {
    if (d) trackView({ kind: 'indicatore', ref: `${d.provider}:${d.code}`, title: d.name });
  }, [d]);
}

/** Conta l'apertura di un progetto condiviso con il gruppo. */
export function trackProject(p: Project) {
  if (p.visibility === 'gruppo') trackView({ kind: 'progetto', ref: p.id, title: p.title, type: p.type });
}
